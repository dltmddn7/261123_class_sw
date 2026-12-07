-- =========================================================
-- 06. 주문 기능: 주문 표 + 주문 상세 표 + 주문하기 함수
-- Supabase > SQL Editor > New query 에 전체를 붙여넣고 Run
-- 01 ~ 05 번을 먼저 실행해야 한다. 여러 번 실행해도 안전하다
--
-- 흐름: 장바구니(브라우저) → [결제하기] → place_order 함수 → orders + order_items 에 저장
--   · 지금은 '가상 결제' 라서 돈이 오가지 않고, 주문은 바로 '결제 완료(paid)' 로 저장된다
--   · 가격은 브라우저가 보낸 값을 믿지 않고, 함수가 menus 표에서 다시 계산한다
--   · 로그인한 회원만 주문할 수 있고, 자기 주문만 볼 수 있다
-- =========================================================

-- 1) 주문 표: 결제 한 번 = 한 줄
create table if not exists public.orders (
  id              bigint generated always as identity primary key, -- 자동 번호
  order_no        text unique,                         -- 화면에 보이는 주문번호 (예: MB-20261207-00001)
  user_id         uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,   -- 주문한 회원
  status          text not null default 'paid'
                  check (status in ('pending', 'paid', 'cancelled')), -- 대기 / 결제 완료 / 취소
  total_price     integer not null check (total_price >= 0),       -- 결제 금액(원)
  item_count      integer not null check (item_count > 0),         -- 총 수량 (잔 수)
  request         text not null default ''
                  check (char_length(request) <= 200),             -- 요청사항 (예: 얼음 적게)
  payment_method  text not null default 'test',                    -- 결제 방법 ('test' = 가상 결제)
  paid_at         timestamptz,                                     -- 결제한 시각
  created_at      timestamptz not null default now()               -- 주문한 시각
);

comment on table public.orders is 'MELLOW BEAN 주문 (결제 한 번 = 한 줄). place_order 함수로만 만든다';

-- 2) 주문 상세 표: 주문 안의 메뉴 한 가지 = 한 줄
--    메뉴 이름·가격을 주문할 때 그대로 적어 둔다 (나중에 메뉴 가격이 바뀌어도 주문 기록은 그대로)
create table if not exists public.order_items (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references public.orders (id) on delete cascade,
  menu_id     bigint references public.menus (id) on delete set null, -- 메뉴가 지워져도 기록은 남긴다
  menu_name   text    not null,                                     -- 주문할 때의 메뉴 이름
  unit_price  integer not null check (unit_price >= 0),             -- 주문할 때의 한 잔 가격
  quantity    integer not null check (quantity between 1 and 99),   -- 수량
  line_total  integer not null check (line_total >= 0)              -- unit_price × quantity
);

comment on table public.order_items is 'MELLOW BEAN 주문 상세 (주문 안의 메뉴 한 가지 = 한 줄)';

create index if not exists orders_user_id_idx      on public.orders (user_id, created_at desc);
create index if not exists order_items_order_id_idx on public.order_items (order_id);

-- 3) 보안(RLS): 로그인한 회원은 '자기 주문'만 볼 수 있다
--    표에 직접 넣기·고치기·지우기는 아무도 못 한다 (주문은 아래 place_order 함수로만 만든다)
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

revoke all on public.orders, public.order_items from anon, authenticated;
grant select on public.orders, public.order_items to authenticated;

drop policy if exists "회원은 자기 주문만 본다" on public.orders;
create policy "회원은 자기 주문만 본다"
  on public.orders for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "회원은 자기 주문의 상세만 본다" on public.order_items;
create policy "회원은 자기 주문의 상세만 본다"
  on public.order_items for select
  to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = (select auth.uid())
  ));

