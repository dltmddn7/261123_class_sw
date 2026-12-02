/* =========================================================
   MELLOW BEAN · 로그인 페이지 동작 (로그인.html)
   공통 도구(MSG, toKorean, showMessage 등)는 js/auth-common.js 에 있다
   ========================================================= */

const SAVED_EMAIL_KEY = 'mellow_saved_email';

// ----- 1. 로그인 -----
const loginForm = $('loginForm');
const loginEmail = $('loginEmail');
const loginPassword = $('loginPassword');
const rememberEmail = $('rememberEmail');
const loginMessage = $('loginMessage');
const loginButton = $('loginButton');

// 1-1. 저장해 둔 이메일 미리 채우기 (회원가입 직후라면 가입한 이메일을 채운다)
const emailFromSignup = new URLSearchParams(window.location.search).get('email');
const savedEmail = localStorage.getItem(SAVED_EMAIL_KEY);
if (savedEmail) rememberEmail.checked = true;
loginEmail.value = emailFromSignup || savedEmail || '';

// 체크를 풀면 저장된 이메일도 바로 지운다
rememberEmail.addEventListener('change', () => {
  if (!rememberEmail.checked) localStorage.removeItem(SAVED_EMAIL_KEY);
});

// 1-2. 비밀번호 보기/숨기기 (눈 아이콘)
setupEyeToggle($('eyeToggle'), loginPassword);

// 1-3. 로그인 버튼
loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (loginButton.disabled) return;

  const email = loginEmail.value.trim();
  const password = loginPassword.value;
  if (!isEmail(email)) { showMessage(loginMessage, MSG.emailFormat); loginEmail.focus(); return; }
  if (!password) { showMessage(loginMessage, MSG.wrongLogin); loginPassword.focus(); return; }

  setBusy(loginButton, true);
  clearMessage(loginMessage);

  Auth.signIn({ email, password })
    .then(() => {
      if (rememberEmail.checked) localStorage.setItem(SAVED_EMAIL_KEY, email);
      else localStorage.removeItem(SAVED_EMAIL_KEY);
      showMessage(loginMessage, MSG.loginDone, 'success');
      goHome(); // 메인으로 넘어갈 때까지 버튼은 계속 막아 둔다
    })
    .catch((err) => {
      console.error(err);
      showMessage(loginMessage, toKorean(err));
      setBusy(loginButton, false);
    });
});

// ----- 2. 비밀번호 찾기 -----
const findForm = $('findForm');
const findEmail = $('findEmail');
const findMessage = $('findMessage');
const findButton = $('findButton');

const showFind = (open) => {
  loginForm.hidden = open;
  findForm.hidden = !open;
  if (open) {
    findEmail.value = loginEmail.value.trim();
    clearMessage(findMessage);
    findEmail.focus();
  } else {
    $('openFind').focus();
  }
};
$('openFind').addEventListener('click', () => showFind(true));
$('closeFind').addEventListener('click', () => showFind(false));

findForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (findButton.disabled) return;

  const email = findEmail.value.trim();
  if (!isEmail(email)) { showMessage(findMessage, MSG.emailFormat); findEmail.focus(); return; }

  setBusy(findButton, true);
  clearMessage(findMessage);
  try {
    await Auth.resetPasswordForEmail(email, pageUrl(PAGE.login));
    showMessage(findMessage, MSG.resetSent, 'success');
  } catch (err) {
    console.error(err);
    showMessage(findMessage, toKorean(err));
  } finally {
    setBusy(findButton, false);
  }
});

// ----- 3. 새 비밀번호 설정 (재설정 메일의 링크를 누르고 돌아왔을 때) -----
const recoveryForm = $('recoveryForm');
const newPassword = $('newPassword');
const newPassword2 = $('newPassword2');
const recoveryMessage = $('recoveryMessage');
const recoveryButton = $('recoveryButton');
let recoverySession = null;

watchPassword(newPassword, newPassword2, $('newPwRule'), $('newPwMatch'));

const showRecovery = (session) => {
  recoverySession = session;
  loginForm.hidden = true;
  findForm.hidden = true;
  $('authSwitch').hidden = true;
  recoveryForm.hidden = false;
  newPassword.focus();
};

recoveryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (recoveryButton.disabled) return;
  if (newPassword.value.length < 6) { showMessage(recoveryMessage, MSG.pwLength); newPassword.focus(); return; }
  if (newPassword.value !== newPassword2.value) { showMessage(recoveryMessage, MSG.pwMismatch); newPassword2.focus(); return; }

  setBusy(recoveryButton, true);
  clearMessage(recoveryMessage);
  try {
    await Auth.updatePassword(newPassword.value, recoverySession.access_token);
    Auth.saveSession(recoverySession);
    showMessage(recoveryMessage, MSG.passwordChanged, 'success');
    goHome(1200);
  } catch (err) {
    console.error(err);
    showMessage(recoveryMessage, toKorean(err));
    setBusy(recoveryButton, false);
  }
});

// ----- 4. 소셜 로그인 (카카오 · 구글 · 네이버) -----
// Supabase 에서 켠 로그인 방법만 동작한다 (Authentication > Sign In / Providers)
// 네이버는 Supabase 가 기본 지원하지 않아 지금은 안내 문구만 보여 준다
const socialMessage = $('socialMessage');
const socialButtons = [...document.querySelectorAll('.social__btn')];
const PROVIDER_NAME = { kakao: '카카오', google: '구글', naver: '네이버' };
const SUPPORTED_PROVIDERS = ['kakao', 'google'];

const setSocialBusy = (busy) => socialButtons.forEach((b) => {
  b.disabled = busy;
  b.setAttribute('aria-busy', busy);
});

const socialLogin = async (provider) => {
  const name = PROVIDER_NAME[provider];
  clearMessage(socialMessage);

  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    showMessage(socialMessage, `${name} 로그인은 준비 중입니다. 이메일 또는 다른 간편 로그인을 이용해주세요.`);
    return;
  }
  const redirectTo = pageUrl(PAGE.login);
  if (!redirectTo) { showMessage(socialMessage, MSG.needServer); return; }

  setSocialBusy(true);
  showMessage(socialMessage, '처리 중...', 'success');
  try {
    // Supabase 에서 이 로그인 방법을 켜 두었는지 먼저 확인
    const settings = await Auth.getSettings();
    if (!settings.external || !settings.external[provider]) {
      showMessage(socialMessage, `${name} 로그인은 준비 중입니다. 이메일 또는 다른 간편 로그인을 이용해주세요.`);
      setSocialBusy(false);
      return;
    }
    showMessage(socialMessage, `${name} 로그인 화면으로 이동합니다...`, 'success');
    Auth.signInWithOAuth(provider, redirectTo); // 페이지가 넘어가므로 버튼은 막아 둔 채로 둔다
  } catch (err) {
    console.error(err);
    showMessage(socialMessage, toKorean(err));
    setSocialBusy(false);
  }
};

socialButtons.forEach((btn) => btn.addEventListener('click', () => socialLogin(btn.dataset.provider)));

// 소셜 로그인 화면에서 '뒤로 가기'로 돌아오면 버튼이 막힌 채로 남지 않게 되돌린다
window.addEventListener('pageshow', (e) => {
  if (e.persisted) { setSocialBusy(false); clearMessage(socialMessage); }
});

// ----- 5. 페이지를 열 때: 메일 링크·소셜 로그인에서 돌아왔는지, 이미 로그인했는지 확인 -----
(async () => {
  try {
    const fromUrl = await Auth.sessionFromUrl();

    if (fromUrl && fromUrl.error) {
      showMessage(loginMessage, toKorean(fromUrl.error));
    } else if (fromUrl && fromUrl.type === 'recovery') {
      revealPage();
      showRecovery(fromUrl.session);
      return;
    } else if (fromUrl && fromUrl.session) {
      // 회원가입 인증 메일의 링크, 또는 소셜 로그인을 마치고 돌아온 경우 → 로그인 처리 후 메인으로
      Auth.saveSession(fromUrl.session);
      showMessage(loginMessage, fromUrl.type === 'signup' ? MSG.emailVerified : MSG.loginDone, 'success');
      setBusy(loginButton, true);
      revealPage();
      goHome(1200);
      return;
    }
  } catch (err) {
    console.error(err);
  }

  if (await redirectIfLoggedIn()) return;
  revealPage();
})();
