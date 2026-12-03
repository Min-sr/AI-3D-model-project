from datetime import datetime, timezone
import hashlib
import hmac
import secrets
from typing import Annotated, List, Optional
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_active_admin, get_current_user, get_db
from app.core.config import settings
from app.models.order import Order, OrderItem, OrderReturn, Review
from app.models.product import Cart, CartItem, Product, ProductVariant
from app.models.user import Address, User
from app.schemas.order import (
    OrderCheckoutResponse,
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
    VnpayCallbackRequest,
)
from app.services.media_helpers import get_primary_image_url
from app.services.notifications import add_admin_notification
from app.services.pricing import calculate_effective_unit_price
from app.services.returns import (
    find_variant_for_update,
    lazy_expire_returns,
    restore_order_stock_once,
)

LOW_STOCK_THRESHOLD = 5

router = APIRouter(prefix="/orders", tags=["Orders"])


def _calculate_unit_price(product: Product) -> float:
    return calculate_effective_unit_price(product)


def _build_vnpay_payment_url(order: Order, client_ip: str = "127.0.0.1") -> str:
    if settings.VNPAY_TMN_CODE and settings.VNPAY_HASH_SECRET:
        now = datetime.now(timezone.utc)
        return_url = settings.VNPAY_RETURN_URL or f"{settings.FRONTEND_URL}/payment/vnpay-return"
        params = {
            "vnp_Version": "2.1.0",
            "vnp_Command": "pay",
            "vnp_TmnCode": settings.VNPAY_TMN_CODE,
            "vnp_Amount": str(int(float(order.total_amount) * 100)),
            "vnp_CurrCode": "VND",
            "vnp_TxnRef": order.vnpay_txn_ref or order.order_code,
            "vnp_OrderInfo": f"Thanh toan don hang {order.order_code}",
            "vnp_OrderType": "fashion",
            "vnp_Locale": "vn",
            "vnp_ReturnUrl": return_url,
            "vnp_IpAddr": client_ip,
            "vnp_CreateDate": now.strftime("%Y%m%d%H%M%S"),
        }
        sorted_items = sorted(params.items())
        query_string = urlencode(sorted_items)
        secure_hash = hmac.new(
            settings.VNPAY_HASH_SECRET.encode("utf-8"),
            query_string.encode("utf-8"),
            hashlib.sha512,
        ).hexdigest()
        return f"{settings.VNPAY_URL}?{query_string}&vnp_SecureHash={secure_hash}"

    # Chế độ Sandbox nội bộ khi chưa cấu hình merchant keys thật
    return (
        f"{settings.FRONTEND_URL}/payment/vnpay-mock"
        f"?order_id={order.id}&txn_ref={order.vnpay_txn_ref}&amount={int(float(order.total_amount))}"
    )


async def _load_order_full(db: AsyncSession, order_id: int) -> Order | None:
    stmt = (
        select(Order)
        .where(Order.id == order_id)
        .options(selectinload(Order.items), selectinload(Order.return_request))
    )
    order = (await db.execute(stmt)).scalar_one_or_none()
    if order and order.return_request:
        await lazy_expire_returns(db, [order.return_request])
    return order


async def _attach_review_flags(db: AsyncSession, orders: list[Order], user_id: int) -> None:
    if not orders:
        return
    order_ids = [o.id for o in orders]
    rev_stmt = select(Review.order_id, Review.product_id).where(
        Review.user_id == user_id,
        Review.order_id.in_(order_ids),
    )
    reviewed_pairs = set((await db.execute(rev_stmt)).all())
    for order in orders:
        for item in order.items:
            item.is_reviewed = (order.id, item.product_id) in reviewed_pairs


