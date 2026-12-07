/* =========================================================
   MELLOW BEAN · 장바구니 페이지 동작 (pages/장바구니.html)
   - 담은 메뉴 보여 주기 · 수량 바꾸기 · 빼기 · 합계
   - [결제하기]: 로그인 확인 → Supabase place_order 함수로 주문 저장 (가상 결제) → 주문완료.html
   공통 도구: Auth, $, PAGE, showMessage, setBusy (js/auth-common.js)
             장바구니 window.MellowCart (js/cart.js), 주문 window.MellowOrders (js/orders.js)
   ========================================================= */

const Cart = window.MellowCart;
const Orders = window.MellowOrders;

const cartMessage = $('cartMessage');
const cartList = $('cartList');
const payButton = $('payButton');
const orderRequest = $('orderRequest');
const itemTemplate = $('cartItemTemplate');

// 5000 → "5,000원"
const formatPrice = (price) => `${Number(price).toLocaleString('ko-KR')}원`;

// 메뉴 사진 경로는 사이트 맨 위 폴더 기준(images/...)이라, pages/ 에서는 한 단계 위로
const imagePath = (url) => (/^(https?:|data:|\/)/.test(url) ? url : `../${url}`);

let isLoggedIn = false;

// ----- 1. 화면 그리기 -----
// focusKey: 다시 그린 뒤 키보드 포커스를 되돌릴 버튼 (예: '2:1' = 2번 메뉴의 + 버튼)
const render = (focusKey = '') => {
  const items = Cart.read();
  $('cartEmpty').hidden = items.length > 0;
  $('cartFilled').hidden = items.length === 0;
  if (!items.length) return;

  const nodes = items.map((item) => {
    const li = itemTemplate.content.firstElementChild.cloneNode(true);
    const img = li.querySelector('img');
    if (item.image_url) {
      img.src = imagePath(item.image_url);
      img.alt = item.image_alt || item.name;
    } else {
      li.querySelector('.cart-item__image').classList.add('is-empty');
      img.remove();
    }
    li.querySelector('.cart-item__name').textContent = item.name;
    li.querySelector('.cart-item__unit').textContent = `한 개 ${formatPrice(item.price)}`;
    li.querySelector('.qty__value').textContent = item.quantity;
    li.querySelector('.cart-item__total').textContent = formatPrice(item.price * item.quantity);

    li.querySelectorAll('.qty__btn').forEach((btn) => {
      const step = Number(btn.dataset.step);
      btn.dataset.key = `${item.id}:${step}`;
      btn.setAttribute('aria-label', `${item.name} ${step > 0 ? '하나 더' : '하나 빼기'} (지금 ${item.quantity}개)`);
      btn.disabled = step < 0 ? item.quantity <= 1 : item.quantity >= Cart.MAX_QTY;
      btn.addEventListener('click', () => {
        Cart.setQuantity(item.id, item.quantity + step);
        render(btn.dataset.key);
      });
    });

    const removeBtn = li.querySelector('.cart-item__remove');
    removeBtn.setAttribute('aria-label', `${item.name} 빼기`);
    removeBtn.addEventListener('click', () => {
      Cart.remove(item.id);
      showMessage(cartMessage, `${item.name}을(를) 장바구니에서 뺐습니다.`, 'success');
      render();
    });
    return li;
  });
  cartList.replaceChildren(...nodes);

  $('cartCount').textContent = `${Cart.count(items)}개`;
  $('cartTotal').textContent = formatPrice(Cart.total(items));

  if (focusKey) {
    const target = cartList.querySelector(`[data-key="${focusKey}"]`);
    // 끝까지 줄여 버튼이 막혔으면 반대쪽 버튼으로
    (target && !target.disabled ? target : target?.parentElement.querySelector('.qty__btn:not(:disabled)'))?.focus();
  }
};

// 다른 탭에서 장바구니를 바꾸면 이 화면도 맞춘다
window.addEventListener('storage', (e) => { if (e.key === 'mellow-cart') render(); });

