/* =========================================================
   MELLOW BEAN · Supabase 연결 정보
   Supabase 대시보드 > 상단 [Connect] 버튼 (또는 Project Settings > API Keys) 에서 복사한다
   ========================================================= */

window.MELLOW_CONFIG = {
  // 프로젝트 주소
  supabaseUrl: 'https://izirqnmsihzltaxfgpbx.supabase.co',

  // 공개용 키: 'sb_publishable_' 로 시작하는 키 (또는 옛 방식의 anon public 키)
  // 사이트에 그대로 보여도 괜찮은 키다. 단, sql/02 의 보안(RLS) 설정을 먼저 실행해야 한다
  // ⚠️ 'sb_secret_' 이나 service_role 키는 절대 여기에 넣지 않는다
  supabaseKey: 'sb_publishable_T1ny2wTlLjk6vATl_kXmeQ_J4Msn-TP',

  // 한 페이지에 보여 줄 메뉴 개수
  menusPerPage: 12,
};