@router.post("/", response_model=OrderCheckoutResponse, status_code=status.HTTP_201_CREATED, summary="Đặt hàng từ giỏ hàng")
async def create_order(
    payload: OrderCreate,
    request: Request,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    # 1. Xác định địa chỉ giao hàng
    if payload.address_id is not None:
        addr = (
            await db.execute(
                select(Address).where(Address.id == payload.address_id, Address.user_id == current_user.id)
            )
        ).scalar_one_or_none()
        if not addr:
            raise HTTPException(status_code=404, detail="Không tìm thấy địa chỉ giao hàng đã chọn.")
        receiver_name = addr.receiver_name
        phone = addr.phone
        shipping_address = f"{addr.detail_address}, {addr.ward}, {addr.district}, {addr.province}"
    else:
        receiver_name = (payload.receiver_name or "").strip()
        phone = (payload.phone or "").strip()
        shipping_address = (payload.shipping_address or "").strip()
        if not receiver_name or not phone or not shipping_address:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng chọn địa chỉ hoặc nhập đầy đủ họ tên, số điện thoại và địa chỉ nhận hàng.",
            )

    # 2. Khóa dòng Cart để chống double-click / race condition tạo 2 đơn từ cùng 1 giỏ
    cart = (
        await db.execute(
            select(Cart).where(Cart.user_id == current_user.id).with_for_update()
        )
    ).scalar_one_or_none()
    if not cart:
        raise HTTPException(status_code=400, detail="Giỏ hàng của bạn đang trống!")

    cart_items = (
        await db.execute(
            select(CartItem)
            .where(CartItem.cart_id == cart.id)
            .options(selectinload(CartItem.product).selectinload(Product.images))
            .order_by(CartItem.id.asc())
        )
    ).scalars().all()
    if not cart_items:
        raise HTTPException(status_code=400, detail="Giỏ hàng của bạn đang trống!")

    # 3. Kiểm tra & trừ tồn kho atomic, tính lại giá trên server
    order_items_to_create: list[OrderItem] = []
    low_stock_alerts: list[tuple[str, str, str, int]] = []
    total_amount = 0.0

    for cart_item in cart_items:
        product = cart_item.product
        if not product or product.status != "ACTIVE" or product.deleted_at is not None:
            raise HTTPException(
                status_code=400,
                detail=f"Sản phẩm '{product.name if product else cart_item.product_id}' hiện đã ngừng kinh doanh.",
            )

        variant = await find_variant_for_update(
            db,
            product_id=cart_item.product_id,
            size=cart_item.size,
            color=cart_item.color,
        )
        if not variant or variant.status != "ACTIVE":
            raise HTTPException(
                status_code=400,
                detail=f"Biến thể '{product.name}' ({cart_item.color}/{cart_item.size}) hiện không khả dụng.",
            )
        if variant.stock < cart_item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Sản phẩm '{product.name}' ({cart_item.color}/{cart_item.size}) chỉ còn {variant.stock} sản phẩm.",
            )

        variant.stock -= cart_item.quantity
        if variant.stock <= LOW_STOCK_THRESHOLD:
            low_stock_alerts.append((product.name, cart_item.color, cart_item.size, variant.stock))

        unit_price = _calculate_unit_price(product)
        subtotal = unit_price * cart_item.quantity
        total_amount += subtotal

        primary_img = get_primary_image_url(product.images)
        order_items_to_create.append(
            OrderItem(
                product_id=product.id,
                product_name=product.name,
                product_image=primary_img,
                size=cart_item.size,
                color=cart_item.color,
                unit_price=unit_price,
                quantity=cart_item.quantity,
                subtotal=subtotal,
            )
        )

    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    order_code = f"ORD-{date_part}-{secrets.token_hex(3).upper()}"
    vnpay_txn_ref = f"VNP{date_part}{secrets.token_hex(4).upper()}" if payload.payment_method == "VNPAY" else None

    new_order = Order(
        order_code=order_code,
        user_id=current_user.id,
        receiver_name=receiver_name,
        phone=phone,
        shipping_address=shipping_address,
        note=(payload.note or "").strip() or None,
        total_amount=total_amount,
        payment_method=payload.payment_method,
        payment_status="UNPAID",
        status="PENDING",
        vnpay_txn_ref=vnpay_txn_ref,
    )

    db.add(new_order)
    await db.flush()

    for oi in order_items_to_create:
        oi.order_id = new_order.id
        db.add(oi)

    # Xóa sạch cart_items trong cùng transaction
    await db.execute(delete(CartItem).where(CartItem.cart_id == cart.id))
    add_admin_notification(
        db,
        event_type="NEW_ORDER",
        title=f"Đơn hàng mới #{order_code}",
        message=f"Khách hàng {receiver_name} đặt đơn trị giá {int(round(total_amount)):,}đ ({payload.payment_method}).",
        link="/admin/orders",
    )
    for prod_name, col, sz, rem in low_stock_alerts:
        add_admin_notification(
            db,
            event_type="LOW_STOCK",
            title=f"Tồn kho thấp: {prod_name} ({col}/{sz})",
            message=f"Biến thể {col}/{sz} của sản phẩm '{prod_name}' chỉ còn {rem} sản phẩm trong kho.",
            link="/admin/products",
        )
    await db.commit()

    order = await _load_order_full(db, new_order.id)
    assert order is not None
    await _attach_review_flags(db, [order], current_user.id)

    payment_url = None
    if order.payment_method == "VNPAY":
        client_ip = request.client.host if request.client else "127.0.0.1"
        payment_url = _build_vnpay_payment_url(order, client_ip=client_ip)

    return OrderCheckoutResponse(order=OrderResponse.model_validate(order), payment_url=payment_url)


