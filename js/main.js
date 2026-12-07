/* =========================================================
   MELLOW BEAN · 동작 스크립트
   ========================================================= */

// ----- 1. 스크롤하면 상단 메뉴바 아래에 이중선 표시 -----
const header = document.getElementById('header');
const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// ----- 2. 모바일 메뉴 (☰ 버튼) 열고 닫기 -----
const navToggle = document.getElementById('navToggle');
const nav = document.getElementById('nav');

const setMenu = (open) => {
  nav.classList.toggle('is-open', open);
  navToggle.setAttribute('aria-expanded', open);
  navToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  navToggle.textContent = open ? '✕' : '☰';
};

navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));

// 메뉴 링크를 누르면 메뉴 닫기
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

// 메뉴 바깥을 누르거나 Esc 키를 누르면 닫기
document.addEventListener('click', (e) => {
  if (nav.classList.contains('is-open') && !header.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('is-open')) {
    setMenu(false);
    navToggle.focus();
  }
});

// 화면이 PC/태블릿 폭(768px 이상)으로 넓어지면 모바일 메뉴 상태 초기화 (폰을 가로로 돌릴 때 등)
window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => {
  if (e.matches) setMenu(false);
});

// ----- 3. 맨 위로 가기 (TOP) 버튼 -----
const toTop = document.getElementById('toTop');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// 첫 화면을 지나 600px 이상 내려가면 버튼 보이기
const updateToTop = () => toTop.classList.toggle('is-visible', window.scrollY > 600);
window.addEventListener('scroll', updateToTop, { passive: true });
updateToTop();

toTop.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
});

// ----- 4. 로고 강조 효과 -----
// 스크롤을 내려 로고가 화면 밖으로 나갔다가, 다시 올라와 로고가 보이면 도장 찍듯 강조한다
const heroLogo = document.querySelector('.hero__logo');

if (heroLogo) {
  let hasLeft = false; // 로고가 한 번이라도 화면 밖으로 완전히 나갔는지

  const checkLogo = () => {
    const r = heroLogo.getBoundingClientRect();
    // 로고가 화면에 보이는 비율 (0 = 안 보임, 1 = 전부 보임)
    const visible = (Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0)) / r.height;

    if (visible <= 0) {
      hasLeft = true;
    } else if (hasLeft && visible >= 0.6) {
      hasLeft = false;
      heroLogo.classList.remove('is-emphasized');
      void heroLogo.offsetWidth; // 애니메이션을 처음부터 다시 재생하기 위한 트릭
      heroLogo.classList.add('is-emphasized');
    }
  };

  window.addEventListener('scroll', checkLogo, { passive: true });
  heroLogo.addEventListener('animationend', (e) => {
    if (e.target === heroLogo) heroLogo.classList.remove('is-emphasized');
  });
}

// ----- 5. 스크롤하면 내용이 살짝 떠오르며 나타나기 -----
// 나중에 불러온 메뉴 카드에도 쓸 수 있도록 함수(observeReveal)로 만들어 둔다
const revealObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target); // 한 번 나타나면 다시 감추지 않음
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' })
  : null;

const observeReveal = (items) => {
  items.forEach((item) => {
    if (revealObserver) revealObserver.observe(item);
    else item.classList.add('is-visible');
  });
};

observeReveal(document.querySelectorAll('.reveal'));

// ----- 6. 메뉴 불러오기 (Supabase 메뉴 표 → 대표 메뉴 + 전체 메뉴) -----
// 메뉴를 추가·수정하려면 Supabase SQL Editor 에서 menus 표를 고친다 (sql/03 참고)
// 연결 정보는 js/config.js 에 있다
const config = window.MELLOW_CONFIG || {};
const PER_PAGE = config.menusPerPage || 12;

const signatureList = document.getElementById('signatureList');
const menuGrid = document.getElementById('menuGrid');
const pagination = document.getElementById('menuPagination');
const cardTemplate = document.getElementById('menuCardTemplate');
const signatureTemplate = document.getElementById('signatureTemplate');

let allMenus = [];   // 불러온 전체 메뉴
let currentPage = 1; // 지금 보고 있는 페이지

// 5000 → "5,000원"
const formatPrice = (price) => `${Number(price).toLocaleString('ko-KR')}원`;

// 메뉴 표에서 '보이는 메뉴'를 순서대로 가져온다
const fetchMenus = async () => {
  const { supabaseUrl, supabaseKey } = config;
  if (!supabaseUrl || !supabaseKey || supabaseKey.startsWith('여기에')) {
    throw new Error('js/config.js 에 Supabase 공개용 키를 넣어 주세요.');
  }
  const query = 'select=*&is_visible=eq.true&order=sort_order.asc,id.asc';
  const res = await fetch(`${supabaseUrl}/rest/v1/menus?${query}`, {
    headers: { apikey: supabaseKey },
  });
  if (!res.ok) throw new Error(`메뉴를 불러오지 못했습니다 (${res.status})`);
  return res.json();
};

