-- =========================================================
-- 01. 메뉴 표(테이블) 만들기
-- Supabase > SQL Editor > New query 에 전체를 붙여넣고 Run
-- 여러 번 실행해도 오류 없이 안전하다
-- =========================================================

-- 메뉴 표: 사이트의 메뉴 카드 한 장 = 표의 한 줄
create table if not exists public.menus (
  id                     bigint generated always as identity primary key, -- 자동 번호
  name                   text    not null unique,      -- 메뉴 이름 (예: 카페 라떼)
  name_en                text    not null default '',  -- 영문명 (예: Café Latte)
  description            text    not null default '',  -- 메뉴 카드의 한 줄 설명
  price                  integer not null check (price >= 0), -- 가격(원), 숫자만 (예: 5000)
  image_url              text    not null default '',  -- 사진 경로 (예: images/cafe-latte.jpg)
  image_alt              text    not null default '',  -- 사진 설명 (화면 낭독기·사진이 안 뜰 때 표시)
  is_signature           boolean not null default false, -- true면 '대표 메뉴' 섹션에도 크게 표시
  signature_description  text    not null default '',  -- 대표 메뉴 섹션에 쓰는 긴 소개글
  sort_order             integer not null default 0,   -- 화면에 보이는 순서 (작은 숫자가 먼저)
  is_visible             boolean not null default true,  -- false면 사이트에서 숨김 (삭제하지 않고 잠시 내릴 때)
  created_at             timestamptz not null default now(), -- 만든 시각 (자동)
  updated_at             timestamptz not null default now()  -- 마지막으로 고친 시각 (자동)
);

comment on table public.menus is 'MELLOW BEAN 카페 메뉴 (사이트의 메뉴 카드 한 장 = 한 줄)';

-- 메뉴를 고치면 updated_at 을 자동으로 지금 시각으로 바꿔 주는 장치
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists menus_set_updated_at on public.menus;
create trigger menus_set_updated_at
  before update on public.menus
  for each row execute function public.set_updated_at();

-- 화면 순서대로 빨리 꺼내 오기 위한 색인
create index if not exists menus_sort_order_idx on public.menus (sort_order);
