/* =========================================================
   MELLOW BEAN · Supabase 연결 (회원가입 · 로그인)
   - 주소와 키는 js/config.js 의 것을 그대로 쓴다 (이 파일보다 먼저 불러와야 한다)
   - '공개용 키(Publishable Key)' 만 사용한다
     ⚠️ Secret Key(sb_secret_...)나 service_role 키는 절대 쓰지 않는다
   - 외부 라이브러리 없이 fetch 로 Supabase Auth REST API 를 직접 부른다 (skill.md 제작 규칙 6)
   - 다른 페이지에서는 window.MellowAuth 로 꺼내 쓴다
   ========================================================= */

(() => {
  const { supabaseUrl, supabaseKey } = window.MELLOW_CONFIG || {};

  // ----- 1. 안전장치: 비밀 키가 들어 있으면 아예 동작하지 않게 막는다 -----
  const isSecretKey = (key = '') => {
    if (key.startsWith('sb_secret_')) return true;
    // 옛 방식 키(eyJ... 로 시작하는 JWT)는 안에 적힌 역할(role)을 확인한다
    if (key.startsWith('eyJ')) {
      try {
        const payload = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return payload.role === 'service_role';
      } catch { return false; }
    }
    return false;
  };

  if (!supabaseUrl || !supabaseKey) {
    console.error('js/config.js 에 Supabase 주소와 공개용 키를 넣어 주세요.');
  }
  if (isSecretKey(supabaseKey)) {
    throw new Error('비밀 키(Secret / service_role)는 사이트에 넣으면 안 됩니다. 공개용 키로 바꿔 주세요.');
  }

  const AUTH_URL = `${supabaseUrl}/auth/v1`;
  // 로그인 정보를 브라우저에 저장할 이름 (supabase-js 와 같은 이름을 써서 나중에 바꿔도 호환되게)
  const projectRef = supabaseUrl ? new URL(supabaseUrl).hostname.split('.')[0] : 'local';
  const STORAGE_KEY = `sb-${projectRef}-auth-token`;

  // ----- 2. 요청 보내기 -----
  // 실패하면 { message(영어 원문), status, code } 를 담은 오류를 던진다
  class AuthError extends Error {
    constructor(message, { status = 0, code = '' } = {}) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }

  const request = async (path, { method = 'POST', body, token } = {}) => {
    const headers = { apikey: supabaseKey, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    let res;
    try {
      res = await fetch(`${AUTH_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new AuthError('Network error', { code: 'network_error' });
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const code = data.error_code || (typeof data.code === 'string' ? data.code : '') || data.error || '';
      const message = data.msg || data.message || data.error_description || data.error || `HTTP ${res.status}`;
      throw new AuthError(message, { status: res.status, code });
    }
    return data;
  };

  // 인증 메일 속 링크를 누르면 돌아올 주소 (?redirect_to=...)
  const redirectQuery = (url) => (url ? `?redirect_to=${encodeURIComponent(url)}` : '');

  // ----- 3. 로그인 상태(세션) 저장 · 불러오기 -----
  const nowSec = () => Math.floor(Date.now() / 1000);

  const toSession = (data) => ({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: data.token_type || 'bearer',
    expires_in: Number(data.expires_in),
    expires_at: Number(data.expires_at) || nowSec() + Number(data.expires_in || 3600),
    user: data.user || null,
  });

  const saveSession = (session) => localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  const clearSession = () => localStorage.removeItem(STORAGE_KEY);
  const readSession = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
  };

  // 저장된 로그인 상태를 돌려준다. 시간이 다 됐으면 새로 발급받고, 실패하면 null
  const getSession = async () => {
    const saved = readSession();
    if (!saved || !saved.access_token) return null;
    if (saved.expires_at - 60 > nowSec()) return saved;
    if (!saved.refresh_token) { clearSession(); return null; }
    try {
      const data = await request('/token?grant_type=refresh_token', { body: { refresh_token: saved.refresh_token } });
      const session = toSession(data);
      saveSession(session);
      return session;
    } catch {
      clearSession();
      return null;
    }
  };

  // ----- 4. 회원가입 · 로그인 · 비밀번호 -----

  // 회원가입. 이메일 인증을 켜 두었으면 session 이 null 로 온다 (메일 인증 후 로그인 가능)
  const signUp = async ({ email, password, data = {}, redirectTo }) => {
    const res = await request(`/signup${redirectQuery(redirectTo)}`, { body: { email, password, data } });
    if (res.access_token) {
      const session = toSession(res);
      saveSession(session);
      return { user: session.user, session };
    }
    return { user: res.user || res, session: null };
  };

  // 이메일 + 비밀번호로 로그인
  const signIn = async ({ email, password }) => {
    const session = toSession(await request('/token?grant_type=password', { body: { email, password } }));
    saveSession(session);
    return session;
  };

  // 로그인한 회원의 최신 정보를 Supabase 에서 다시 받아 온다 (로그인 안 했거나 만료됐으면 null)
  const getUser = async () => {
    const session = await getSession();
    if (!session) return null;
    try {
      const user = await request('/user', { method: 'GET', token: session.access_token });
      saveSession({ ...session, user });
      return user;
    } catch (err) {
      if (err.status === 401 || err.status === 403) { clearSession(); return null; }
      throw err;
    }
  };

  // 비밀번호 재설정 메일 보내기
  const resetPasswordForEmail = (email, redirectTo) =>
    request(`/recover${redirectQuery(redirectTo)}`, { body: { email } });

  // 새 비밀번호로 바꾸기 (재설정 메일 링크로 받은 토큰 필요)
  const updatePassword = (password, accessToken) =>
    request('/user', { method: 'PUT', body: { password }, token: accessToken });

  // 소셜 로그인 (카카오, 구글 등): Supabase 가 해당 회사 로그인 화면으로 보내 주고,
  // 로그인이 끝나면 redirectTo 주소로 #access_token=... 을 붙여 돌려보낸다 → sessionFromUrl() 이 받는다
  const signInWithOAuth = (provider, redirectTo) => {
    const params = new URLSearchParams({ provider });
    if (redirectTo) params.set('redirect_to', redirectTo);
    window.location.assign(`${AUTH_URL}/authorize?${params}`);
  };

  // Supabase 에서 켜 둔 로그인 방법 확인 (예: settings.external.kakao === true)
  const getSettings = () => request('/settings', { method: 'GET' });

  // 로그아웃
  const signOut = async () => {
    const saved = readSession();
    clearSession();
    if (saved && saved.access_token) {
      await request('/logout', { token: saved.access_token }).catch(() => {});
    }
  };

  // 메일 속 링크나 소셜 로그인에서 돌아왔을 때 주소 뒤 #access_token=...&type=signup 을 읽는다
  // (소셜 로그인 오류는 ?error=... 처럼 주소의 ? 뒤에 올 때도 있다)
  // 돌려주는 값: null(해당 없음) | { error } | { session, type: 'signup' | 'recovery' | ''(소셜 로그인) }
  const sessionFromUrl = async () => {
    const fromHash = new URLSearchParams(window.location.hash.slice(1));
    const fromQuery = new URLSearchParams(window.location.search);
    const hasInfo = (p) => p.has('access_token') || p.has('error') || p.has('error_code');
    // 아래에서 fromQuery 의 항목을 지우므로, 읽을 값은 복사해 둔다
    const hash = hasInfo(fromHash) ? fromHash : hasInfo(fromQuery) ? new URLSearchParams(fromQuery) : null;
    if (!hash) return null;

    // 토큰·오류 정보가 주소창에 남지 않도록 바로 지운다
    ['access_token', 'refresh_token', 'expires_in', 'expires_at', 'token_type', 'type',
      'provider_token', 'provider_refresh_token', 'error', 'error_code', 'error_description']
      .forEach((key) => fromQuery.delete(key));
    const query = fromQuery.toString();
    history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));

    if (hash.has('error') || hash.has('error_code')) {
      return { error: new AuthError(hash.get('error_description') || hash.get('error') || '', { code: hash.get('error_code') || hash.get('error') || '' }) };
    }

    const session = toSession(Object.fromEntries(hash));
    try {
      session.user = await request('/user', { method: 'GET', token: session.access_token });
    } catch (error) {
      return { error };
    }
    return { session, type: hash.get('type') || '' };
  };

  window.MellowAuth = {
    signUp,
    signIn,
    signOut,
    getSession,
    getUser,
    saveSession,
    resetPasswordForEmail,
    updatePassword,
    sessionFromUrl,
    signInWithOAuth,
    getSettings,
  };
})();
