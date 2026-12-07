/* =========================================================
   MELLOW BEAN · 로그인 / 회원가입 페이지 공통 도구
   pages/ 안의 페이지(로그인 · 회원가입 · 내 정보 · 장바구니 · 주문 완료)가 함께 쓴다
   불러오는 순서: config.js → supabase-client.js → auth-common.js → (login.js 또는 signup.js)
   ========================================================= */

const Auth = window.MellowAuth;
const $ = (id) => document.getElementById(id);

// 페이지 주소 (한글 파일 이름) — 이 파일은 pages/ 안의 페이지에서만 불러오므로, pages/ 기준 경로
const PAGE = {
  home:   '../index.html',
  login:  '로그인.html',
  signup: '회원가입.html',
  cart:   '장바구니.html',
  orderComplete: '주문완료.html',
};

// ----- 1. 안내 문구 (한국어) -----
const MSG = {
  emailFormat:     '올바른 이메일 형식이 아닙니다.',
  pwLength:        '비밀번호는 6자 이상이어야 합니다.',
  pwMismatch:      '비밀번호가 일치하지 않습니다.',
  termsRequired:   '필수 약관에 동의해주세요.',
  emailExists:     '이미 가입된 이메일입니다.',
  wrongLogin:      '이메일 또는 비밀번호가 틀렸습니다.',
  notConfirmed:    '이메일 인증이 완료되지 않았습니다. 메일함을 확인해주세요.',
  tooMany:         '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
  signupDone:      '회원가입이 완료되었습니다.',
  verifyMail:      '인증 메일을 보냈습니다. 메일함을 확인해주세요.',
  loginDone:       '로그인 성공! 메인 페이지로 이동합니다.',
  resetSent:       '재설정 메일을 보냈습니다.',
  linkExpired:     '링크가 만료되었거나 이미 사용되었습니다. 다시 요청해주세요.',
  samePassword:    '기존 비밀번호와 다른 비밀번호를 입력해주세요.',
  passwordChanged: '비밀번호가 변경되었습니다. 메인 페이지로 이동합니다.',
  emailVerified:   '이메일 인증이 완료되었습니다. 메인 페이지로 이동합니다.',
  socialCancelled: '로그인이 취소되었습니다.',
  socialNoEmail:   '소셜 계정의 이메일 정보를 받을 수 없습니다. 이메일 제공에 동의한 뒤 다시 시도해주세요.',
  providerOff:     '이 로그인 방법은 아직 준비 중입니다.',
  needServer:      '소셜 로그인은 Live Server 등으로 연 페이지(http://...)에서만 동작합니다.',
  unknown:         '오류가 발생했습니다. 다시 시도해주세요.',
};

// Supabase 의 영어 오류를 한국어 문구로 바꾼다 (해당 문구가 없으면 MSG.unknown)
const toKorean = (err) => {
  const code = String(err?.code || '').toLowerCase();
  const text = String(err?.message || '').toLowerCase();
  const has = (...words) => words.some((w) => code.includes(w) || text.includes(w));

  if (err?.status === 429 || has('rate_limit', 'rate limit', 'too many', 'for security purposes')) return MSG.tooMany;
  if (has('user_already_exists', 'email_exists', 'already registered', 'already been registered')) return MSG.emailExists;
  if (has('invalid_credentials', 'invalid login credentials', 'invalid_grant')) return MSG.wrongLogin;
  if (has('email_not_confirmed', 'email not confirmed')) return MSG.notConfirmed;
  if (has('email_address_invalid', 'invalid format', 'validate email', 'is invalid')) return MSG.emailFormat;
  if (has('weak_password', 'at least 6')) return MSG.pwLength;
  if (has('same_password', 'different from the old')) return MSG.samePassword;
  if (has('otp_expired', 'expired')) return MSG.linkExpired;
  // 소셜 로그인 오류
  if (has('access_denied', 'cancel')) return MSG.socialCancelled;
  if (has('user email', 'email from external', 'email address is not')) return MSG.socialNoEmail;
  if (has('provider is not enabled', 'unsupported provider', 'provider_disabled')) return MSG.providerOff;
  return MSG.unknown;
};

