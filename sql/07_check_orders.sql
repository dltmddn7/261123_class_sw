-- =========================================================
-- 07. 들어온 주문 확인하기 (사장님용)
-- Supabase > SQL Editor > New query 에 붙여넣고 Run
-- 사이트에서 [결제하기] 를 누른 뒤 실행하면, 방금 주문이 맨 위에 보인다
-- (SQL Editor 는 관리자 권한이라 모든 회원의 주문이 보인다. 사이트에서는 자기 주문만 보인다)
-- =========================================================

select
  o.order_no                                         as 주문번호,
  u.email                                            as 주문한_회원,
  o.status                                           as 상태,
  o.total_price                                      as 결제금액,
  string_agg(i.menu_name || ' × ' || i.quantity, ', ' order by i.id) as 메뉴,
  o.request                                          as 요청사항,
  to_char(o.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') as 주문시각
from public.orders o
join auth.users u on u.id = o.user_id
left join public.order_items i on i.order_id = o.id
group by o.id, u.email
order by o.created_at desc
limit 20;
