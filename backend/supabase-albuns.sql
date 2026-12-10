-- Supabase schema for Álbum de Fotos
-- Execute no SQL Editor do Supabase (opcional — o backend faz fallback para arquivo local se a tabela ainda não existir).

create table if not exists public.albuns_data (
  id text primary key default 'singleton',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.albuns_data enable row level security;

create policy "public read albuns_data" on public.albuns_data
  for select using (true);

create policy "service write albuns_data" on public.albuns_data
  for all using (auth.role() = 'service_role' or auth.role() = 'anon');
