-- 27 dic 2026: registro dei post Google e visite portate da ogni tema.
-- Lo scrive la funzione post-google (chiave di servizio). Dal sito non si legge niente:
-- RLS accesa senza regole, e fuori esce solo post_google_salute() con date e conteggi.
-- Per toglierla: drop function public.post_google_salute(); drop table public.post_google;
create table if not exists public.post_google (
  id bigint generated always as identity primary key,
  creato timestamptz not null default now(),
  chiave text not null,
  testo text not null,
  foto text,
  link text,
  stato text not null
);
alter table public.post_google enable row level security;
revoke all on public.post_google from public, anon, authenticated;
grant select, insert on public.post_google to service_role;

create or replace function public.post_google_salute()
returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'lavoro_attivo', exists (select 1 from cron.job where jobname = 'post-google-tolomea' and active),
    'ultimo', (select max(creato) from public.post_google where stato not in ('ERRORE', 'REJECTED')),
    'errore_dopo_ultimo', exists (select 1 from public.post_google e where e.stato in ('ERRORE', 'REJECTED')
        and e.creato > coalesce((select max(creato) from public.post_google where stato not in ('ERRORE', 'REJECTED')), '-infinity')),
    'usciti', (select count(*) from public.post_google where stato not in ('ERRORE', 'REJECTED')),
    'visite', coalesce((select json_object_agg(k, n) from (
        select substring(path from 'utm_campaign=post-([a-z0-9]+)') as k, count(*) as n
        from public.visite
        where source = 'google-gbp' and path like '%utm_campaign=post-%' and created_at > now() - interval '180 days'
        group by 1) t where k is not null), '{}'::json)
  );
$$;
revoke all on function public.post_google_salute() from public;
grant execute on function public.post_google_salute() to anon, authenticated, service_role;
