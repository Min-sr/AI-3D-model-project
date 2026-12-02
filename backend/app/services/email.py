import asyncio
from datetime import datetime, timezone
import html as html_lib
import logging
from typing import Iterable, Literal
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema
from pydantic import EmailStr
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.site import EmailQuotaCounter, NewsletterCampaign, NewsletterSubscriber
from app.services.notifications import add_admin_notification

logger = logging.getLogger(__name__)

EMAIL_COOLDOWN_SECONDS = 60
MAX_EMAILS_PER_RECIPIENT_PER_DAY = 5
MAX_AUTH_EMAILS_PER_DAY = 200
MAX_NEWSLETTER_EMAILS_PER_DAY = 100
SYSTEM_QUOTA_KEY = "__SYSTEM__"

EmailChannel = Literal["auth", "newsletter"]


class EmailRateLimitError(Exception):
    """Ném ra khi vượt quá giới hạn gửi email chống spam / khóa tài khoản SMTP."""


def _channel_daily_limit(channel: EmailChannel) -> int:
    return MAX_AUTH_EMAILS_PER_DAY if channel == "auth" else MAX_NEWSLETTER_EMAILS_PER_DAY


async def _acquire_quota_rows(
    db: AsyncSession,
    *,
    channel: EmailChannel,
    recipient_email: str,
) -> tuple[EmailQuotaCounter, EmailQuotaCounter, datetime]:
    """Khóa và kiểm tra quota trong PostgreSQL theo thứ tự cố định (tránh race/deadlock nhiều worker)."""
    normalized = recipient_email.strip().lower()
    now = datetime.now(timezone.utc)
    today = now.date()

    keys = sorted({SYSTEM_QUOTA_KEY, normalized})
    for k in keys:
        stmt = (
            pg_insert(EmailQuotaCounter)
            .values(channel=channel, quota_date=today, recipient_key=k, count=0, last_sent_at=None)
            .on_conflict_do_nothing(constraint="uq_email_quota_counter")
        )
        await db.execute(stmt)

    rows = (
        await db.execute(
            select(EmailQuotaCounter)
            .where(
                EmailQuotaCounter.channel == channel,
                EmailQuotaCounter.quota_date == today,
                EmailQuotaCounter.recipient_key.in_(keys),
            )
            .order_by(EmailQuotaCounter.recipient_key.asc())
            .with_for_update()
        )
    ).scalars().all()
    by_key = {r.recipient_key: r for r in rows}
    sys_row = by_key[SYSTEM_QUOTA_KEY]
    rec_row = by_key[normalized]

    daily_limit = _channel_daily_limit(channel)
    if sys_row.count >= daily_limit:
        label = "xác thực tài khoản" if channel == "auth" else "bản tin"
        raise EmailRateLimitError(
            f"Kênh email {label} đã đạt giới hạn {daily_limit} email/ngày. Vui lòng thử lại vào ngày mai."
        )

    if rec_row.last_sent_at is not None:
        elapsed = (now - rec_row.last_sent_at).total_seconds()
        if elapsed < EMAIL_COOLDOWN_SECONDS:
            wait_sec = max(1, int(EMAIL_COOLDOWN_SECONDS - elapsed))
            raise EmailRateLimitError(
                f"Bạn vừa yêu cầu gửi email. Vui lòng chờ {wait_sec} giây trước khi gửi lại."
            )

    if rec_row.count >= MAX_EMAILS_PER_RECIPIENT_PER_DAY:
        raise EmailRateLimitError(
            "Email này đã vượt quá giới hạn nhận tối đa 5 email/ngày. Vui lòng thử lại sau."
        )

    return sys_row, rec_row, now


conf = ConnectionConfig(
    MAIL_USERNAME=settings.MAIL_USERNAME,
    MAIL_PASSWORD=settings.MAIL_PASSWORD,
    MAIL_FROM=settings.MAIL_FROM,
    MAIL_PORT=settings.MAIL_PORT,
    MAIL_SERVER=settings.MAIL_SERVER,
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
    VALIDATE_CERTS=True,
)


async def _send_with_quota(
    message: MessageSchema,
    *,
    channel: EmailChannel,
    recipient_email: str,
    db: AsyncSession | None = None,
) -> None:
    fm = FastMail(conf)
    if db is not None:
        sys_row, rec_row, now = await _acquire_quota_rows(
            db, channel=channel, recipient_email=recipient_email
        )
        await fm.send_message(message)
        sys_row.count += 1
        sys_row.last_sent_at = now
        rec_row.count += 1
        rec_row.last_sent_at = now
        return

    async with AsyncSessionLocal() as qdb:
        try:
            sys_row, rec_row, now = await _acquire_quota_rows(
                qdb, channel=channel, recipient_email=recipient_email
            )
            await fm.send_message(message)
            sys_row.count += 1
            sys_row.last_sent_at = now
            rec_row.count += 1
            rec_row.last_sent_at = now
            await qdb.commit()
        except Exception:
            await qdb.rollback()
            raise


