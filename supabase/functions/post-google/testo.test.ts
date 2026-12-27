// node --test testo.test.ts
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { nottiOccupate, pasqua, piu, scegli, TEMI } from "./testo.ts";
const F = [{ prezzo: 150, min: 2, periodi: [["2026-12-01", "2028-12-31"]] as [string, string][] }];
const SITO = new URL("../../../", import.meta.url).pathname;
function anno(occ = new Set<string>(), visite = {}) {
  const usciti: string[] = [], post = [];
  for (let g = "2027-01-04"; g < "2028-01-04"; g = piu(g, 7)) {
    const p = scegli(g, occ, F, usciti, visite)!; post.push({ g, ...p }); usciti.unshift(p.testo + " \n");
  }
  return post;
}
test("pasqua", () => { assert.equal(pasqua(2026), "2026-04-05"); assert.equal(pasqua(2027), "2027-03-28"); assert.equal(pasqua(2028), "2028-04-16"); });
test("mai una festa occupata, anche per una notte sola", () => {
  const p = scegli("2027-02-08", nottiOccupate([{ start: "2027-03-28", end: "2027-03-29" }]), F, [])!;
  assert.ok(!p.testo.includes("Pasqua"));
  assert.ok(scegli("2027-02-08", new Set(), F, [])!.testo.includes("Pasqua, da venerdì 26 marzo a lunedì 29 marzo"));
});
test("mai una settimana o un fine settimana occupati", () => {
  const e = scegli("2027-01-04", nottiOccupate([{ start: "2027-07-09", end: "2027-07-11" }]), F, [])!;
  assert.ok(e.testo.includes("dal 17 al 24 e dal 24 al 31 luglio") && !e.testo.includes("dal 3 al 10") && !e.testo.includes("dal 10 al 17"));
  const w = scegli("2027-07-12", nottiOccupate([{ start: "2027-07-17", end: "2027-07-18" }]), F, [])!;
  assert.ok(w.testo.includes("da venerdì 23 luglio a domenica 25 luglio") && !w.testo.includes("16 luglio"));
});
test("casa piena: niente post", () => assert.equal(scegli("2027-07-01", nottiOccupate([{ start: "2027-07-01", end: "2027-09-15" }]), F, []), null));
test("pagine e foto esistono, niente cifre in euro, telefoni o trattini lunghi", () => {
  for (const t of [...TEMI, ...anno()]) {
    assert.ok(existsSync(SITO + t.pagina.split("#")[0] + "index.html"), t.pagina);
    assert.ok(existsSync(`${SITO}assets/galleria/${t.foto}.jpg`), t.foto);
    assert.ok(!/[—–€]|\beuro\b|\d{6,}/.test(t.testo), t.testo); assert.ok(t.testo.length <= 700);
  }
});
test("un anno: mai due uguali di fila, mai due di date di fila, stranieri e date presenti", () => {
  const p = anno(), date = (c: string) => ["festa", "estate", "weekend"].includes(c);
  p.forEach((x, i) => { if (i) { assert.notEqual(x.testo, p[i - 1].testo); assert.ok(!(date(x.chiave) && date(p[i - 1].chiave))); } });
  assert.ok(p.filter((x) => x.lingua).length >= 7); assert.ok(p.filter((x) => date(x.chiave)).length >= 12);
  assert.ok(new Set(p.map((x) => x.chiave)).size >= 16);
});
test("chi porta visite esce più spesso", () => {
  const n = (v: Record<string, number>) => anno(new Set(), v).filter((x) => x.chiave === "animali").length;
  assert.ok(n({ animali: 9 }) > n({}));
});
