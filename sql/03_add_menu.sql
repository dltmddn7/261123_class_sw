-- =========================================================
-- 03. 메뉴 추가 · 수정 · 숨기기 · 삭제 (필요한 부분만 골라 실행)
-- Supabase > SQL Editor 에 붙여넣고, 값만 바꿔서 Run
-- 실행 후 사이트를 새로고침하면 바로 반영된다
--
-- 사이트 규칙
--  · 메뉴판은 한 줄에 4칸, 한 페이지에 12개. 13번째부터는 2페이지에 나온다
--  · 순서는 sort_order 가 작은 것부터 (같으면 먼저 넣은 것부터)
--  · 메뉴 카드를 누르면 팝업이 열린다. 팝업 설명은
--    signature_description(긴 소개글)이 있으면 그것을, 없으면 description 을 보여 준다
--  · 사진은 images/ 폴더에 파일을 넣고 'images/파일이름.jpg' 로 적는다
--    (인터넷 주소 https://... 도 된다. 비워 두면 'No Image' 칸으로 나온다)
-- =========================================================


-- [1] 메뉴 하나 추가하기 ------------------------------------
--     name(메뉴 이름)과 price(가격)는 꼭 적어야 한다. 나머지는 빼도 된다
insert into public.menus
  (name, name_en, description, price, image_url, image_alt, sort_order)
values
  ('바닐라 라떼', 'Vanilla Latte',
   '직접 끓인 바닐라 시럽을 넣은 달콤한 라떼', 5500,
   'images/vanilla-latte.jpg', '바닐라 라떼', 7);


-- [2] 여러 개를 한 번에 추가하기 ------------------------------
-- insert into public.menus (name, name_en, description, price, image_url, image_alt, sort_order)
-- values
--   ('아메리카노', 'Americano', '매일 아침 볶은 원두로 내린 기본 커피', 4500, 'images/americano.jpg', '아메리카노', 8),
--   ('밀크티',    'Milk Tea',  '진하게 우린 홍차에 우유를 더한 한 잔',  5500, 'images/milk-tea.jpg',  '밀크티',   9);


-- [3] 가격이나 설명 고치기 -----------------------------------
-- update public.menus set price = 5800 where name = '바닐라 라떼';


-- [4] 대표 메뉴로 지정하기 (대표 메뉴 섹션 + 팝업에 긴 소개글) ----
-- update public.menus
-- set is_signature = true,
--     signature_description = '여기에 긴 소개글을 적는다.'
-- where name = '바닐라 라떼';


-- [5] 사이트에서 잠시 숨기기 / 다시 보이기 ---------------------
-- update public.menus set is_visible = false where name = '딸기 라떼';
-- update public.menus set is_visible = true  where name = '딸기 라떼';


-- [6] 완전히 삭제하기 (되돌릴 수 없으니 [5] 숨기기를 먼저 고려) ----
-- delete from public.menus where name = '바닐라 라떼';


-- 확인: 사이트에 나오는 순서대로 보기 -------------------------
select id, name, price, sort_order, is_signature, is_visible
from public.menus
order by sort_order, id;