@router.post("/vnpay-callback", response_model=OrderResponse, summary="Xác nhận kết quả thanh toán VNPAY")
async def vnpay_callback(
    payload: VnpayCallbackRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = (
        select(Order)
        .where(Order.id == payload.order_id, Order.user_id == current_user.id)
        .options(selectinload(Order.items), selectinload(Order.return_request))
        .with_for_update()
    )
    order = (await db.execute(stmt)).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")
    if order.payment_method != "VNPAY":
        raise HTTPException(status_code=400, detail="Đơn hàng này không dùng phương thức VNPAY.")
    if order.vnpay_txn_ref != payload.txn_ref:
        raise HTTPException(status_code=400, detail="Mã giao dịch VNPAY không khớp.")

    if order.payment_status == "PAID":
        await _attach_review_flags(db, [order], current_user.id)
        return order

    if not settings.VNPAY_ALLOW_MOCK:
        if not settings.VNPAY_HASH_SECRET:
            raise HTTPException(
                status_code=500,
                detail="Chưa cấu hình VNPAY_HASH_SECRET cho cổng thanh toán thật.",
            )
        if not payload.vnp_params:
            raise HTTPException(
                status_code=400,
                detail="Thiếu dữ liệu chữ ký xác thực từ VNPAY (vnp_params).",
            )

    is_paid = payload.success
    if payload.vnp_params and settings.VNPAY_HASH_SECRET:
        params = dict(payload.vnp_params)
        received_hash = params.pop("vnp_SecureHash", "")
        params.pop("vnp_SecureHashType", None)
        query_string = urlencode(sorted(params.items()))
        expected_hash = hmac.new(
            settings.VNPAY_HASH_SECRET.encode("utf-8"),
            query_string.encode("utf-8"),
            hashlib.sha512,
        ).hexdigest()
        if not received_hash or not hmac.compare_digest(received_hash.lower(), expected_hash.lower()):
            raise HTTPException(status_code=400, detail="Chữ ký VNPAY không hợp lệ.")
        if params.get("vnp_TxnRef") and params.get("vnp_TxnRef") != order.vnpay_txn_ref:
            raise HTTPException(status_code=400, detail="Mã giao dịch VNPAY không khớp.")
        expected_amount = int(round(float(order.total_amount) * 100))
        try:
            vnp_amount = int(params.get("vnp_Amount", "-1"))
        except ValueError:
            vnp_amount = -1
        if vnp_amount != expected_amount:
            raise HTTPException(status_code=400, detail="Số tiền xác thực VNPAY không khớp với đơn hàng.")
        is_paid = params.get("vnp_ResponseCode") == "00"
    elif not settings.VNPAY_ALLOW_MOCK:
        raise HTTPException(status_code=400, detail="Không thể xác thực giao dịch VNPAY.")

    if is_paid:
        if order.status == "CANCELLED":
            raise HTTPException(status_code=400, detail="Đơn hàng đã bị hủy trước đó.")
        order.payment_status = "PAID"
        order.paid_at = datetime.now(timezone.utc)
        if order.status == "PENDING":
            order.status = "CONFIRMED"
    else:
        order.payment_status = "FAILED"
        if order.status != "CANCELLED":
            await restore_order_stock_once(db, order)
            order.status = "CANCELLED"

    await db.commit()
    order = await _load_order_full(db, order.id)
    assert order is not None
    await _attach_review_flags(db, [order], current_user.id)
    return order


@router.get("/", response_model=List[OrderResponse], summary="Lấy lịch sử đơn hàng của tôi")
async def list_my_orders(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: Optional[str] = Query(None, alias="status"),
):
    stmt = (
        select(Order)
        .where(Order.user_id == current_user.id)
        .options(selectinload(Order.items), selectinload(Order.return_request))
        .order_by(Order.created_at.desc())
    )
    if status_filter == "RETURN":
        stmt = stmt.join(OrderReturn, OrderReturn.order_id == Order.id)
    elif status_filter and status_filter != "ALL":
        stmt = stmt.where(Order.status == status_filter)

    orders = list((await db.execute(stmt)).scalars().all())
    active_returns = [o.return_request for o in orders if o.return_request is not None]
    if active_returns:
        await lazy_expire_returns(db, active_returns)
    await _attach_review_flags(db, orders, current_user.id)
    return orders


# --- Admin Endpoints (đặt trước /{order_id}) ---

@router.get("/admin/all", response_model=List[OrderResponse], summary="[Admin] Danh sách toàn bộ đơn hàng")
async def admin_list_orders(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
    status_filter: Optional[str] = Query(None, alias="status"),
    keyword: Optional[str] = Query(None),
):
    stmt = (
        select(Order)
        .options(selectinload(Order.items), selectinload(Order.return_request))
        .order_by(Order.created_at.desc())
    )
    if status_filter == "RETURN":
        stmt = stmt.join(OrderReturn, OrderReturn.order_id == Order.id)
    elif status_filter and status_filter != "ALL":
        stmt = stmt.where(Order.status == status_filter)
    if keyword and keyword.strip():
        kw = f"%{keyword.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Order.order_code).like(kw),
                func.lower(Order.receiver_name).like(kw),
                func.lower(Order.phone).like(kw),
            )
        )
    orders = list((await db.execute(stmt)).scalars().all())
    active_returns = [o.return_request for o in orders if o.return_request is not None]
    if active_returns:
        await lazy_expire_returns(db, active_returns)
    return orders


