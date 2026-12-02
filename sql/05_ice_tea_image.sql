-- =========================================================
-- 05. '아이스티' 메뉴에 사진 넣기
-- Supabase > SQL Editor > New query 에 전체를 붙여넣고 Run
-- 사진: images/ice-tea.jpg (원본은 images/originals/cafe-ice tea.webp 에 보관)
-- 여러 번 실행해도 괜찮다
-- =========================================================

update public.menus
set
  name      = trim(name),            -- 이름 끝에 들어간 띄어쓰기 정리 ('아이스티 ' → '아이스티')
  name_en   = 'Iced Tea',            -- 영어 이름 'ICE' → 'Iced Tea' (다른 메뉴와 같은 표기)
  image_url = 'images/ice-tea.jpg',
  image_alt = '레몬 슬라이스와 민트를 올린 아이스티'
where trim(name) = '아이스티';

-- 확인: 아이스티 줄의 image_url 이 images/ice-tea.jpg 로 보이면 성공
select id, name, name_en, image_url, image_alt
from public.menus
order by sort_order, id;
