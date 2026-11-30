-- =========================================================
-- 02. 메뉴 데이터 넣기 + 보안(RLS) 켜기
-- Supabase > SQL Editor > New query 에 전체를 붙여넣고 Run
-- 01번을 먼저 실행해야 한다. 여러 번 실행해도 안전하다
-- (같은 이름의 메뉴가 있으면 새로 넣지 않고 내용만 고친다)
-- =========================================================

-- 1) 메뉴 6개 넣기 (index.html 의 '오늘의 메뉴판' 과 같은 내용)
insert into public.menus
  (name, name_en, description, price, image_url, image_alt,
   is_signature, signature_description, sort_order)
values
  ('핸드드립 커피', 'Hand Drip',
   '주전자 하나로 천천히, 그날의 원두를 내립니다', 6500,
   'images/hand-drip-coffee.jpg', '핸드드립 커피',
   false, '', 1),

  ('카페 라떼', 'Café Latte',
   '1987년부터 지켜온 우유와 에스프레소의 비율', 5000,
   'images/cafe-latte.jpg', '카페 라떼',
   true, '1987년부터 지켜온 우유와 에스프레소의 비율. 첫 손님에게 내어드린 그 맛 그대로, 부드러운 거품 위에 라떼 아트를 그려 드립니다.', 2),

  ('라떼 & 쿠키 세트', 'Latte & Cookie',
   '갓 구운 초코칩 쿠키를 곁들인 오후의 한 잔', 7500,
   'images/latte-cookie-set.jpg', '라떼와 초코칩 쿠키 세트',
   false, '', 3),

  ('딸기 라떼', 'Strawberry Latte',
   '생딸기를 직접 갈아 넣은 계절 한정 메뉴', 6000,
   'images/strawberry-latte.jpg', '생딸기를 올린 딸기 라떼',
   false, '', 4),

  ('시트러스 에이드', 'Citrus Ade',
   '상큼한 과일청에 탄산을 더한 시원한 한 잔', 5500,
   'images/citrus-ade.jpg', '줄무늬 빨대를 꽂은 시트러스 에이드',
   false, '', 5),

  ('클래식 티라미수', 'Classic Tiramisu',
   '에스프레소를 듬뿍 적신 옛날식 티라미수', 6500,
   'images/tiramisu.jpg', '클래식 티라미수',
   true, '에스프레소를 듬뿍 적신 옛날식 티라미수. 매일 아침 가게에서 직접 만들어 하루 스무 개만 준비합니다.', 6)
on conflict (name) do update set
  name_en               = excluded.name_en,
  description           = excluded.description,
  price                 = excluded.price,
  image_url             = excluded.image_url,
  image_alt             = excluded.image_alt,
  is_signature          = excluded.is_signature,
  signature_description = excluded.signature_description,
  sort_order            = excluded.sort_order;

-- 2) 보안 켜기: 사이트 방문자는 '보이는 메뉴'를 읽기만 할 수 있다
--    (추가·수정·삭제는 대시보드에서만 가능)
alter table public.menus enable row level security;

-- 사이트(공개용 키)가 메뉴 표를 '읽을' 수 있게 허락한다
-- (요즘 Supabase 는 SQL 로 만든 표에 이 권한을 자동으로 주지 않는다. 쓰기 권한은 주지 않는다)
grant select on public.menus to anon, authenticated;

drop policy if exists "누구나 보이는 메뉴 읽기" on public.menus;
create policy "누구나 보이는 메뉴 읽기"
  on public.menus
  for select
  to anon, authenticated
  using (is_visible = true);

-- 3) 결과 확인: 맨 마지막 select 결과가 Results 창에 표로 나온다
select id, name, name_en, price, is_signature, sort_order, image_url
from public.menus
order by sort_order;
