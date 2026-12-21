// Gemeinsamer Ordner auf dem Server (z. B. F:\Newsletter_Studio)
// Jeder Newsletter liegt als eigene Datei im Unterordner „newsletter“. Kein Server-Programm, keine Datenbank.
// Sperren („bearbeitet gerade“) liegen im Unterordner „sperren“. Jahresplan und eigene Bilder als eigene Dateien.

const KEY_ORDNER = "ep_ordner_v1";
const KEY_RECHNER = "ep_rechner_v1";

const T = () => window.__TAURI__;
// Für Tests im Browser kann ein Ersatz-Dateisystem eingesetzt werden
const fsApi = () => window.__ABLAGE_TEST__ || T()?.fs;
export const kannOrdner = () => !!(window.__ABLAGE_TEST__ || (T()?.fs && T()?.dialog));

export function ordner() {
  try {
    return JSON.parse(localStorage.getItem(KEY_ORDNER))?.pfad || "";
  } catch (e) {
    return "";
  }
}
export function setzeOrdner(pfad) {
  if (pfad) localStorage.setItem(KEY_ORDNER, JSON.stringify({ pfad }));
  else localStorage.removeItem(KEY_ORDNER);
}
export function rechnerId() {
  let id = localStorage.getItem(KEY_RECHNER);
  if (!id) {
    id = "r" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(KEY_RECHNER, id);
  }
  return id;
}

const trenner = (p) => (p.includes("\\") ? "\\" : "/");
export function verbinde(...teile) {
  const s = trenner(teile[0]);
  return teile.map((t, i) => (i === 0 ? String(t).replace(/[\\/]+$/, "") : String(t).replace(/^[\\/]+|[\\/]+$/g, ""))).join(s);
}

// Zeitlimit, damit ein hängendes Netzlaufwerk die App nicht blockiert
function zeit(promise, ms = 8000) {
  return Promise.race([promise, new Promise((_, nein) => setTimeout(() => nein(new Error("Server antwortet nicht")), ms))]);
}
async function schreibe(pfad, daten) {
  await zeit(fsApi().writeTextFile(pfad, JSON.stringify(daten, null, 1)));
}
async function lies(pfad) {
  return JSON.parse(await zeit(fsApi().readTextFile(pfad)));
}
async function existiert(pfad) {
  try {
    return await zeit(fsApi().exists(pfad));
  } catch (e) {
    return false;
  }
}

export async function ordnerWaehlen() {
  const pfad = await T().dialog.open({ directory: true, title: "Gemeinsamen Ordner auf dem Server wählen" });
  return Array.isArray(pfad) ? pfad[0] : pfad || "";
}

// Legt die Unterordner an und prüft, ob Schreiben klappt
export async function ordnerEinrichten(pfad) {
  const fs = fsApi();
  for (const u of ["newsletter", "sperren"]) {
    const p = verbinde(pfad, u);
    if (!(await existiert(p))) await zeit(fs.mkdir(p, { recursive: true }));
  }
  await schreibe(verbinde(pfad, "studio.json"), { art: "europack-newsletter-studio", hinweis: "Gemeinsamer Ordner des Newsletter Studios – Dateien bitte nicht von Hand ändern.", zeit: Date.now() });
  return true;
}

// ---------- Newsletter ----------
// Sparsam: Nur Dateien lesen, deren Änderungszeit oder Größe sich seit dem letzten Mal geändert hat.
const cache = new Map(); // Dateipfad → { kennung, daten }
async function kennung(pfad) {
  try {
    const st = await zeit(fsApi().stat(pfad));
    return `${st.mtime ? new Date(st.mtime).getTime() : ""}:${st.size ?? ""}`;
  } catch (e) {
    return null; // stat nicht möglich → immer lesen
  }
}
export async function alleNewsletter(pfad = ordner()) {
  const dir = verbinde(pfad, "newsletter");
  const eintraege = await zeit(fsApi().readDir(dir));
  const dateien = eintraege.filter((e) => /\.json$/i.test(e.name) && !e.isDirectory);
  const out = [];
  let gelesen = 0;
  for (const d of dateien) {
    const p = verbinde(dir, d.name);
    const k = await kennung(p);
    const c = cache.get(p);
    if (k && c && c.kennung === k) {
      out.push(c.daten);
      continue;
    }
    try {
      const daten = await lies(p);
      gelesen++;
      if (k) cache.set(p, { kennung: k, daten });
      out.push(daten);
    } catch (e) {
      // halb geschriebene oder kaputte Datei überspringen
    }
  }
  alleNewsletter.zuletztGelesen = gelesen;
  return out.filter((n) => n && n.id);
}
export async function speichereNewsletter(nl, pfad = ordner()) {
  const p = verbinde(pfad, "newsletter", nl.id + ".json");
  await schreibe(p, nl);
  cache.delete(p);
}

// ---------- Sperren ----------
const SPERR_DAUER = 3 * 60 * 1000;
const sperrCache = new Map();
// Alle fremden, gültigen Sperren auf einmal – liest nur Sperr-Dateien, die sich geändert haben
export async function alleSperren(pfad = ordner()) {
  const dir = verbinde(pfad, "sperren");
  const eintraege = await zeit(fsApi().readDir(dir));
  const out = {};
  for (const e of eintraege) {
    if (!/\.json$/i.test(e.name)) continue;
    const p = verbinde(dir, e.name);
    const k = await kennung(p);
    let s = k && sperrCache.get(p)?.kennung === k ? sperrCache.get(p).daten : null;
    if (!s) {
      try {
        s = await lies(p);
        if (k) sperrCache.set(p, { kennung: k, daten: s });
      } catch (err) {
        continue;
      }
    }
    if (!s || s.frei || s.rechner === rechnerId() || Date.now() - s.zeit > SPERR_DAUER) continue;
    out[e.name.replace(/\.json$/i, "")] = s;
  }
  return out;
}
export async function sperreSetzen(id, wer, pfad = ordner()) {
  await schreibe(verbinde(pfad, "sperren", id + ".json"), { wer, rechner: rechnerId(), zeit: Date.now() });
}
export async function sperreLoesen(id, pfad = ordner()) {
  await schreibe(verbinde(pfad, "sperren", id + ".json"), { frei: true, rechner: rechnerId(), zeit: Date.now() });
}

// ---------- Jahresplan & eigene Bilder ----------
export async function liesGemeinsam(name, pfad = ordner()) {
  const p = verbinde(pfad, name + ".json");
  if (!(await existiert(p))) return null;
  return lies(p);
}
export async function schreibeGemeinsam(name, daten, pfad = ordner()) {
  await schreibe(verbinde(pfad, name + ".json"), daten);
}

// ---------- Tägliche Sicherung (Dokumente/Newsletter-Studio-Sicherungen) ----------
// 7 Dateien, eine pro Wochentag – überschreibt sich selbst, wird also nie zu groß.
const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export async function taeglicheSicherung(text) {
  if (!T()?.path || !T()?.fs) return "";
  const doku = await T().path.documentDir();
  const dir = await T().path.join(doku, "Newsletter-Studio-Sicherungen");
  if (!(await existiert(dir))) await T().fs.mkdir(dir, { recursive: true });
  const datei = await T().path.join(dir, `Sicherung-${TAGE[new Date().getDay()]}.json`);
  await T().fs.writeTextFile(datei, text);
  return dir;
}