-- 4) 주문하기 함수 (사이트의 [결제하기] 버튼이 부른다)
--    p_items          : [{"menu_id": 2, "quantity": 1}, ...]
--    p_request        : 요청사항 (없으면 '')
--    p_expected_total : 장바구니 화면에 보였던 금액. 실제 금액과 다르면 주문하지 않는다
--                       (그 사이 메뉴 가격이 바뀌었을 때 모르고 결제하는 일을 막는다)
--    돌려주는 값      : {"order_id": 1, "order_no": "MB-20261207-00001", "total_price": 11000}
--    오류 문구는 한국어로 그대로 화면에 보여 준다
create or replace function public.place_order(
  p_items          jsonb,
  p_request        text    default '',
  p_expected_total integer default null
)
returns jsonb
language plpgsql
security definer          -- RLS 를 넘어 표에 쓸 수 있도록 (대신 아래에서 직접 검사한다)
set search_path = ''
as $$
declare
  v_user     uuid := auth.uid();
  v_request  text := btrim(coalesce(p_request, ''));
  v_lines    integer;   -- 메뉴 가짓수
  v_found    integer;   -- 그중 주문할 수 있는 메뉴 수
  v_bad_qty  boolean;   -- 수량이 1~99 를 벗어난 줄이 있는지
  v_total    integer;
  v_count    integer;
  v_order_id bigint;
  v_order_no text;
begin
  -- 로그인 확인
  if v_user is null then
    raise exception '로그인이 필요합니다.';
  end if;

  -- 장바구니 모양 확인
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception '장바구니가 비어 있습니다.';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception '한 번에 주문할 수 있는 메뉴 수를 넘었습니다.';
  end if;
  if char_length(v_request) > 200 then
    raise exception '요청사항은 200자까지 쓸 수 있습니다.';
  end if;

  -- 같은 메뉴가 여러 줄이면 합친 뒤, menus 표의 가격으로 금액을 계산한다
  with req as (
    select x.menu_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(menu_id bigint, quantity integer)
    group by x.menu_id
  )
  select count(*),
         count(m.id),
         coalesce(bool_or(r.quantity is null or r.quantity not between 1 and 99), false),
         coalesce(sum(m.price * r.quantity), 0),
         coalesce(sum(r.quantity), 0)
    into v_lines, v_found, v_bad_qty, v_total, v_count
  from req r
  left join public.menus m on m.id = r.menu_id and m.is_visible;

  if v_bad_qty then
    raise exception '수량은 1개에서 99개까지 고를 수 있습니다.';
  end if;
  if v_found < v_lines then
    raise exception '지금은 주문할 수 없는 메뉴가 장바구니에 있습니다. 장바구니를 다시 확인해 주세요.';
  end if;
  if p_expected_total is not null and p_expected_total <> v_total then
    raise exception '메뉴 가격이 바뀌었습니다. 장바구니에서 금액을 다시 확인해 주세요.';
  end if;

  -- ★ 가상 결제: 실제 결제 회사(PG)를 붙이면 이 자리에서 결제 승인을 확인한다
  insert into public.orders (user_id, status, total_price, item_count, request, payment_method, paid_at)
  values (v_user, 'paid', v_total, v_count, v_request, 'test', now())
  returning id into v_order_id;

  -- 주문번호: MB-날짜(한국 시간)-번호5자리
  v_order_no := 'MB-' || to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDD') || '-' || lpad(v_order_id::text, 5, '0');
  update public.orders set order_no = v_order_no where id = v_order_id;

  -- 주문 상세 저장 (메뉴 순서대로)
  insert into public.order_items (order_id, menu_id, menu_name, unit_price, quantity, line_total)
  select v_order_id, m.id, m.name, m.price, r.quantity, m.price * r.quantity
  from (
    select x.menu_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(menu_id bigint, quantity integer)
    group by x.menu_id
  ) r
  join public.menus m on m.id = r.menu_id
  order by m.sort_order, m.id;

  return jsonb_build_object('order_id', v_order_id, 'order_no', v_order_no, 'total_price', v_total);
end;
$$;

comment on function public.place_order(jsonb, text, integer) is '장바구니를 주문으로 저장한다 (가상 결제 → 바로 결제 완료)';

-- 로그인한 회원만 부를 수 있게
revoke all on function public.place_order(jsonb, text, integer) from public, anon;
grant execute on function public.place_order(jsonb, text, integer) to authenticated;

-- 사이트가 새 표·함수를 바로 알아보도록 새로고침
notify pgrst, 'reload schema';

-- 확인: 아래에 orders, order_items 두 줄이 보이면 성공
select table_name
from information_schema.tables
where table_schema = 'public' and table_name in ('orders', 'order_items')
order by table_name;
