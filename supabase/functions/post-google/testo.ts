// La testa dell'agente dei post Google: decide cosa esce ogni lunedì. Nessuna rete: si prova con testo.test.ts.
//
// Obiettivo: portare sul sito persone che cercano casa a Mondello, e farle arrivare alla pagina giusta.
//  1. festa o ponte in arrivo con la casa libera: si dice subito, con le date vere
//  2. un post ogni quattro con le date libere (da gennaio a giugno le settimane d'estate, poi i fine settimana)
//  3. un post ogni quattro in inglese o tedesco, da gennaio a settembre: metà e più dei visitatori è straniera
//  4. per il resto temi a rotazione, ognuno con la SUA pagina; chi ha portato più visite torna prima
// Regole: solo fatti scritti sul sito. MAI cifre: su alcune settimane il sito costa quanto o più di
// Booking (27/12/2026), e un prezzo nel post manda la gente a confrontare. Niente telefoni: Google li rifiuta.
export type Notti = Set<string>;
export type Fascia = { prezzo: number; min: number; periodi: [string, string][] };
export type Post = { chiave: string; testo: string; foto: string; pagina: string; lingua?: string };

const GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

export const piu = (iso: string, n: number) => {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const dow = (iso: string) => new Date(iso + "T12:00:00Z").getUTCDay();
const mese = (iso: string) => Number(iso.slice(5, 7));
const numero = (iso: string) => iso.endsWith("-01") ? "1°" : String(Number(iso.slice(8)));
const dire = (iso: string) => `${GIORNI[dow(iso)]} ${numero(iso)} ${MESI[mese(iso) - 1]}`;

export function nottiOccupate(busy: { start: string; end: string }[]): Notti {
  const n: Notti = new Set();
  for (const b of busy) for (let g = b.start; g < b.end; g = piu(g, 1)) n.add(g);
  return n;
}

export function pasqua(a: number): string {
  const c = Math.floor(a / 100), n = a % 19, k = Math.floor((c - 17) / 25);
  let i = (c - Math.floor(c / 4) - Math.floor((c - k) / 3) + 19 * n + 15) % 30;
  i -= Math.floor(i / 28) * (1 - Math.floor(i / 28) * Math.floor(29 / (i + 1)) * Math.floor((21 - n) / 11));
  const j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j;
  const m = 3 + Math.floor((l + 40) / 44), g = l + 28 - 31 * Math.floor(m / 4);
  return `${a}-${String(m).padStart(2, "0")}-${String(g).padStart(2, "0")}`;
}

// Per ogni festa il soggiorno da proporre: si attacca al fine settimana quando il ponte lo permette.
function feste(anno: number) {
  const ponte = (g: string): [string, string] => {
    const d = dow(g);
    if (d === 1) return [piu(g, -3), g];          // lunedì: da venerdì a lunedì
    if (d === 2) return [piu(g, -4), g];          // martedì: da venerdì a martedì
    if (d === 4) return [g, piu(g, 3)];           // giovedì: fino a domenica
    if (d === 5) return [g, piu(g, 2)];           // venerdì: fino a domenica
    if (d === 6) return [piu(g, -1), piu(g, 1)];  // sabato: da venerdì a domenica
    if (d === 0) return [piu(g, -2), g];          // domenica: da venerdì a domenica
    return [piu(g, -1), piu(g, 1)];               // mercoledì: due notti
  };
  const p = pasqua(anno);
  return [
    ["Pasqua", [piu(p, -2), piu(p, 1)]],
    ["il 25 aprile", ponte(`${anno}-04-25`)],
    ["il primo maggio", ponte(`${anno}-05-01`)],
    ["il 2 giugno", ponte(`${anno}-06-02`)],
    ["Ognissanti", ponte(`${anno}-11-01`)],
    ["l'Immacolata", ponte(`${anno}-12-08`)],
    ["Capodanno", [`${anno}-12-30`, `${anno + 1}-01-02`]],
  ] as [string, [string, string]][];
}

const minimo = (dal: string, fasce: Fascia[]) =>
  fasce.find((f) => f.periodi.some(([a, b]) => a.length === 10 && a <= dal && dal <= b))?.min ?? 99;

const TUTTI = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const PRENOTA = "/#prenota";
type Tema = Post & { mesi: number[] };

// `mesi` = quando ha senso dirlo.
export const TEMI: Tema[] = [
  { chiave: "palermo", mesi: [10, 11, 12, 1, 2, 3], foto: "g19", pagina: "/mondello-fuori-stagione/", testo: "Visitare Palermo e dormire al mare, anche d'inverno. Da Casa Tolomea il centro è a circa venti minuti d'auto, e la sera lasciate la macchina gratis in strada, davanti casa. La casa è tutta per voi, con riscaldamento e cucina attrezzata, fino a 6 persone. Sul sito vi raccontiamo com'è Mondello mese per mese." },
  { chiave: "bambini", mesi: [2, 3, 4, 5, 6, 7, 8], foto: "g19", pagina: "/mondello-con-bambini/", testo: "Al mare con i bambini piccoli: a Mondello l'acqua è bassa, la sabbia è fine e nel 2026 la spiaggia ha avuto la Bandiera Verde dei pediatri italiani. Da Casa Tolomea ci arrivate a piedi in sette o otto minuti, in piano, e la culla ve la diamo noi. Sul sito c'è la guida con lidi, spiaggia libera e parcheggio." },
  { chiave: "sei", mesi: TUTTI, foto: "g03", pagina: "/casa-vacanze-mondello-6-persone/", testo: "In sei a Mondello, nella stessa casa e allo stesso tavolo. Casa Tolomea ha due camere matrimoniali, un divano letto matrimoniale e una veranda dove si mangia tutti insieme. La spiaggia è a 700 metri. Sul sito trovate com'è fatta la casa, stanza per stanza." },
  { chiave: "zone", mesi: [2, 3, 4, 5, 6, 7, 8, 9], foto: "g18", pagina: "/dove-dormire-a-mondello/", testo: "Meglio dormire sul lungomare di Mondello o qualche strada più indietro? Sul lungomare uscite e siete in spiaggia, ma d'estate ci sono rumore e parcheggi a pagamento. Nelle vie interne si dorme tranquilli e l'auto si lascia gratis. Sul sito vi spieghiamo le zone una per una, da persone che ci abitano." },
  { chiave: "prenotare", mesi: TUTTI, foto: "g01", pagina: PRENOTA, testo: "Per prenotare Casa Tolomea non si paga niente online. Scegliete le date sul sito, Alessandro vi risponde entro 24 ore e la caparra si versa solo dopo la conferma, con un bonifico. Il saldo si fa all'arrivo. Pulizia, biancheria e tassa di soggiorno sono già nel prezzo." },
  { chiave: "animali", mesi: TUTTI, foto: "g16", pagina: PRENOTA, testo: "Viaggiate con il cane? A Casa Tolomea è il benvenuto, senza costi in più. La casa è indipendente, al piano terra di una villa, con giardino e patio, a 700 metri dalla spiaggia di Mondello. Sul sito vedete subito se le vostre date sono libere." },
  { chiave: "ospiti", mesi: TUTTI, foto: "g02", pagina: "/", testo: "A Casa Tolomea vi aprono la porta Alessandro e Marcella, che abitano nella stessa villa. Sanno dove si mangia bene e cosa vedere a Palermo, e se serve ci sono. La casa ha l'ingresso indipendente ed è a 700 metri dalla spiaggia di Mondello." },
  { chiave: "recensione", mesi: TUTTI, foto: "g05", pagina: "/", testo: "\"È diventata il mio punto di riferimento quando con la mia famiglia voglio visitare Palermo e Mondello. Dispone di parecchia privacy.\" L'ha scritto Fabrizio qui su Google, dopo essere stato a Casa Tolomea più volte. Se cercate una casa intera a Mondello, sul sito trovate foto e date libere." },
  { chiave: "lunghi", mesi: [9, 10, 11, 12, 1, 2, 3, 4], foto: "g06", pagina: PRENOTA, testo: "Vi serve una casa a Palermo per qualche settimana? A Casa Tolomea, a Mondello, trovate Wi-Fi, lavatrice, cucina attrezzata, riscaldamento e parcheggio gratuito in strada. Mandateci le date dal sito: vi risponde Alessandro entro 24 ore." },
  { chiave: "arrivo", mesi: [3, 4, 5, 6, 7, 8, 9, 10], foto: "g17", pagina: "/come-arrivare-a-mondello/", testo: "Come si arriva a Mondello dall'aeroporto di Palermo? Sono 21 km: sul sito trovate navetta, autobus, taxi e auto, spiegati uno per uno. Se dormite a Casa Tolomea, su richiesta organizziamo noi il transfer." },
  { chiave: "giardino", mesi: [4, 5, 6, 7, 8, 9, 10], foto: "g15", pagina: "/", testo: "Dopo il mare, a Casa Tolomea si sta fuori: la veranda con il tavolo grande, i lettini in giardino e l'albero di limoni. La casa è tutta per voi, fino a 6 persone, a 700 metri dalla spiaggia di Mondello." },
  { chiave: "en1", lingua: "en", mesi: [1, 2, 3, 4, 5, 6, 7, 8, 9], foto: "g15", pagina: "/en/", testo: "A whole house 700 metres from Mondello beach, for up to 6 people. Two double bedrooms, a sofa bed, a big veranda and a garden with a lemon tree. Alessandro and Marcella live in the same villa: you book directly with them and they reply within 24 hours." },
  { chiave: "de1", lingua: "de", mesi: [1, 2, 3, 4, 5, 6, 7, 8, 9], foto: "g03", pagina: "/de/", testo: "Ferienwohnung in Mondello, 700 Meter vom Strand: zwei Doppelzimmer, Schlafsofa, große Veranda und Garten, für bis zu 6 Personen. Alessandro und Marcella wohnen in derselben Villa. Sie buchen direkt bei ihnen und bekommen innerhalb von 24 Stunden eine persönliche Antwort." },
  { chiave: "en2", lingua: "en", mesi: [1, 2, 3, 4, 5, 6, 7, 8, 9], foto: "g19", pagina: "/en/palermo-airport-to-mondello/", testo: "Landing at Palermo airport? Mondello beach is 21 km away. Our guide explains the shuttle, the bus, taxis and driving, one by one. If you stay at Casa Tolomea, we can arrange your transfer on request." },
  { chiave: "de2", lingua: "de", mesi: [1, 2, 3, 4, 5, 6, 7, 8, 9], foto: "g19", pagina: "/de/flughafen-palermo-mondello/", testo: "Sie landen in Palermo? Bis nach Mondello sind es 21 km. In unserem Ratgeber lesen Sie, wie Sie mit Shuttle, Bus, Taxi oder Auto ankommen. Gästen von Casa Tolomea organisieren wir auf Anfrage auch den Transfer." },
];

const COMPRESO = "Nel prezzo ci sono già pulizia, biancheria e tassa di soggiorno.";
const elenco = (v: string[]) => v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} e ${v.at(-1)}`;
const pulito = (t: string) => t.replace(/\s+/g, " ").trim();
const DATE = "Date libere a Casa Tolomea"; // con queste parole si riconosce un post di date già uscito

function libero(dal: string, al: string, occupate: Notti) {
  for (let g = dal; g < al; g = piu(g, 1)) if (occupate.has(g)) return false;
  return true;
}

// Da gennaio a giugno le settimane di luglio e agosto (si alternano), poi i prossimi fine settimana.
function dateLibere(oggi: string, occupate: Notti, fasce: Fascia[], recenti: string[]): Post | null {
  const a = Number(oggi.slice(0, 4)), giorno = `${numero(oggi)} ${MESI[mese(oggi) - 1]}`;
  if (mese(oggi) <= 6) {
    const ultimo = recenti.find((t) => t.startsWith(DATE)) ?? "";
    for (const m of ultimo.includes("luglio") ? [8, 7] : [7, 8]) {
      const sett: string[] = [];
      for (let g = `${a}-${String(m).padStart(2, "0")}-01`; mese(g) === m; g = piu(g, 1)) {
        if (dow(g) !== 6 || g < piu(oggi, 14) || mese(piu(g, 7)) !== m || !libero(g, piu(g, 7), occupate)) continue;
        sett.push(`dal ${numero(g)} al ${Number(piu(g, 7).slice(8))}`);
      }
      if (!sett.length) continue;
      return { chiave: "estate", foto: "g01", pagina: PRENOTA,
        testo: `${DATE} per ${MESI[m - 1]} ${a}, controllate oggi ${giorno}: ${elenco(sett.slice(0, 3))} ${MESI[m - 1]}, da sabato a sabato. La casa è tutta per voi, fino a 6 persone, con giardino e veranda, a 700 metri dalla spiaggia di Mondello. ${COMPRESO} Se vi servono altri giorni, il calendario è sul sito.` };
    }
    return null;
  }
  const fine: string[] = [];
  for (let g = piu(oggi, 4); g <= piu(oggi, 45) && fine.length < 3; g = piu(g, 1)) {
    if (dow(g) === 5 && minimo(g, fasce) <= 2 && libero(g, piu(g, 2), occupate)) fine.push(`da ${dire(g)} a ${dire(piu(g, 2))}`);
  }
  if (!fine.length) return null;
  return { chiave: "weekend", foto: mese(oggi) <= 10 ? "g15" : "g19", pagina: PRENOTA,
    testo: `${DATE} nei prossimi fine settimana, controllate oggi ${giorno}: ${elenco(fine)}. La casa è tutta per voi, fino a 6 persone, a 700 metri dalla spiaggia di Mondello e a circa venti minuti d'auto dal centro di Palermo. ${COMPRESO}` };
}