// 사진 칸 채우기 (사진 경로가 비어 있으면 'No Image' 칸으로 표시)
const fillImage = (img, menu) => {
  if (menu.image_url) {
    img.src = menu.image_url;
    img.alt = menu.image_alt || menu.name;
  } else {
    img.parentElement.classList.add('is-empty');
    img.remove();
  }
};

// 안내 문구 한 줄 보여 주기 (불러오는 중, 오류, 메뉴 없음)
const showStatus = (box, text) => {
  const p = document.createElement('p');
  p.className = 'menu-status';
  p.textContent = text;
  box.replaceChildren(p);
};

// 대표 메뉴 그리기
const renderSignature = () => {
  const items = allMenus.filter((m) => m.is_signature);
  if (!items.length) {
    showStatus(signatureList, '준비 중인 대표 메뉴입니다.');
    return;
  }
  const nodes = items.map((menu, i) => {
    const el = signatureTemplate.content.firstElementChild.cloneNode(true);
    el.querySelector('.signature__no').textContent = `No.${String(i + 1).padStart(2, '0')}`;
    fillImage(el.querySelector('img'), menu);
    el.querySelector('.signature__name-ko').textContent = menu.name;
    el.querySelector('.signature__name small').textContent = menu.name_en;
    el.querySelector('.signature__desc').textContent = menu.signature_description || menu.description;
    el.querySelector('.price').textContent = formatPrice(menu.price);
    el.classList.add('reveal');
    return el;
  });
  signatureList.replaceChildren(...nodes);
  observeReveal(nodes);
};

// 전체 메뉴 중 지금 페이지의 카드 그리기 (한 페이지에 PER_PAGE 개)
// animate: 처음 불러올 때만 떠오르는 효과를 쓰고, 페이지를 넘길 때는 바로 보여 준다
const renderMenuPage = ({ animate = true } = {}) => {
  if (!allMenus.length) {
    showStatus(menuGrid, '준비 중인 메뉴입니다.');
    pagination.hidden = true;
    return;
  }
  const start = (currentPage - 1) * PER_PAGE;
  const nodes = allMenus.slice(start, start + PER_PAGE).map((menu) => {
    const el = cardTemplate.content.firstElementChild.cloneNode(true);
    fillImage(el.querySelector('img'), menu);
    el.querySelector('.card__name-ko').textContent = menu.name;
    el.querySelector('.card__name small').textContent = menu.name_en;
    el.querySelector('.card__desc').textContent = menu.description;
    el.querySelector('.price').textContent = formatPrice(menu.price);
    el.querySelector('.card__open').addEventListener('click', (e) => openMenuModal(menu, e.currentTarget));
    const orderButton = el.querySelector('.card__order');
    orderButton.setAttribute('aria-label', `${menu.name} 주문하기`);
    orderButton.addEventListener('click', () => addToCart(menu));
    if (animate) el.classList.add('reveal');
    return el;
  });
  menuGrid.replaceChildren(...nodes);
  if (animate) observeReveal(nodes);
  renderPagination();
};

// 페이지 번호 버튼 그리기 (메뉴가 한 페이지에 다 들어가면 숨김)
const renderPagination = () => {
  const totalPages = Math.ceil(allMenus.length / PER_PAGE);
  pagination.hidden = totalPages <= 1;
  if (totalPages <= 1) return;

  const makeButton = (label, page, { current = false, disabled = false, ariaLabel } = {}) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pagination__btn';
    btn.textContent = label;
    if (ariaLabel) btn.setAttribute('aria-label', ariaLabel);
    if (current) btn.setAttribute('aria-current', 'page');
    btn.disabled = disabled;
    btn.addEventListener('click', () => goToPage(page));
    return btn;
  };

  const buttons = [makeButton('‹', currentPage - 1, { disabled: currentPage === 1, ariaLabel: '이전 페이지' })];
  for (let p = 1; p <= totalPages; p++) {
    buttons.push(makeButton(String(p), p, { current: p === currentPage, ariaLabel: `${p}페이지` }));
  }
  buttons.push(makeButton('›', currentPage + 1, { disabled: currentPage === totalPages, ariaLabel: '다음 페이지' }));
  pagination.replaceChildren(...buttons);
};

// 다른 페이지로 넘기고, 메뉴판 맨 위로 이동
const goToPage = (page) => {
  currentPage = page;
  renderMenuPage({ animate: false });
  document.getElementById('menu').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
};

// ----- 7. 메뉴 설명 팝업 -----
// 메뉴 카드를 누르면 열리고, ✕ 버튼 · 팝업 바깥 · Esc 키로 닫는다
const modal = document.getElementById('menuModal');
const modalImage = document.getElementById('menuModalImage');
let lastOpener = null; // 팝업을 닫은 뒤 키보드 포커스를 되돌려 줄 카드 버튼
let modalMenu = null;  // 지금 팝업에 보이는 메뉴 ([장바구니에 담기] 에서 쓴다)