// ----- 2. 입력값 검사 · 메시지 · 버튼 -----
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

// 결과 메시지 표시: type = 'success'(초록) | 'error'(빨강)
const showMessage = (box, text, type = 'error') => {
  box.textContent = text;
  box.classList.toggle('is-success', type === 'success');
  box.classList.toggle('is-error', type === 'error');
};
const clearMessage = (box) => showMessage(box, '', null);

// 요청 중에는 버튼을 막고 "처리 중..." 으로 바꿔 중복 클릭 방지
const setBusy = (button, busy) => {
  if (busy && !button.disabled) {
    button.dataset.label = button.textContent;
    button.textContent = '처리 중...';
  } else if (!busy && button.dataset.label) {
    button.textContent = button.dataset.label;
  }
  button.disabled = busy;
  button.setAttribute('aria-busy', busy);
};

// 로그인한 뒤 돌아갈 페이지
// 장바구니에서 [로그인하고 결제하기] 를 누르면 '장바구니.html' 을 적어 두고, 로그인이 끝나면 그리로 보낸다
// (이 탭에서만 기억한다. pages/ 안의 파일 이름만 받아서 엉뚱한 사이트로 보내지는 일이 없게 한다)
const AFTER_LOGIN_KEY = 'mellow-after-login';
const rememberAfterLogin = (page) => sessionStorage.setItem(AFTER_LOGIN_KEY, page);
const takeAfterLogin = () => {
  const page = sessionStorage.getItem(AFTER_LOGIN_KEY) || '';
  sessionStorage.removeItem(AFTER_LOGIN_KEY);
  return /^[\w가-힣-]+\.html$/.test(page) ? page : PAGE.home;
};

// 로그인 · 가입이 끝나면 메인(또는 위에서 적어 둔 페이지)으로
const goHome = (delay = 1000) => setTimeout(() => window.location.replace(takeAfterLogin()), delay);

// 메일 속 링크를 누르면 돌아올 주소. 파일을 바로 열었을 때(file://)는 보내지 않는다
const pageUrl = (file) =>
  window.location.protocol.startsWith('http') ? new URL(file, window.location.href).href : undefined;

// ----- 3. 비밀번호 칸 도우미 -----

// 눈 아이콘으로 비밀번호 보기/숨기기
const setupEyeToggle = (button, input) => {
  button.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', show);
    button.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
  });
};

// 입력하는 동안 "6자 이상 ✓" 와 비밀번호 일치 여부를 바로 보여 준다
const watchPassword = (pw, pw2, ruleBox, matchBox) => {
  const update = () => {
    const okLength = pw.value.length >= 6;
    ruleBox.textContent = okLength ? '6자 이상 ✓' : (pw.value ? '6자 이상 ✗' : '6자 이상');
    ruleBox.classList.toggle('is-ok', okLength);
    ruleBox.classList.toggle('is-error', !okLength && pw.value.length > 0);

    if (!pw2.value) {
      matchBox.textContent = '';
      pw2.removeAttribute('aria-invalid');
      return;
    }
    const same = pw.value === pw2.value;
    matchBox.textContent = same ? '비밀번호가 일치합니다 ✓' : MSG.pwMismatch;
    matchBox.classList.toggle('is-ok', same);
    matchBox.classList.toggle('is-error', !same);
    pw2.setAttribute('aria-invalid', !same);
  };
  pw.addEventListener('input', update);
  pw2.addEventListener('input', update);
  return update;
};

// ----- 4. 페이지 보이기 -----
// 로그인 상태 확인이 끝날 때까지 카드를 숨겨 두었다가 보여 준다 (이미 로그인한 사람은 깜빡임 없이 메인으로)
const revealPage = () => document.documentElement.classList.remove('is-checking');

// 이미 로그인된 상태면 메인(또는 돌아갈 페이지)으로 보내고 true 를 돌려준다
const redirectIfLoggedIn = async () => {
  try {
    if (await Auth.getSession()) {
      window.location.replace(takeAfterLogin());
      return true;
    }
  } catch (err) {
    console.error(err);
  }
  return false;
};