ALLOWED_ADMIN_STATUS_TRANSITIONS: dict[str, set[str]] = {
    "PENDING": {"CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"},
    "CONFIRMED": {"SHIPPING", "COMPLETED", "CANCELLED"},
    "SHIPPING": {"COMPLETED", "CANCELLED"},
    "COMPLETED": set(),
    "CANCELLED": set(),
}

ORDER_STATUS_LABELS_VI: dict[str, str] = {
    "PENDING": "Chờ duyệt",
    "CONFIRMED": "Đã xác nhận",
    "SHIPPING": "Đang giao",
    "COMPLETED": "Hoàn thành",
    "CANCELLED": "Đã hủy",
}


@router.patch("/admin/{order_id}/status", response_model=OrderResponse, summary="[Admin] Cập nhật trạng thái đơn hàng")
async def admin_update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    order = (
        await db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(selectinload(Order.items), selectinload(Order.return_request))
            .with_for_update()
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    if order.status == "CANCELLED" and payload.status != "CANCELLED":
        raise HTTPException(status_code=400, detail="Không thể khôi phục đơn hàng đã hủy.")

    if order.status == "COMPLETED" and payload.status != "COMPLETED":
        raise HTTPException(
            status_code=400,
            detail="Đơn đã Hoàn thành là trạng thái cuối, không thể chuyển ngược hoặc hủy trực tiếp; vui lòng xử lý qua quy trình Hoàn hàng / Trả tiền.",
        )

    if payload.status == order.status:
        loaded = await _load_order_full(db, order_id)
        assert loaded is not None
        return loaded

    allowed_targets = ALLOWED_ADMIN_STATUS_TRANSITIONS.get(order.status, set())
    if payload.status not in allowed_targets:
        cur_label = ORDER_STATUS_LABELS_VI.get(order.status, order.status)
        next_label = ORDER_STATUS_LABELS_VI.get(payload.status, payload.status)
        raise HTTPException(
            status_code=400,
            detail=f"Trạng thái đơn hàng chỉ được chuyển một chiều tiến tới: không thể chuyển từ '{cur_label}' về '{next_label}'.",
        )

    # Hoàn kho nếu Admin hủy đơn chưa hoàn thành (PENDING, CONFIRMED hoặc SHIPPING)
    if payload.status == "CANCELLED" and order.status in ("PENDING", "CONFIRMED", "SHIPPING"):
        await restore_order_stock_once(db, order)

    order.status = payload.status
    if payload.status == "COMPLETED" and order.payment_method == "COD" and order.payment_status != "PAID":
        order.payment_status = "PAID"
        order.paid_at = datetime.now(timezone.utc)

    await db.commit()
    order = await _load_order_full(db, order_id)
    assert order is not None
    return order


@router.get("/{order_id}", response_model=OrderResponse, summary="Xem chi tiết đơn hàng")
async def get_order_detail(
    order_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    order = await _load_order_full(db, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    if order.user_id != current_user.id and current_user.role.lower() != "admin":
        raise HTTPException(status_code=403, detail="Bạn không có quyền xem đơn hàng này.")

    await _attach_review_flags(db, [order], order.user_id)
    return order


@router.post("/{order_id}/cancel", response_model=OrderResponse, summary="Hủy đơn hàng (chỉ khi PENDING)")
async def cancel_my_order(
    order_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = (
        select(Order)
        .where(Order.id == order_id, Order.user_id == current_user.id)
        .options(selectinload(Order.items), selectinload(Order.return_request))
        .with_for_update()
    )
    order = (await db.execute(stmt)).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    if order.status != "PENDING":
        raise HTTPException(status_code=400, detail="Chỉ có thể hủy đơn hàng đang ở trạng thái Chờ duyệt.")

    await restore_order_stock_once(db, order)
    order.status = "CANCELLED"
    add_admin_notification(
        db,
        event_type="ORDER_CANCELLED",
        title=f"Khách hủy đơn #{order.order_code}",
        message=f"Đơn hàng #{order.order_code} đã được khách hàng hủy và tự động hoàn kho.",
        link="/admin/orders",
    )
    await db.commit()

    order = await _load_order_full(db, order_id)
    assert order is not None
    await _attach_review_flags(db, [order], current_user.id)
    return order
