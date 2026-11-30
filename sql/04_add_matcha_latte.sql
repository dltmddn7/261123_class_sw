-- =========================================================
-- 04. 가상 메뉴 '말차 라떼' 추가 (연습용)
-- Supabase > SQL Editor > New query 에 전체를 붙여넣고 Run
-- 여러 번 실행해도 메뉴가 두 개로 늘어나지 않는다 (같은 이름이면 내용만 고친다)
-- 사진: images/matcha-latte.svg (임시로 그린 그림, 나중에 실제 사진으로 바꾸면 된다)
-- =========================================================

insert into public.menus
  (name, name_en, description, price, image_url, image_alt,
   is_signature, signature_description, sort_order)
values
  ('말차 라떼', 'Matcha Latte',
   '곱게 간 말차에 따뜻한 우유를 더한 쌉싸름한 한 잔', 6000,
   'images/matcha-latte.svg', '하트 라떼 아트를 올린 말차 라떼 그림',
   false,
   -- 팝업에 나오는 긴 소개글 (대표 메뉴가 아니어도 팝업에서는 이 글을 보여 준다)
   '제주산 첫물 찻잎을 돌절구에 곱게 갈아 매일 아침 저어 냅니다. 쌉싸름한 말차와 부드러운 우유가 천천히 어우러지는, 조용한 오후를 위한 한 잔입니다.',
   7)
on conflict (name) do update set
  name_en               = excluded.name_en,
  description           = excluded.description,
  price                 = excluded.price,
  image_url             = excluded.image_url,
  image_alt             = excluded.image_alt,
  is_signature          = excluded.is_signature,
  signature_description = excluded.signature_description,
  sort_order            = excluded.sort_order;

-- 확인: 사이트에 나오는 순서대로 보기 (맨 아래에 말차 라떼가 있으면 성공)
select id, name, price, sort_order, image_url
from public.menus
order by sort_order, id;

-- 연습이 끝나고 지우고 싶으면 아래 줄의 -- 를 지우고 실행
-- delete from public.menus where name = '말차 라떼';
