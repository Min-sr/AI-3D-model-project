import asyncio
from datetime import date, datetime, timezone
import html as html_lib
import threading
from typing import Iterable
from fastapi_mail import ConnectionConfig, FastMail, MessageSchema
from pydantic import EmailStr
from sqlalchemy import select
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.site import NewsletterCampaign, NewsletterSubscriber
from app.services.notifications import add_admin_notification

EMAIL_COOLDOWN_SECONDS = 60
MAX_EMAILS_PER_RECIPIENT_PER_DAY = 5
MAX_EMAILS_SYSTEM_PER_DAY = 100

_rate_lock = threading.Lock()
_current_day: date = datetime.now(timezone.utc).date()
_daily_total_count: int = 0
_daily_recipient_counts: dict[str, int] = {}
_last_sent_at: dict[str, datetime] = {}


class EmailRateLimitError(Exception):
    """Ném ra khi vượt quá giới hạn gửi email chống spam / khóa tài khoản SMTP."""


def check_and_record_email_quota(recipient_email: str) -> None:
    """Kiểm tra cooldown 60s/email, tối đa 5 mail/ngày/email và 100 mail/ngày toàn hệ thống."""
    global _current_day, _daily_total_count

    normalized = recipient_email.strip().lower()
    now = datetime.now(timezone.utc)
    today = now.date()

    with _rate_lock:
        if today != _current_day:
            _current_day = today
            _daily_total_count = 0
            _daily_recipient_counts.clear()
            _last_sent_at.clear()

        if _daily_total_count >= MAX_EMAILS_SYSTEM_PER_DAY:
            raise EmailRateLimitError(
                "Hệ thống đã đạt giới hạn gửi email trong ngày (100 email/ngày). Vui lòng thử lại vào ngày mai."
            )

        last_time = _last_sent_at.get(normalized)
        if last_time is not None:
            elapsed = (now - last_time).total_seconds()
            if elapsed < EMAIL_COOLDOWN_SECONDS:
                wait_sec = max(1, int(EMAIL_COOLDOWN_SECONDS - elapsed))
                raise EmailRateLimitError(
                    f"Bạn vừa yêu cầu gửi email. Vui lòng chờ {wait_sec} giây trước khi gửi lại."
                )

        recipient_count = _daily_recipient_counts.get(normalized, 0)
        if recipient_count >= MAX_EMAILS_PER_RECIPIENT_PER_DAY:
            raise EmailRateLimitError(
                "Email này đã vượt quá giới hạn nhận tối đa 5 email/ngày. Vui lòng thử lại sau."
            )

        _last_sent_at[normalized] = now
        _daily_recipient_counts[normalized] = recipient_count + 1
        _daily_total_count += 1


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


async def send_verification_email(email: EmailStr, token: str, fullname: str):
    check_and_record_email_quota(str(email))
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

    fm = FastMail(conf)
    await fm.send_message(message)


async def send_reset_password_email(email: EmailStr, token: str, fullname: str):
    check_and_record_email_quota(str(email))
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

    fm = FastMail(conf)
    await fm.send_message(message)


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
    check_and_record_email_quota(email)
    message = MessageSchema(
        subject=subject,
        recipients=[email],
        body=html_body,
        subtype="html",
    )
    fm = FastMail(conf)
    await fm.send_message(message)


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
