/* =========================================================
   MELLOW BEAN · 주문 (Supabase 에 주문 저장 · 불러오기)
   - 로그인한 회원의 열쇠(access_token)를 붙여 Supabase REST API 를 직접 부른다
   - 주문 표와 place_order 함수는 sql/06 에서 만든다
   - 불러오는 순서: config.js → supabase-client.js → orders.js
   - 다른 파일에서는 window.MellowOrders 로 꺼내 쓴다
   ========================================================= */

(() => {
  const { supabaseUrl, supabaseKey } = window.MELLOW_CONFIG || {};
  const Auth = window.MellowAuth;

  // 실패하면 { message, status, code } 를 담은 오류를 던진다
  class OrderError extends Error {
    constructor(message, { status = 0, code = '' } = {}) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }

  // ----- 1. 요청 보내기 (로그인 필요) -----
  const request = async (path, { method = 'GET', body } = {}) => {
    const session = await Auth.getSession();
    if (!session) throw new OrderError('Not logged in', { status: 401, code: 'not_logged_in' });

    let res;
    try {
      res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
        method,
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new OrderError('Network error', { code: 'network_error' });
    }

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new OrderError((data && data.message) || `HTTP ${res.status}`, {
        status: res.status,
        code: (data && data.code) || '',
      });
    }
    return data;
  };

  // ----- 2. 주문하기 (가상 결제) -----
  // items: 장바구니 목록 [{ id, quantity, price }, ...]
  // 돌려주는 값: { order_id, order_no, total_price }
  const placeOrder = (items, { request: note = '', expectedTotal = null } = {}) =>
    request('rpc/place_order', {
      method: 'POST',
      body: {
        p_items: items.map((i) => ({ menu_id: i.id, quantity: i.quantity })),
        p_request: note,
        p_expected_total: expectedTotal,
      },
    });

  // ----- 3. 주문 한 건 불러오기 (메뉴 상세 포함). 내 주문이 아니면 null -----
  const getOrder = async (id) => {
    const query = `select=*,order_items(*)&id=eq.${encodeURIComponent(id)}&order_items.order=id.asc`;
    const rows = await request(`orders?${query}`);
    return rows[0] || null;
  };

  // ----- 4. 오류를 한국어 안내 문구로 -----
  const toKorean = (err) => {
    const code = String((err && err.code) || '');
    if (code === 'not_logged_in' || err?.status === 401 || code.startsWith('PGRST30')) return '로그인이 필요합니다. 다시 로그인해 주세요.';
    if (code === 'network_error') return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
    if (code === 'PGRST202' || code === 'PGRST205' || code === '42883' || code === '42P01') {
      return '주문 기능이 아직 준비되지 않았습니다. (Supabase 에서 sql/06 을 실행해 주세요)';
    }
    // place_order 함수가 보낸 한국어 안내 (raise exception)
    if (code === 'P0001' && err.message) return err.message;
    return '주문을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
  };

  window.MellowOrders = { placeOrder, getOrder, toKorean };
})();
