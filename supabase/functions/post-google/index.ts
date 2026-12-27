// POST GOOGLE: ogni lunedì pubblica un post sulla scheda Google di Casa Tolomea.
// Legge il calendario vero, il listino e le visite portate dai post vecchi, sceglie cosa dire
// (le regole stanno in testo.ts), pubblica e segna l'esito nella tabella post_google.
// Nessun modello di IA: non consuma crediti. Controlla anche le recensioni senza risposta
// e avvisa per email chi gestisce la scheda; NON risponde da solo.
//
// Segreti: GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN, POST_GOOGLE_SECRET, AVVISI_EMAIL.
// Deploy con verifica JWT spenta: la protezione è l'header x-cron-secret.
// ?prova=1 mostra il post che uscirebbe, senza pubblicarlo e senza mandare email.
import { type Fascia, nottiOccupate, scegli } from "./testo.ts";

const env = (k: string) => Deno.env.get(k) ?? "";
const SB = env("SUPABASE_URL").replace(/\/$/, "");
const SITO = "https://www.casatolomea.it";
const V4 = "https://mybusiness.googleapis.com/v4";
const INIZIO = "2027-01-04"; // Simone, 27/12/2026: niente post prima di questa data

async function json(url: string, init?: RequestInit) {
  const r = await fetch(url, init);
  const t = await r.text();
  if (!r.ok) throw new Error(`${new URL(url).hostname} ha risposto ${r.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
}

async function calendario() {
  const k = env("SUPABASE_ANON_KEY");
  const d = await json(`${SB}/functions/v1/hyper-responder`, { headers: { apikey: k, Authorization: `Bearer ${k}` } });
  if (!Array.isArray(d.busy) || d.stale?.length) throw new Error("calendario non aggiornato: non pubblico");
  return nottiOccupate(d.busy);
}

async function listino(): Promise<Fascia[]> {
  const js = await (await fetch(`${SITO}/pagine/listino.js`)).text();
  return JSON.parse(js.match(/CT_FASCE\s*=\s*(\[[\s\S]*?\n\])/)![1]);
}

async function google() {
  const t = await json("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: env("GBP_CLIENT_ID"), client_secret: env("GBP_CLIENT_SECRET"),
      refresh_token: env("GBP_REFRESH_TOKEN"), grant_type: "refresh_token",
    }),
  });
  const headers = { Authorization: `Bearer ${t.access_token}`, "Content-Type": "application/json" };
  const { accounts = [] } = await json("https://mybusinessaccountmanagement.googleapis.com/v1/accounts", { headers });
  for (const a of accounts) {
    const { locations = [] } = await json(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${a.name}/locations?readMask=name,title&pageSize=100`, { headers });
    const l = locations.find((l: { title?: string }) => /casa tolomea/i.test(l.title ?? ""));
    if (l) return { headers, scheda: `${V4}/${a.name}/${l.name}` };
  }
  throw new Error("scheda Casa Tolomea non trovata in questo account");
}

// Tabella post_google e visite per tema: vedi migrations/2026-12-27-post-google.sql
async function db(percorso: string, corpo?: unknown) {
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  return await json(`${SB}/rest/v1/${percorso}`, {
    method: corpo ? "POST" : "GET", body: corpo ? JSON.stringify(corpo) : undefined,
    headers: { apikey: k, Authorization: `Bearer ${k}`, "Content-Type": "application/json", Prefer: "return=minimal" },
  });
}

// L'indirizzo con cui il sito riconosce da quale post arriva la visita.
function indirizzo(pagina: string, chiave: string, oggi: string) {
  const u = new URL(pagina, SITO);
  u.search = `?utm_source=gbp&utm_medium=post&utm_campaign=post-${chiave}&utm_content=${oggi}`;
  return u.href;
}

async function avvisa(oggetto: string, testo: string) {
  if (!env("RESEND_API_KEY") || !env("AVVISI_EMAIL")) return;
  const [m] = await db("settings?select=valore&chiave=eq.email_mittente");
  await json("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `Casa Tolomea <${m.valore}>`, to: env("AVVISI_EMAIL"), subject: oggetto, text: testo }),
  });
}

Deno.serve(async (req) => {
  const segreto = env("POST_GOOGLE_SECRET");
  if (!segreto || req.headers.get("x-cron-secret") !== segreto) return new Response("no", { status: 401 });
  const prova = new URL(req.url).searchParams.has("prova");
  try {
    const oggi = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
    const { headers, scheda } = await google();
    const { localPosts = [] } = await json(`${scheda}/localPosts?pageSize=50`, { headers });
    localPosts.sort((a: { createTime: string }, b: { createTime: string }) => a.createTime < b.createTime ? 1 : -1);
    const { reviews = [] } = await json(`${scheda}/reviews?pageSize=50`, { headers });
    const senza = reviews.filter((r: { reviewReply?: unknown }) => !r.reviewReply);

    const ultimo = localPosts[0] ? (Date.now() - Date.parse(localPosts[0].createTime)) / 864e5 : 999;
    const post = scegli(oggi, await calendario(), await listino(), localPosts.map((p: { summary?: string }) => p.summary ?? ""),
      (await db("rpc/post_google_salute")).visite ?? {});
    let esito = "";
    if (!post) esito = "casa piena nei prossimi due mesi: niente post";
    else if (!prova && oggi < INIZIO) esito = `acceso, il primo post esce il ${INIZIO}`;
    else if (ultimo < 6) esito = "c'è già un post di questa settimana";
    else if (prova) esito = "prova: non pubblicato";
    else {
      const link = indirizzo(post.pagina, post.chiave, oggi);
      let fatto = await json(`${scheda}/localPosts`, {
        method: "POST", headers,
        body: JSON.stringify({
          languageCode: post.lingua ?? "it", topicType: "STANDARD", summary: post.testo,
          callToAction: { actionType: post.pagina.includes("#prenota") ? "BOOK" : "LEARN_MORE", url: link },
          media: [{ mediaFormat: "PHOTO", sourceUrl: `${SITO}/assets/galleria/${post.foto}.jpg` }],
        }),
      });
      // Google controlla il post dopo averlo ricevuto: si aspetta un minuto e si rilegge.
      if (fatto.name && fatto.state !== "LIVE") {
        await new Promise((r) => setTimeout(r, 60_000));
        fatto = await json(`https://mybusiness.googleapis.com/v4/${fatto.name}`, { headers }).catch(() => fatto);
      }
      await db("post_google", { chiave: post.chiave, testo: post.testo, foto: post.foto, link, stato: fatto.state ?? "sconosciuto" });
      if (fatto.state === "REJECTED") throw new Error("Google ha rifiutato il post");
      esito = `inviato, stato ${fatto.state}`;
    }
    if (senza.length && !prova) {
      await avvisa(`Casa Tolomea: ${senza.length} recensioni Google senza risposta`,
        senza.map((r: { reviewer?: { displayName?: string }; starRating?: string; comment?: string }) =>
          `${r.reviewer?.displayName ?? "Anonimo"} (${r.starRating}): ${r.comment ?? "senza testo"}`).join("\n\n"));
    }
    return Response.json({ esito, post, recensioni_senza_risposta: senza.length });
  } catch (e) {
    if (!prova) await db("post_google", { chiave: "errore", testo: String(e).slice(0, 500), stato: "ERRORE" }).catch(() => {});
    if (!prova) await avvisa("Casa Tolomea: post Google non uscito", String(e)).catch(() => {});
    return Response.json({ errore: String(e) }, { status: 500 });
  }
});
