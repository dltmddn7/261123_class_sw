/* =========================================================
   MELLOW BEAN · 장바구니 (브라우저에 저장)
   - 담은 메뉴는 이 브라우저의 localStorage 에 저장된다 (로그인하지 않아도 담을 수 있다)
   - 가격은 화면에 보여 주기 위한 값일 뿐이고, 실제 결제 금액은 Supabase 의
     place_order 함수가 menus 표에서 다시 계산한다 (sql/06 참고)
   - index.html 과 pages/장바구니.html 이 함께 쓴다. 다른 파일에서는 window.MellowCart 로 꺼내 쓴다
   - 화면에서 data-cart-count 가 붙은 곳에는 담은 개수가 자동으로 표시된다
   ========================================================= */

(() => {
  const STORAGE_KEY = 'mellow-cart';
  const MAX_QTY = 99; // 메뉴 하나당 최대 수량 (sql/06 과 같은 값)

  // ----- 1. 읽기 · 저장 -----
  // 저장된 값이 망가져 있어도 오류 없이 빈 장바구니로 시작한다
  const read = () => {
    try {
      const items = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!Array.isArray(items)) return [];
      return items.filter((i) => i && Number.isInteger(i.id) && Number.isInteger(i.quantity) && i.quantity > 0);
    } catch {
      return [];
    }
  };

  const write = (items) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    notify(items);
  };

  // 바뀐 내용을 화면(개수 표시)과 다른 스크립트('cart:change' 이벤트)에 알린다
  const notify = (items = read()) => {
    updateBadges(items);
    window.dispatchEvent(new CustomEvent('cart:change', { detail: items }));
  };

  const clampQty = (n) => Math.min(MAX_QTY, Math.max(1, Math.floor(Number(n)) || 1));

  // ----- 2. 담기 · 수량 바꾸기 · 빼기 -----
  // menu: Supabase menus 표의 한 줄 (id, name, name_en, price, image_url, image_alt)
  const add = (menu, quantity = 1) => {
    const items = read();
    const found = items.find((i) => i.id === menu.id);
    if (found) {
      found.quantity = clampQty(found.quantity + quantity);
    } else {
      items.push({
        id: menu.id,
        name: menu.name,
        name_en: menu.name_en || '',
        price: menu.price,
        image_url: menu.image_url || '',
        image_alt: menu.image_alt || '',
        quantity: clampQty(quantity),
      });
    }
    write(items);
    return items.find((i) => i.id === menu.id);
  };

  const setQuantity = (id, quantity) => {
    const items = read();
    const found = items.find((i) => i.id === id);
    if (found) {
      found.quantity = clampQty(quantity);
      write(items);
    }
  };

  const remove = (id) => write(read().filter((i) => i.id !== id));
  const replaceAll = (items) => write(items);
  const clear = () => write([]);

  // ----- 3. 합계 -----
  const count = (items = read()) => items.reduce((sum, i) => sum + i.quantity, 0);
  const total = (items = read()) => items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  // ----- 4. 담은 개수 표시 (data-cart-count) -----
  // 0개면 숨기고, 100개 이상이면 '99+'
  const updateBadges = (items = read()) => {
    const n = count(items);
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = n > 99 ? '99+' : String(n);
      el.hidden = n === 0;
    });
  };

  // 다른 탭에서 장바구니를 바꿨을 때도 개수를 맞춘다
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) notify();
  });

  updateBadges();

  window.MellowCart = { read, add, setQuantity, remove, replaceAll, clear, count, total, MAX_QTY };
})();
