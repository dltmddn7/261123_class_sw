/* =========================================================
   MELLOW BEAN · 회원가입 페이지 동작 (회원가입.html)
   공통 도구(MSG, toKorean, showMessage 등)는 js/auth-common.js 에 있다
   ========================================================= */

const signupForm = $('signupForm');
const signupEmail = $('signupEmail');
const signupPassword = $('signupPassword');
const signupPassword2 = $('signupPassword2');
const signupMessage = $('signupMessage');
const signupButton = $('signupButton');

// ----- 1. 비밀번호: "6자 이상 ✓" · 일치 여부 실시간 표시 -----
const refreshPasswordHints = watchPassword(signupPassword, signupPassword2, $('pwRule'), $('pwMatch'));

// ----- 2. 약관 동의: [전체 동의] ↔ 개별 항목 -----
const agreeAll = $('agreeAll');
const agreeItems = [...document.querySelectorAll('.agree')];

const syncAgreeAll = () => {
  const count = agreeItems.filter((b) => b.checked).length;
  agreeAll.checked = count === agreeItems.length;
  agreeAll.indeterminate = count > 0 && count < agreeItems.length;
};

agreeAll.addEventListener('change', () => {
  agreeItems.forEach((box) => { box.checked = agreeAll.checked; });
  agreeAll.indeterminate = false;
});
agreeItems.forEach((box) => box.addEventListener('change', syncAgreeAll));

const requiredAgreed = () => agreeItems.filter((b) => b.dataset.required).every((b) => b.checked);

// ----- 3. 회원가입 버튼 -----
signupForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (signupButton.disabled) return;

  const email = signupEmail.value.trim();
  const password = signupPassword.value;

  if (!isEmail(email)) { showMessage(signupMessage, MSG.emailFormat); signupEmail.focus(); return; }
  if (password.length < 6) { showMessage(signupMessage, MSG.pwLength); signupPassword.focus(); return; }
  if (password !== signupPassword2.value) { showMessage(signupMessage, MSG.pwMismatch); signupPassword2.focus(); return; }
  if (!requiredAgreed()) { showMessage(signupMessage, MSG.termsRequired); agreeAll.focus(); return; }

  setBusy(signupButton, true);
  clearMessage(signupMessage);

  try {
    const { user, session } = await Auth.signUp({
      email,
      password,
      // 약관 동의 내용을 회원 정보(user_metadata)에 함께 저장
      data: {
        agree_terms: true,
        agree_privacy: true,
        agree_marketing: $('agreeMarketing').checked,
        agreed_at: new Date().toISOString(),
      },
      // 인증 메일의 링크를 누르면 로그인 페이지로 돌아온다 (거기서 자동 로그인 → 메인)
      redirectTo: pageUrl(PAGE.login),
    });

    // 이메일 인증을 켜 둔 경우, 이미 가입된 이메일이면 오류 대신 'identities 가 빈 회원'이 돌아온다
    if (!session && user && Array.isArray(user.identities) && user.identities.length === 0) {
      showMessage(signupMessage, MSG.emailExists);
      setBusy(signupButton, false);
      return;
    }

    if (session) {
      // 이메일 인증 없이 바로 가입·로그인된 경우 → 메인으로
      showMessage(signupMessage, `${MSG.signupDone} 메인 페이지로 이동합니다.`, 'success');
      goHome(1200);
      return; // 이동할 때까지 버튼은 막아 둔다
    }

    // 이메일 인증이 필요한 경우 → 안내 후 로그인 페이지로 가는 링크 보여 주기
    showMessage(signupMessage, `${MSG.signupDone} ${MSG.verifyMail}`, 'success');
    signupForm.reset();
    agreeAll.indeterminate = false;
    refreshPasswordHints();
    $('goLogin').href = `${PAGE.login}?email=${encodeURIComponent(email)}`;
    $('goLogin').hidden = false;
    setBusy(signupButton, false);
  } catch (err) {
    console.error(err);
    showMessage(signupMessage, toKorean(err));
    setBusy(signupButton, false);
  }
});

// ----- 4. 페이지를 열 때: 이미 로그인했으면 메인으로 -----
(async () => {
  if (await redirectIfLoggedIn()) return;
  revealPage();
})();