// ----- 2. 메뉴 정보 새로고침 -----
// 담아 둔 뒤 가격이 바뀌었거나 판매가 끝난 메뉴가 있으면 장바구니를 맞추고 알려 준다
const refreshMenus = async () => {
  const items = Cart.read();
  if (!items.length) return;
  const { supabaseUrl, supabaseKey } = window.MELLOW_CONFIG;
  const ids = items.map((i) => i.id).join(',');
  const res = await fetch(
    `${supabaseUrl}/rest/v1/menus?select=id,name,name_en,price,image_url,image_alt&is_visible=eq.true&id=in.(${ids})`,
    { headers: { apikey: supabaseKey } },
  );
  if (!res.ok) throw new Error(`메뉴 정보를 불러오지 못했습니다 (${res.status})`);
  const menus = new Map((await res.json()).map((m) => [m.id, m]));

  const notes = [];
  const updated = [];
  items.forEach((item) => {
    const menu = menus.get(item.id);
    if (!menu) {
      notes.push(`${item.name}은(는) 지금 주문할 수 없어 장바구니에서 뺐습니다.`);
      return;
    }
    if (menu.price !== item.price) {
      notes.push(`${menu.name} 가격이 ${formatPrice(item.price)} → ${formatPrice(menu.price)}(으)로 바뀌었습니다.`);
    }
    updated.push({ ...item, name: menu.name, name_en: menu.name_en, price: menu.price,
      image_url: menu.image_url, image_alt: menu.image_alt });
  });

  Cart.replaceAll(updated);
  render();
  if (notes.length) showMessage(cartMessage, notes.join(' '));
  return notes.length > 0;
};

// ----- 3. 요청사항: 로그인하러 다녀와도 지워지지 않게 이 탭에 잠시 기억 -----
const REQUEST_KEY = 'mellow-order-request';
orderRequest.value = sessionStorage.getItem(REQUEST_KEY) || '';
orderRequest.addEventListener('input', () => sessionStorage.setItem(REQUEST_KEY, orderRequest.value));

// ----- 4. 결제하기 -----
const goLogin = () => {
  rememberAfterLogin(PAGE.cart); // 로그인이 끝나면 이 장바구니로 돌아온다
  window.location.href = PAGE.login;
};

payButton.addEventListener('click', async () => {
  if (payButton.disabled) return;
  const items = Cart.read();
  if (!items.length) { render(); return; }

  // 로그인 확인 (저장된 로그인이 만료됐으면 여기서 알게 된다)
  const session = await Auth.getSession().catch(() => null);
  if (!session) {
    showMessage(cartMessage, '로그인이 필요합니다. 로그인 페이지로 이동합니다.', 'success');
    setTimeout(goLogin, 800);
    return;
  }

  setBusy(payButton, true);
  showMessage(cartMessage, '결제하는 중입니다…', 'success');
  try {
    const result = await Orders.placeOrder(items, {
      request: orderRequest.value.trim(),
      expectedTotal: Cart.total(items), // 화면에 보인 금액과 실제 금액이 다르면 주문하지 않는다
    });
    // 주문 완료 → 장바구니 · 요청사항 비우고 완료 페이지로
    Cart.clear();
    sessionStorage.removeItem(REQUEST_KEY);
    window.location.replace(`${PAGE.orderComplete}?id=${encodeURIComponent(result.order_id)}`);
  } catch (err) {
    console.error(err);
    if (err.code === 'not_logged_in' || err.status === 401) {
      showMessage(cartMessage, '로그인이 만료되었습니다. 다시 로그인해 주세요.');
      setBusy(payButton, false);
      setTimeout(goLogin, 1200);
      return;
    }
    showMessage(cartMessage, Orders.toKorean(err));
    setBusy(payButton, false);
    // 가격 · 판매 여부가 바뀐 경우 장바구니를 최신으로 맞춘다
    if (err.code === 'P0001') refreshMenus().catch(console.error);
  }
});

// ----- 5. 시작 -----
render();

// 로그인 여부에 따라 버튼 문구를 바꾼다
Auth.getSession()
  .then((session) => {
    isLoggedIn = !!session;
    payButton.textContent = isLoggedIn ? '결제하기' : '로그인하고 결제하기';
    $('loginNote').hidden = isLoggedIn;
  })
  .catch(console.error);

refreshMenus().catch((err) => console.error(err));