const openMenuModal = (menu, opener) => {
  lastOpener = opener;
  modalMenu = menu;
  const imageBox = modalImage.parentElement;
  imageBox.hidden = !menu.image_url;
  if (menu.image_url) {
    modalImage.src = menu.image_url;
    modalImage.alt = menu.image_alt || menu.name;
  }
  document.getElementById('menuModalBadge').hidden = !menu.is_signature;
  document.getElementById('menuModalName').textContent = menu.name;
  document.getElementById('menuModalEn').textContent = menu.name_en;
  // 긴 소개글이 있으면 그것을, 없으면 한 줄 설명을 보여 준다
  document.getElementById('menuModalDesc').textContent = menu.signature_description || menu.description;
  document.getElementById('menuModalPrice').textContent = formatPrice(menu.price);

  modal.showModal();
  document.documentElement.classList.add('is-modal-open'); // 뒤 화면 스크롤 막기
};

const closeMenuModal = () => modal.close();

document.getElementById('menuModalClose').addEventListener('click', closeMenuModal);
// 팝업 바깥(어두운 배경)을 누르면 닫기
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeMenuModal();
});
// Esc 로 닫든 버튼으로 닫든, 닫히면 뒷정리
modal.addEventListener('close', () => {
  document.documentElement.classList.remove('is-modal-open');
  if (lastOpener) lastOpener.focus();
});

// 팝업의 [장바구니에 담기]: 담고 팝업을 닫는다
document.getElementById('menuModalOrder').addEventListener('click', () => {
  if (modalMenu) addToCart(modalMenu);
  closeMenuModal();
});

// ----- 8. 주문하기 → 장바구니에 담기 -----
// 장바구니는 js/cart.js (window.MellowCart). 결제는 장바구니 페이지(pages/장바구니.html)에서 한다
const Cart = window.MellowCart;
const cartToast = document.getElementById('cartToast');
const cartToastText = document.getElementById('cartToastText');
let toastTimer = null;

// 화면 아래에 "○○을(를) 장바구니에 담았습니다" 를 3.5초 동안 보여 준다
const showCartToast = (text) => {
  cartToastText.textContent = text;
  cartToast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => cartToast.classList.remove('is-visible'), 3500);
};
// 마우스를 올리거나 키보드로 [장바구니 보기] 에 오면 사라지지 않게
cartToast.addEventListener('mouseenter', () => clearTimeout(toastTimer));
cartToast.addEventListener('focusin', () => clearTimeout(toastTimer));
cartToast.addEventListener('mouseleave', () => {
  toastTimer = setTimeout(() => cartToast.classList.remove('is-visible'), 2000);
});

const addToCart = (menu) => {
  const item = Cart.add(menu, 1);
  const maxed = item.quantity >= Cart.MAX_QTY;
  showCartToast(maxed
    ? `${menu.name}은(는) 최대 ${Cart.MAX_QTY}개까지 담을 수 있습니다.`
    : `${menu.name} 1개를 장바구니에 담았습니다. (지금 ${item.quantity}개)`);
};

// ----- 9. 시작: 메뉴를 불러와 화면에 그린다 -----
fetchMenus()
  .then((menus) => {
    allMenus = menus;
    renderSignature();
    renderMenuPage();
  })
  .catch((err) => {
    console.error(err);
    showStatus(signatureList, '메뉴를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    showStatus(menuGrid, '메뉴를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  });

// ----- 10. 우측 상단 로그인 버튼 -----
// 로그인하지 않았으면 [로그인] [회원가입], 로그인했으면 '○○님' [로그아웃] 을 보여 준다
// Supabase 연결은 js/supabase-client.js (window.MellowAuth)
const Auth = window.MellowAuth;
const loginLink = document.getElementById('loginLink');
const signupLink = document.getElementById('signupLink');
const userName = document.getElementById('userName');
const logoutButton = document.getElementById('logoutButton');
const mypageLink = document.getElementById('mypageLink'); // 로그인했을 때만 보이는 [내 정보]

const showLoggedIn = (session) => {
  const email = (session.user && session.user.email) || '';
  userName.textContent = email ? `${email.split('@')[0]}님` : '';
  userName.title = email;
  loginLink.hidden = true;
  signupLink.hidden = true;
  userName.hidden = !email;
  mypageLink.hidden = false;
  logoutButton.hidden = false;
};

if (Auth) {
  Auth.getSession()
    .then((session) => { if (session) showLoggedIn(session); })
    .catch((err) => console.error(err));

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = '처리 중...';
    await Auth.signOut();
    window.location.reload();
  });
}
