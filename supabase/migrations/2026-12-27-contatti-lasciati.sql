-- 27 dic 2026: contatti_lasciati(da) per il controllore giornaliero.
-- Quante persone hanno lasciato l'email (popup o modulo) senza mandare la
-- richiesta, dall'ultimo giro in poi. Sola lettura, SOLO il numero: mai email,
-- nomi o date, perche' la chiama il giro nel cloud con la chiave pubblica.
-- L'ultima ora resta fuori e passa al giro dopo: chi sta ancora compilando il
-- modulo non va contato come perso.
-- Per toglierla: drop function public.contatti_lasciati(timestamptz);
create or replace function public.contatti_lasciati(da timestamptz)
returns integer
language sql stable security definer set search_path = '' as $$
  select count(distinct lower(c.email))::int
  from public.contatti_parziali c
  where c.email is not null
    and c.creato >= da - interval '1 hour'
    and c.creato < now() - interval '1 hour'
    and not exists (
      select 1 from public.richieste r
      where lower(r.email) = lower(c.email) and r.creato >= c.creato - interval '1 day'
    );
$$;

revoke all on function public.contatti_lasciati(timestamptz) from public;
grant execute on function public.contatti_lasciati(timestamptz) to anon, authenticated;
