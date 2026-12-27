-- Ogni lunedì alle 9:00 UTC: le 10 in Italia d'inverno, le 11 d'estate.
-- Il segreto sta nel vault (post_google_secret), mai in questo file.
-- Per spegnere: select cron.unschedule('post-google-tolomea');
select cron.schedule('post-google-tolomea', '0 9 * * 1', $$
  select net.http_post(
    url := 'https://wbooxigzhkjljkkroibn.supabase.co/functions/v1/post-google',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'post_google_secret')),
    timeout_milliseconds := 140000)
$$);