// `recenti` = testi dei post già usciti, dal più nuovo. `visite` = visite portate finora da ogni tema.
export function scegli(oggi: string, occupate: Notti, fasce: Fascia[], usciti: string[], visite: Record<string, number> = {}): Post | null {
  // casa piena per i prossimi due mesi: non serve farsi pubblicità
  let libere = 0;
  for (let i = 7; i <= 60; i++) if (!occupate.has(piu(oggi, i))) libere++;
  if (libere < 2) return null;

  const recenti = usciti.map(pulito), anno = Number(oggi.slice(0, 4));
  const conDate = (t: string) => t.startsWith(DATE) || t.startsWith("Casa Tolomea è libera per ");
  if (!recenti[0] || !conDate(recenti[0])) { // mai due post di date di fila
    for (const [nome, [dal, al]] of [...feste(anno), ...feste(anno + 1)].sort((a, b) => a[1][0] < b[1][0] ? -1 : 1)) {
      if (dal < piu(oggi, 7) || dal > piu(oggi, 60)) continue;
      const notti = (Date.parse(al) - Date.parse(dal)) / 864e5;
      if (notti < minimo(dal, fasce) || !libero(dal, al, occupate)) continue;
      const inizio = `Casa Tolomea è libera per ${nome}, da ${dire(dal)} a ${dire(al)}.`;
      if (recenti.slice(0, 8).some((t) => t.startsWith(inizio))) continue; // la stessa festa una volta ogni due mesi: in primavera va venduta l'estate
      return { chiave: "festa", foto: mese(dal) >= 4 && mese(dal) <= 10 ? "g01" : "g03", pagina: PRENOTA,
        testo: `${inizio} È una casa intera a Mondello, a 700 metri dalla spiaggia e a circa venti minuti d'auto dal centro di Palermo, per un massimo di 6 persone. ${COMPRESO}` };
    }
    if (!recenti.slice(0, 3).some((t) => t.startsWith(DATE))) {
      const d = dateLibere(oggi, occupate, fasce, recenti);
      if (d) return d;
    }
  }

  const quando = (t: Tema) => { const i = recenti.indexOf(pulito(t.testo)); return i < 0 ? 999 : i; };
  const adatti = TEMI.filter((t) => t.mesi.includes(mese(oggi)));
  const stranieri = adatti.filter((t) => t.lingua), italiani = adatti.filter((t) => !t.lingua);
  const tocca = stranieri.length > 0 && stranieri.every((t) => quando(t) >= 3);
  const scelta = tocca ? stranieri : italiani;
  // Prima i temi mai usciti, poi chi ha portato almeno 5 visite (se fermo da 5 post), poi il più vecchio.
  const resa = (t: Tema) => quando(t) >= 5 && (visite[t.chiave] ?? 0) >= 5 ? visite[t.chiave] : 0;
  return scelta.sort((a, b) => Number(quando(b) === 999) - Number(quando(a) === 999) || resa(b) - resa(a) || quando(b) - quando(a))[0] ?? null;
}