async def send_verification_email(
    email: EmailStr,
    token: str,
    fullname: str,
    db: AsyncSession | None = None,
):
    verify_link = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    safe_name = html_lib.escape(fullname)

    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Xin chào {safe_name},</h2>
        <p>Vui lòng bấm vào nút bên dưới để xác thực email của bạn:</p>
        <a href="{verify_link}" style="background-color: #800000; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block; margin: 20px 0;">
            Xác Nhận Tài Khoản
        </a>
        <p>Link này sẽ hết hạn sau 24 giờ.</p>
    </div>
    """

    message = MessageSchema(
        subject="Xác thực tài khoản của bạn",
        recipients=[email],
        body=html,
        subtype="html",
    )
    await _send_with_quota(message, channel="auth", recipient_email=str(email), db=db)


async def send_reset_password_email(
    email: EmailStr,
    token: str,
    fullname: str,
    db: AsyncSession | None = None,
):
    reset_link = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    safe_name = html_lib.escape(fullname)

    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Xin chào {safe_name},</h2>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.</p>
        <p>Vui lòng bấm vào nút bên dưới để tạo mật khẩu mới:</p>
        <a href="{reset_link}" style="background-color: #800000; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block; margin: 20px 0;">
            Đặt Lại Mật Khẩu
        </a>
        <p>Link này sẽ hết hạn sau 1 giờ. Nếu bạn không yêu cầu, vui lòng bỏ qua email này.</p>
    </div>
    """

    message = MessageSchema(
        subject="Đặt lại mật khẩu tài khoản",
        recipients=[email],
        body=html,
        subtype="html",
    )
    await _send_with_quota(message, channel="auth", recipient_email=str(email), db=db)


def render_newsletter_html(subject: str, content: str) -> str:
    """Chuyển nội dung bản tin Admin nhập thành email HTML an toàn chuẩn thương hiệu MUJI."""
    safe_subject = html_lib.escape(subject.strip())
    paragraphs = [
        f"<p style='margin: 0 0 12px; line-height: 1.6;'>{html_lib.escape(line)}</p>"
        if line.strip()
        else "<br/>"
        for line in content.strip().splitlines()
    ]
    body_block = "".join(paragraphs) or "<p></p>"
    return f"""
    <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; color: #1f2937; border: 1px solid #e5e7eb; padding: 28px;">
        <div style="font-size: 12px; letter-spacing: 0.14em; color: #7f0019; font-weight: 700; margin-bottom: 10px;">MUJI STYLE VIETNAM</div>
        <h2 style="margin: 0 0 18px; font-size: 20px; color: #111827;">{safe_subject}</h2>
        <div style="font-size: 14px; color: #374151;">
            {body_block}
        </div>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0 14px;" />
        <p style="font-size: 12px; color: #6b7280; margin: 0;">
            Bạn nhận được email này vì đã đăng ký nhận tin tức và ưu đãi mới nhất từ MUJI Style Vietnam.
        </p>
    </div>
    """


def resolve_newsletter_recipients(
    subscribers: Iterable[NewsletterSubscriber],
    mode: str,
    subscriber_ids: list[int],
) -> list[str]:
    """Lọc danh sách email người nhận theo 3 chế độ: all | only | except."""
    subs = list(subscribers)
    selected_set = set(subscriber_ids)
    if mode == "only":
        return [s.email for s in subs if s.id in selected_set]
    if mode == "except":
        return [s.email for s in subs if s.id not in selected_set]
    return [s.email for s in subs]


async def send_newsletter_email(email: str, subject: str, html_body: str) -> None:
    message = MessageSchema(
        subject=subject,
        recipients=[email],
        body=html_body,
        subtype="html",
    )
    await _send_with_quota(message, channel="newsletter", recipient_email=email)


async def dispatch_newsletter_campaign(
    campaign_id: int,
    subject: str,
    html_body: str,
    recipients: list[str],
) -> None:
    """Gửi email bản tin hàng loạt theo batch kèm kiểm soát tốc độ và cập nhật log chiến dịch."""
    async with AsyncSessionLocal() as db:
        campaign = (
            await db.execute(select(NewsletterCampaign).where(NewsletterCampaign.id == campaign_id))
        ).scalar_one_or_none()
        if not campaign:
            return
        campaign.status = "SENDING"
        await db.commit()

        sent_count = 0
        failed_count = 0

        for idx, recipient in enumerate(recipients, start=1):
            try:
                await send_newsletter_email(recipient, subject, html_body)
                sent_count += 1
            except EmailRateLimitError as exc:
                failed_count += 1
                print(f"[Newsletter][RateLimit] {recipient}: {exc}")
            except Exception as exc:
                failed_count += 1
                print(f"[Newsletter][SMTP Error] {recipient}: {exc}")

            if idx < len(recipients):
                await asyncio.sleep(0.15)
                if idx % 10 == 0:
                    await asyncio.sleep(1.0)

        campaign.sent_count = sent_count
        campaign.failed_count = failed_count
        campaign.completed_at = datetime.now(timezone.utc)
        if failed_count == 0:
            campaign.status = "COMPLETED"
        elif sent_count > 0:
            campaign.status = "PARTIAL_FAILED"
        else:
            campaign.status = "FAILED"

        add_admin_notification(
            db,
            event_type="NEWSLETTER_SENT",
            title=f"Hoàn tất đợt gửi bản tin #{campaign.id}",
            message=(
                f"Chủ đề '{subject}': thành công {sent_count}/{len(recipients)} email"
                + (f" ({failed_count} lỗi)." if failed_count else ".")
            ),
            link="/admin/notifications",
        )
        await db.commit()
