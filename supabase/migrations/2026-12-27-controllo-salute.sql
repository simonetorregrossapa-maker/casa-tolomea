-- 27 dic 2026: controllo_salute() per il controllore giornaliero di Casa Tolomea.
-- Sola lettura. Restituisce SOLO conteggi: mai nomi, contatti, date o importi,
-- perche' la chiama il giro nel cloud con la chiave pubblica del sito.
-- Per toglierla: drop function public.controllo_salute();
create or replace function public.controllo_salute()
returns json
language sql stable security definer set search_path = '' as $$
  with vive as (
    select * from public.richieste where not coalesce(rifiutata, false) and checkin >= current_date
  ), attesa as (
    select * from vive where not confermata
  )
  select json_build_object(
    'in_attesa', (select count(*) from attesa),
    'in_attesa_oltre_20h', (select count(*) from attesa where creato < now() - interval '20 hours'),
    'attesa_piu_vecchia_giorni', (select coalesce(extract(day from now() - min(creato)), 0)::int from attesa),
    'confermate_non_pagate_oltre_7g', (select count(*) from vive where confermata and not pagata and creato < now() - interval '7 days'),
    'conflitti', (select count(*) from vive a join vive b on a.id < b.id and a.checkin < b.checkout and b.checkin < a.checkout),
    'lavori_attivi', (select count(*) from cron.job where active and jobname like '%tolomea'),
    'lavori_spenti', (select count(*) from cron.job where not active and jobname like '%tolomea'),
    'lavori_falliti_24h', (select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours'),
    'chiamate_fallite', (select count(*) from net._http_response where timed_out or error_msg is not null or status_code >= 400),
    -- la risposta automatica parte tra 3 e 72 ore: oltre un giorno e' in ritardo
    'recuperi_in_ritardo', (select count(*) from public.contatti_parziali c
        where not c.followup_inviato and c.email is not null
          and c.creato between now() - interval '7 days' and now() - interval '24 hours'
          and not exists (select 1 from public.richieste r where lower(r.email) = lower(c.email))
          and not exists (select 1 from public.liste_attesa l where lower(l.email) = lower(c.email))),
    'trigger_attivi', (select count(*) from pg_catalog.pg_trigger
        where tgrelid = 'public.richieste'::regclass and not tgisinternal and tgenabled <> 'D')
  );
$$;

revoke all on function public.controllo_salute() from public;
grant execute on function public.controllo_salute() to anon, authenticated;
