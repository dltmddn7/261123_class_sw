/* =========================================================
   MELLOW BEAN · 내 정보 페이지 동작 (mypage.html)
   로그인한 회원만 볼 수 있다. 로그인하지 않았으면 로그인 페이지로 보낸다
   공통 도구(Auth, $, PAGE, showMessage 등)는 js/auth-common.js 에 있다
   ========================================================= */

// 로그인 방법 이름 (Supabase 가 알려 주는 영어 이름 → 화면에 보일 한국어)
const PROVIDER_LABEL = {
  email:  '이메일',
  google: '구글',
  kakao:  '카카오',
};

// "2026-12-02T11:20:00Z" → "2026년 12월 2일"
const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }) : '-';

// 닉네임: 소셜 로그인은 카카오·구글이 보내 준 이름, 이메일 가입은 따로 정한 이름이 없다
const getNickname = (user) => {
  const meta = user.user_metadata || {};
  return meta.nickname || meta.name || meta.full_name || meta.preferred_username || meta.user_name || '';
};

// 로그인 방법: 처음 가입한 방법 (여러 방법을 연결했으면 모두 표시)
const getProviders = (user) => {
  const app = user.app_metadata || {};
  const list = Array.isArray(app.providers) && app.providers.length ? app.providers : [app.provider || 'email'];
  return list.map((p) => PROVIDER_LABEL[p] || p).join(', ');
};

// ----- 1. 화면 채우기 -----
const fillProfile = (user) => {
  $('infoEmail').textContent = user.email || '-';
  const nickname = getNickname(user);
  $('infoNickname').textContent = nickname || '등록된 닉네임이 없습니다';
  $('infoNickname').classList.toggle('is-empty', !nickname);
  $('infoJoined').textContent = formatDate(user.created_at);
  $('infoProvider').textContent = getProviders(user);
};

// ----- 2. 로그아웃 -----
const logoutButton = $('logoutButton');
logoutButton.addEventListener('click', async () => {
  setBusy(logoutButton, true);
  await Auth.signOut();
  window.location.replace(PAGE.home);
});

// ----- 3. 페이지를 열 때: 로그인 확인 → 회원 정보 불러오기 -----
(async () => {
  let user = null;
  try {
    user = await Auth.getUser(); // Supabase 에 직접 물어 최신 정보를 받는다
  } catch (err) {
    // 인터넷 문제 등으로 확인하지 못하면, 저장된 로그인 정보로라도 보여 준다
    console.error(err);
    const session = await Auth.getSession();
    user = session && session.user;
    if (user) showMessage($('mypageMessage'), '최신 정보를 불러오지 못해 저장된 정보로 표시합니다.');
  }

  if (!user) {
    // 로그인하지 않았으면 화면을 보여 주지 않고 로그인 페이지로
    window.location.replace(PAGE.login);
    return;
  }

  fillProfile(user);
  revealPage();
})();
