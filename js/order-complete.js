/* =========================================================
   MELLOW BEAN · 주문 완료 페이지 동작 (pages/주문완료.html)
   주소의 ?id=... 로 Supabase 에서 '내 주문' 을 다시 불러와 보여 준다
   (화면에 보이면 = 주문이 Supabase 에 제대로 저장되었다는 뜻)
   공통 도구: Auth, $, PAGE, showMessage, revealPage (js/auth-common.js), 주문 window.MellowOrders (js/orders.js)
   ========================================================= */

const Orders = window.MellowOrders;

const STATUS_LABEL = {
  paid:      '결제 완료',
  pending:   '결제 대기',
  cancelled: '주문 취소',
};
const PAYMENT_LABEL = { test: '테스트 결제' };

const formatPrice = (price) => `${Number(price).toLocaleString('ko-KR')}원`;
// "2026-12-07T11:20:00Z" → "2026. 12. 7. 오후 8:20"
const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });

// ----- 1. 화면 채우기 -----
const fillOrder = (order) => {
  $('orderNo').textContent = order.order_no || `#${order.id}`;
  $('orderDate').textContent = formatDateTime(order.paid_at || order.created_at);
  const payment = PAYMENT_LABEL[order.payment_method] || order.payment_method;
  $('orderStatus').textContent = `${STATUS_LABEL[order.status] || order.status} (${payment})`;
  $('orderRequest').textContent = order.request || '없음';
  $('orderRequest').classList.toggle('is-empty', !order.request);

  const lines = order.order_items.map((line) => {
    const li = document.createElement('li');
    li.className = 'order-line';
    const name = document.createElement('span');
    name.className = 'order-line__name';
    name.textContent = `${line.menu_name} × ${line.quantity}`;
    const price = document.createElement('span');
    price.className = 'order-line__price';
    price.textContent = formatPrice(line.line_total);
    li.append(name, price);
    return li;
  });
  $('orderLines').replaceChildren(...lines);

  $('orderCount').textContent = `${order.item_count}개`;
  $('orderTotal').textContent = formatPrice(order.total_price);
  $('orderDetail').hidden = false;
};

// 주문을 찾지 못했을 때는 제목을 바꾸고 안내만 보여 준다
const showProblem = (text) => {
  $('completeTitle').textContent = '주문 정보를 찾을 수 없습니다';
  $('completeLead').hidden = true;
  showMessage($('completeMessage'), text);
};

// ----- 2. 페이지를 열 때: 로그인 확인 → 주문 불러오기 -----
(async () => {
  const session = await Auth.getSession().catch(() => null);
  if (!session) {
    window.location.replace(PAGE.login);
    return;
  }

  const id = new URLSearchParams(window.location.search).get('id');
  if (!/^\d+$/.test(id || '')) {
    showProblem('주문번호가 올바르지 않습니다.');
    revealPage();
    return;
  }

  try {
    const order = await Orders.getOrder(id);
    if (order) fillOrder(order);
    else showProblem('이 계정으로 한 주문이 아니거나, 없는 주문입니다.');
  } catch (err) {
    console.error(err);
    showProblem(Orders.toKorean(err));
  }
  revealPage();
})();
