// KI-Hilfe mit Google Gemini
// Der Schlüssel wird nur auf diesem Computer gespeichert (nie im Code, nie im Newsletter).
// Schnell: stabiles Flash-Modell, kaum „Nachdenken“, nur die nötigen Texte, Zeitlimit.

import { absaetze } from "./email.js";

const KEY = "ep_gemini_v1";
const BASE = "https://generativelanguage.googleapis.com/v1beta";
const ZEITLIMIT = 30000;

export function einstellungen() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch (e) {
    return {};
  }
}
export function speichereEinstellungen(e) {
  localStorage.setItem(KEY, JSON.stringify(e));
}
export const istBereit = () => !!einstellungen().schluessel;

// Verbindungsweg zu Google:
//  "direkt" = normale Internetverbindung des Fensters (wie Edge/Safari) – Google erlaubt das ausdrücklich.
//  "modul"  = Tauri-HTTP-Plugin (Umweg, nur als Ersatz).
// Die App merkt sich den Weg, der zuletzt funktioniert hat.
const hatModul = () => !!window.__TAURI__?.http?.fetch;
const wegHolen = (weg, url, opt) => (weg === "modul" && hatModul() ? window.__TAURI__.http.fetch(url, opt) : fetch(url, opt));
export const aktuellerWeg = (e = einstellungen()) => (e.weg === "modul" && hatModul() ? "modul" : "direkt");
async function holen(url, opt) {
  const weg = aktuellerWeg();
  try {
    return await wegHolen(weg, url, opt);
  } catch (err) {
    // Direkter Weg blockiert (z. B. Firewall)? Dann einmal den anderen Weg probieren.
    if (opt?.signal?.aborted || !hatModul()) throw err;
    const anders = weg === "direkt" ? "modul" : "direkt";
    const r = await wegHolen(anders, url, opt);
    speichereEinstellungen({ ...einstellungen(), weg: anders });
    return r;
  }
}

// ---------- Modelle ----------
const istVorschau = (id) => /preview|exp|latest/i.test(id);
function versionsNr(id) {
  const m = id.match(/gemini-(\d+(?:\.\d+)?)/i);
  return m ? parseFloat(m[1]) : 0;
}
// Empfohlen: stabil (keine Vorschau), Flash (nicht Lite), neueste Version
function rang(m) {
  const id = m.id;
  let r = 0;
  if (istVorschau(id)) r += 100;
  if (!/flash/i.test(id)) r += 30;
  if (/lite/i.test(id)) r += 10;
  if (/pro/i.test(id)) r += 20;
  return r * 100 - versionsNr(id) * 10;
}
export async function modelleLaden(schluessel) {
  const r = await mitZeitlimit((signal) => holen(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": schluessel }, signal }), 20000);
  if (r.status === 400 || r.status === 403) throw new Error("Der Schlüssel wird von Google nicht akzeptiert.");
  if (!r.ok) throw new Error(`Google antwortet mit Fehler ${r.status}.`);
  const d = await r.json();
  return (d.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => ({ id: m.name.replace(/^models\//, ""), name: m.displayName || m.name }))
    .filter((m) => /^gemini/i.test(m.id) && !/embedding|image|tts|audio|live|vision|thinking|computer|robotics|nano|banana|learnlm|gemma/i.test(m.id))
    .sort((a, b) => rang(a) - rang(b));
}
// Zwei Stufen: „gut“ (volles Flash – lange Texte, Korrektur, Blog) und „schnell“ (Flash-Lite – Betreff, Vorschautext, Umformulieren).
// Das volle Flash hat in der Gratis-Stufe nur ca. 20 Anfragen am Tag, Lite ca. 500. Ist „gut“ aufgebraucht, springt Lite ein.
export const empfohlen = (liste) => (liste || []).slice().sort((a, b) => rang(a) - rang(b))[0];
export const empfohlenSchnell = (liste) => (liste || []).filter((m) => /lite/i.test(m.id) && !istVorschau(m.id)).sort((a, b) => versionsNr(b.id) - versionsNr(a.id))[0];
export function aktuellesModell(e = einstellungen(), stufe = "gut") {
  if (stufe === "schnell") return aktuellesModellSchnell(e);
  if (!e.wahl || e.wahl === "lite") return aktuellesModellSchnell(e);
  if (e.wahl !== "auto") return e.wahl;
  return empfohlen(e.modelle)?.id || aktuellesModellSchnell(e);
}
function aktuellesModellSchnell(e) {
  if (e.wahlSchnell && e.wahlSchnell !== "auto") return e.wahlSchnell;
  return empfohlenSchnell(e.modelle)?.id || empfohlen(e.modelle)?.id || "gemini-2.5-flash-lite";
}
// Die App kann sich benachrichtigen lassen, wenn statt des vollen Modells Lite einspringt
let ersatzHinweis = () => {};
export const beiErsatz = (fn) => (ersatzHinweis = fn);
// Beispiele freigegebener Newsletter (setzt die App) – damit die KI den Europack-Ton trifft
let beispielQuelle = () => [];
export const setzeBeispiele = (fn) => (beispielQuelle = fn);
function beispielText() {
  const b = (beispielQuelle() || []).filter((x) => x && x.text).slice(0, 2);
  if (!b.length) return "";
  return `\n\nSo klingen freigegebene Europack-Newsletter (nur Ton, Satzlänge und Aufbau übernehmen – keine Inhalte, Daten oder Fristen daraus):\n${b.map((x, i) => `--- Beispiel ${i + 1} ---\nÜberschrift: ${x.ueberschrift || ""}\nLiebe Kundinnen und Kunden,\n${x.text}`).join("\n")}`;
}

// ---------- „Nachdenken“ je nach Modell ----------
function denkConfig(modell, stufe) {
  const v = versionsNr(modell);
  const pro = /pro/i.test(modell);
  if (v >= 3) return { thinkingLevel: stufe === "minimal" && !pro ? "minimal" : "low" };
  if (v >= 2.5) return { thinkingBudget: pro ? (stufe === "minimal" ? 128 : 512) : stufe === "minimal" ? 0 : 512 };
  return null;
}

// ---------- Anfrage ----------
class Abbruch extends Error {}
export const istAbbruch = (e) => e instanceof Abbruch;

function mitZeitlimit(start, ms, aussen) {
  return new Promise((ok, nein) => {
    const ctl = new AbortController();
    let fertig = false;
    const ende = (f, w) => {
      if (fertig) return;
      fertig = true;
      clearTimeout(t);
      aussen?.removeEventListener("abort", ab);
      f(w);
    };
    const t = setTimeout(() => {
      ctl.abort();
      ende(nein, Object.assign(new Error("zeit"), { zeit: true }));
    }, ms);
    const ab = () => {
      ctl.abort();
      ende(nein, new Abbruch("Abgebrochen"));
    };
    if (aussen?.aborted) return ab();
    aussen?.addEventListener("abort", ab);
    Promise.resolve()
      .then(() => start(ctl.signal))
      .then((r) => ende(ok, r), (e) => ende(nein, e));
  });
}

async function frage(prompt, opt = {}) {
  const e = einstellungen();
  const stufe = opt.stufe || "gut";
  try {
    return await frageModell(prompt, opt, aktuellesModell(e, stufe), opt.mitBeispielen);
  } catch (err) {
    const ersatz = aktuellesModell(e, "schnell");
    if (stufe === "gut" && !istAbbruch(err) && ersatz !== aktuellesModell(e, "gut")) {
      ersatzHinweis(ersatz);
      return frageModell(prompt, opt, ersatz, opt.mitBeispielen);
    }
    throw err;
  }
}
async function frageModell(prompt, { json = false, temperatur = 0.7, denken = "minimal", maxTokens = 2048, signal } = {}, modell, mitBeispielen) {
  const e = einstellungen();
  if (!e.schluessel) throw new Error("Bitte zuerst unter Einstellungen den Gemini-Schlüssel eintragen.");
  const v3 = versionsNr(modell) >= 3;
  let denk = (e.ohneDenken || []).includes(modell) ? null : denkConfig(modell, denken);
  const body = () => ({
    systemInstruction: { parts: [{ text: STIL + (mitBeispielen ? beispielText() : "") }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      ...(v3 ? {} : { temperature: temperatur }),
      maxOutputTokens: maxTokens + (denken === "low" ? 1024 : 0),
      ...(json ? { responseMimeType: "application/json" } : {}),
      ...(denk ? { thinkingConfig: denk } : {}),
    },
  });
  let letzterFehler;
  for (let versuch = 0; versuch < 3; versuch++) {
    let r;
    try {
      r = await mitZeitlimit(
        (sig) =>
          holen(`${BASE}/models/${encodeURIComponent(modell)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": e.schluessel },
            body: JSON.stringify(body()),
            signal: sig,
          }),
        ZEITLIMIT,
        signal
      );
    } catch (err) {
      if (err instanceof Abbruch) throw err;
      letzterFehler = err.zeit ? new Error("Gemini hat zu lange gebraucht. Bitte nochmal versuchen – oder unter Einstellungen ein anderes Modell wählen.") : new Error("Keine Verbindung zu Gemini. Ist das Internet da?");
      if (versuch === 0) continue;
      throw letzterFehler;
    }
    if (r.status === 400 && denk) {
      // Ältere/andere Modelle kennen die Denk-Einstellung nicht → ohne nochmal
      const t = await r.text().catch(() => "");
      if (/thinking/i.test(t)) {
        denk = null;
        continue;
      }
      throw new Error("Gemini lehnt die Anfrage ab. Ist der Schlüssel noch gültig?");
    }
    if ((r.status === 429 || r.status >= 500) && versuch < 2) {
      await new Promise((ok) => setTimeout(ok, 1500 * (versuch + 1)));
      continue;
    }
    if (r.status === 429) throw Object.assign(new Error("Gemini-Kontingent erreicht (Gratis-Stufe). Bitte später nochmal versuchen."), { kontingent: true });
    if (r.status === 400 || r.status === 403) throw new Error("Gemini lehnt die Anfrage ab. Ist der Schlüssel noch gültig?");
    if (r.status === 404) throw new Error("Das gewählte KI-Modell gibt es nicht mehr. Bitte unter Einstellungen „Automatisch“ wählen.");
    if (r.status >= 500) throw new Error("Gemini ist gerade überlastet. Bitte gleich nochmal versuchen.");
    if (!r.ok) throw new Error(`Gemini antwortet mit Fehler ${r.status}.`);
    const d = await r.json();
    const text = (d.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("").trim();
    if (!text) throw new Error("Gemini hat keine Antwort geliefert. Bitte nochmal versuchen.");
    if (!json) return text;
    try {
      return JSON.parse(text.replace(/^```(json)?\s*|\s*```$/g, ""));
    } catch (err) {
      // Abgeschnittene Antwort? Einmal mit mehr Platz nochmal
      if (versuch < 2 && !body.mehr) {
        body.mehr = true;
        maxTokens *= 2;
        continue;
      }
      throw new Error("Die Antwort von Gemini war unvollständig. Bitte nochmal versuchen.");
    }
  }
  throw letzterFehler || new Error("Gemini antwortet gerade nicht. Bitte nochmal versuchen.");
}

const STIL = `Du schreibst E-Mail-Newsletter für Europack (EP Verpackungs GmbH) aus Edt bei Lambach, Oberösterreich.
Europack verkauft Verpackungen (Tragetaschen, Geschenkverpackungen, Flaschenverpackungen, Lebensmittel- und Bäckereiverpackungen, Versandverpackungen), viele davon ab 50 Stück bedruckbar, an Firmen und Händler in Österreich und Deutschland.
Regeln:
- Sie-Form, freundlich, persönlich, wie ein echter Firmenbrief. Nicht werblich-schreiend, keine Superlative, keine Ausrufezeichen-Ketten.
- Österreichisches Deutsch ist erwünscht (heuer, Jänner), Datumsangaben in Ziffern (z. B. 01.02.2027).
- Kurze Absätze. Höchstens ein Emoji, und nur wenn ausdrücklich verlangt.
- Erfinde keine Fakten: keine Preise, Rabatte, Fristen, Lieferzeiten, Mengen oder Produktnamen, die nicht im Auftrag stehen. Wenn etwas fehlt, schreibe [bitte ergänzen].
- Die Anrede „Liebe Kundinnen und Kunden,“ und der Gruß werden automatisch ergänzt – schreibe sie nicht selbst.`;

// Kurzfassung des Newsletters als Kontext für die KI
export function zusammenfassung(nl) {
  const z = [`Newsletter: ${nl.titel}`, `Zielgruppe: ${nl.zielgruppe || "Alle Kunden"}`];
  if (nl.versand) z.push(`Versanddatum: ${nl.versand}`);
  if (nl.notiz) z.push(`Hinweise aus dem Jahresplan: ${nl.notiz}`);
  for (const b of nl.bausteine || []) {
    if (b.aktiv === false) continue;
    if (b.typ === "einleitung") z.push(`Dachzeile: ${b.dachzeile}`, `Überschrift: ${b.ueberschrift}`, `Text: ${b.text}`);
    if (b.typ === "text") z.push(`Text: ${b.zwischentitel || ""} ${b.text}`);
    if (b.typ === "termine") z.push("Termine: " + (b.zeilen || []).map((r) => `${r.datum} – ${r.text}`).join("; "));
    if (b.typ === "button") z.push(`Button: ${b.text} (${b.link})`, b.hinweis ? `Text über Button: ${b.hinweis}` : "");
    if (b.typ === "fotos3") z.push("Produkte: " + (b.items || []).map((i) => i.titel).filter(Boolean).join(", "));
    if (b.typ === "produkt") z.push(`Produkt: ${b.titel} – ${b.text}`);
    if (b.typ === "vorteile") z.push("Vorteile: " + (b.punkte || []).filter(Boolean).join("; "));
    if (b.typ === "hinweis") z.push(`Hinweis: ${b.titel} ${b.text}`);
    if (b.typ === "spalten3") z.push("Spalten: " + (b.items || []).map((i) => `${i.titel} – ${i.text}`).filter((x) => x.trim() !== "–").join("; "));
    if (b.typ === "farbflaeche") z.push(`Highlight: ${b.titel} ${b.text}`);
    if (b.typ === "infobox") z.push(`Infobox: ${b.titel} ${b.text}`);
    if (b.typ === "ps") z.push(`PS: ${b.text}`);
  }
  return z.filter(Boolean).join("\n");
}

export async function betreffVorschlaege(nl, signal) {
  const d = await frage(
    `Schlage 5 Betreffzeilen für diesen Newsletter vor. Jede höchstens 45 Zeichen, damit sie am Handy ganz sichtbar ist. Verschiedene Ansätze (Nutzen, Frage, Termin). Ohne Emoji.
Antworte als JSON: {"vorschlaege": ["…", "…"]}

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.9, maxTokens: 800, signal, stufe: "schnell" }
  );
  return (d.vorschlaege || []).map(String).filter(Boolean);
}

export async function vorschautextVorschlaege(nl, signal) {
  const d = await frage(
    `Schlage 3 Vorschautexte (Preheader) vor. Jeder 80 bis 110 Zeichen, ergänzt den Betreff „${nl.betreff || ""}“ und wiederholt ihn nicht. Passend zum Inhalt unten.
Antworte als JSON: {"vorschlaege": ["…", "…", "…"]}

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.8, maxTokens: 800, signal, stufe: "schnell" }
  );
  return (d.vorschlaege || []).map(String).filter(Boolean);
}

export async function textAusStichpunkten(nl, stichpunkte, laenge = "mittel", signal) {
  const L = { kurz: "2 kurze Absätze", mittel: "2 bis 3 Absätze", lang: "3 bis 4 Absätze" }[laenge] || "2 bis 3 Absätze";
  const d = await frage(
    `Schreibe für den Newsletter unten Dachzeile, Überschrift und Brieftext aus diesen Stichpunkten:
${stichpunkte}

Wichtig: Schreibe nur, was in den Stichpunkten steht oder allgemein über Europack bekannt ist (siehe oben). Behaupte keine Abläufe, Ursachen, Folgen, Maßnahmen, Betroffenen, Daten oder Zusagen, die nicht genannt sind – setze dort [bitte ergänzen]. Wenige Stichpunkte = kurzer Text.
Länge des Brieftexts: ${L}. Der Brieftext beginnt klein (er folgt auf die Anrede „Liebe Kundinnen und Kunden,“). Absätze mit Leerzeile trennen.
Dachzeile: 2 bis 4 Wörter (z. B. „Ostern 2027“). Überschrift: höchstens 45 Zeichen.
Antworte als JSON: {"dachzeile": "…", "ueberschrift": "…", "text": "…"}

Bisheriger Stand:
${zusammenfassung(nl)}`,
    { json: true, denken: "low", maxTokens: 1200, signal, stufe: "gut", mitBeispielen: true }
  );
  return { dachzeile: d.dachzeile || "", ueberschrift: d.ueberschrift || "", text: d.text || "" };
}

const ARTEN = {
  kuerzer: "Kürze den Text um etwa ein Drittel, ohne Informationen zu verlieren.",
  freundlicher: "Formuliere den Text etwas wärmer und persönlicher, ohne werblich zu werden.",
  sachlicher: "Formuliere den Text sachlicher und klarer.",
  korrigieren: "Korrigiere nur Rechtschreibung, Grammatik und Zeichensetzung. Ändere sonst nichts.",
};
export const UMFORMULIEREN = { kuerzer: "Kürzer", freundlicher: "Freundlicher", sachlicher: "Sachlicher", korrigieren: "Nur korrigieren" };

export async function umformulieren(text, art, signal) {
  const t = await frage(
    `${ARTEN[art] || ARTEN.korrigieren}
Behalte Absätze (Leerzeilen), **fett** markierte Stellen und alle Daten, Zahlen und Fristen exakt bei. Gib nur den neuen Text zurück, ohne Erklärung.

Text:
${text}`,
    { temperatur: art === "korrigieren" ? 0.1 : 0.6, maxTokens: 1500, signal, stufe: "schnell", mitBeispielen: art === "freundlicher" || art === "sachlicher" }
  );
  return t.replace(/^["„]|["“]$/g, "").trim();
}

// ---------- KI-Korrektur ----------
// Schickt nur die Texte (mit Kennung) und bekommt nur die Fehler zurück.
export function texteFuerKorrektur(nl) {
  const f = [];
  const add = (pfad, name, wert) => wert && String(wert).trim() && f.push({ id: "f" + (f.length + 1), pfad, name, wert: String(wert) });
  add("betreff", "Betreff", nl.betreff);
  add("preheader", "Vorschautext", nl.preheader);
  (nl.bausteine || []).forEach((b, i) => {
    if (b.aktiv === false) return;
    const P = `b.${i}.`;
    if (b.typ === "einleitung") {
      add(P + "dachzeile", "Dachzeile", b.dachzeile);
      add(P + "ueberschrift", "Überschrift", b.ueberschrift);
      add(P + "text", "Brieftext", b.text);
    }
    if (b.typ === "text") {
      add(P + "zwischentitel", "Zwischentitel", b.zwischentitel);
      add(P + "text", "Textabsatz", b.text);
    }
    if (b.typ === "termine") (b.zeilen || []).forEach((z, k) => (add(`${P}zeilen.${k}.datum`, "Termin (Datum)", z.datum), add(`${P}zeilen.${k}.text`, "Termin (Text)", z.text)));
    if (b.typ === "button") (add(P + "hinweis", "Text über dem Button", b.hinweis), add(P + "text", "Button-Text", b.text));
    if (b.typ === "fotos3") (b.items || []).forEach((it, k) => add(`${P}items.${k}.titel`, "Foto-Beschriftung", it.titel));
    if (b.typ === "produkt") (add(P + "titel", "Produktname", b.titel), add(P + "text", "Produkttext", b.text), add(P + "linktext", "Produkt-Link-Text", b.linktext));
    if (b.typ === "vorteile") (add(P + "titel", "Vorteile-Titel", b.titel), (b.punkte || []).forEach((t, k) => add(`${P}punkte.${k}`, "Vorteil", t)));
    if (b.typ === "hinweis") (add(P + "titel", "Hinweis-Titel", b.titel), add(P + "text", "Hinweis-Text", b.text));
    if (b.typ === "zitat") (add(P + "text", "Kundenstimme", b.text), add(P + "name", "Name zur Kundenstimme", b.name));
    if (b.typ === "spalten3") (b.items || []).forEach((it, k) => (add(`${P}items.${k}.titel`, "Spalten-Titel", it.titel), add(`${P}items.${k}.text`, "Spalten-Text", it.text), add(`${P}items.${k}.linktext`, "Spalten-Link-Text", it.linktext)));
    if (b.typ === "farbflaeche") (add(P + "titel", "Farbfläche-Überschrift", b.titel), add(P + "text", "Farbfläche-Text", b.text), add(P + "buttonText", "Farbfläche-Button", b.buttonText));
    if (b.typ === "foto") add(P + "unterschrift", "Bildunterschrift", b.unterschrift);
    if (b.typ === "infobox") (add(P + "titel", "Infobox-Titel", b.titel), add(P + "text", "Infobox-Text", b.text));
    if (b.typ === "gruss") add(P + "dank", "Dankessatz", b.dank);
    if (b.typ === "ps") add(P + "text", "PS", b.text);
  });
  return f;
}

export async function pruefen(nl, signal) {
  const felder = texteFuerKorrektur(nl);
  if (!felder.length) return { funde: [], gesamt: "Es gibt noch keinen Text zum Prüfen." };
  const eingabe = felder.map((f) => `[${f.id}] ${f.name}: ${f.wert}`).join("\n");
  const d = await frage(
    `Prüfe diese Newsletter-Texte wie ein genauer Korrektor: Rechtschreibung, Grammatik, Zeichensetzung, Groß-/Kleinschreibung, unvollständige Wörter, zu werblicher oder unpassender Ton.
Wichtig: Der Brieftext folgt auf die Anrede „Liebe Kundinnen und Kunden,“ und beginnt deshalb absichtlich klein. Österreichische Wörter (Jänner, heuer) sind richtig. **Wort** ist Fettdruck und bleibt.
Für jeden Fehler: "feld" = Kennung in eckigen Klammern, "alt" = die fehlerhafte Stelle exakt wie im Text (kurz, nur so lang wie nötig), "neu" = Ersatz für genau diese Stelle, "problem" = kurze Erklärung (max. 8 Wörter).
Antworte als JSON: {"gesamt": "ein kurzer Satz", "funde": [{"feld": "f1", "alt": "…", "neu": "…", "problem": "…"}]}
Wenn alles passt: leere Liste.

${eingabe}`,
    { json: true, temperatur: 0.1, denken: "low", maxTokens: 2000, signal, stufe: "gut" }
  );
  const nachId = Object.fromEntries(felder.map((f) => [f.id, f]));
  const funde = (Array.isArray(d.funde) ? d.funde : [])
    .map((x) => {
      const f = nachId[x.feld];
      if (!f || !x.alt || x.alt === x.neu) return null;
      return { pfad: f.pfad, feldname: f.name, alt: String(x.alt), neu: String(x.neu ?? ""), problem: String(x.problem || ""), passt: f.wert.includes(x.alt) };
    })
    .filter(Boolean);
  return { funde, gesamt: d.gesamt || "" };
}

export async function blogBeitrag(nl, signal) {
  const d = await frage(
    `Schreibe aus diesem Newsletter einen Blog-Beitrag für den Bereich „News“ im Europack-Onlineshop (Shopware).
Kein Brief: keine Anrede „Liebe Kundinnen und Kunden“, kein Gruß. Sachlich-freundlich, gut lesbar, 120 bis 220 Wörter. Termine als Liste.
Antworte als JSON: {"titel": "…", "teaser": "1 bis 2 Sätze für die Übersicht", "absaetze": ["…"], "liste": ["…"], "meta_beschreibung": "max. 155 Zeichen"}

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.5, denken: "low", maxTokens: 1500, signal, stufe: "gut" }
  );
  return d;
}

// Ohne KI: einfacher Blog-Entwurf aus den Newsletter-Bausteinen
export function blogOhneKI(nl) {
  const ein = (nl.bausteine || []).find((b) => b.typ === "einleitung" && b.aktiv !== false) || {};
  const termine = (nl.bausteine || []).find((b) => b.typ === "termine" && b.aktiv !== false);
  const abs = absaetze(ein.text).map((t, i) => (i === 0 ? t.charAt(0).toUpperCase() + t.slice(1) : t));
  return {
    titel: ein.ueberschrift || nl.titel,
    teaser: abs[0] || "",
    absaetze: abs,
    liste: termine ? (termine.zeilen || []).filter((z) => z.datum || z.text).map((z) => `${z.datum}: ${z.text}`) : [],
    meta_beschreibung: (abs[0] || "").slice(0, 155),
  };
}

// ---------- Diagnose ----------
// Probiert mehrere Modelle über beide Wege und merkt sich die schnellste Kombination, die funktioniert.
export async function diagnose(fortschritt) {
  const e = einstellungen();
  if (!e.schluessel) throw new Error("Bitte zuerst den Schlüssel eintragen.");
  // Sparsam: nur die zwei Modelle, die die App wirklich nutzt – jedes einmal (anderer Weg nur, wenn es nicht klappt)
  const kandidaten = [...new Set([aktuellesModell(e, "gut"), aktuellesModell(e, "schnell")])];
  const ergebnisse = [];
  const teste = async (modell, weg) => {
    const t0 = Date.now();
    let ok = false, info = "", kontingent = false;
    try {
      const v3 = versionsNr(modell) >= 3;
      let denk = (e.ohneDenken || []).includes(modell) ? null : denkConfig(modell, "minimal");
      const anfrage = () =>
        mitZeitlimit(
          (signal) =>
            wegHolen(weg, `${BASE}/models/${encodeURIComponent(modell)}:generateContent`, {
              method: "POST",
              headers: { "Content-Type": "application/json", "x-goog-api-key": e.schluessel },
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: "Antworte nur mit dem Wort: OK" }] }],
                generationConfig: { maxOutputTokens: 50, ...(v3 ? {} : { temperature: 0 }), ...(denk ? { thinkingConfig: denk } : {}) },
              }),
              signal,
            }),
          20000
        );
      let r = await anfrage();
      if (r.status === 400 && denk) {
        denk = null; // Modell kennt die Denk-Einstellung nicht → ohne
        r = await anfrage();
      }
      if (r.ok) {
        ok = true;
        if (!denk) speichereEinstellungen({ ...einstellungen(), ohneDenken: [...new Set([...(einstellungen().ohneDenken || []), modell])] });
      } else {
        kontingent = r.status === 429;
        info = kontingent ? "Tageskontingent erreicht" : r.status === 404 ? "Modell nicht verfügbar" : `Fehler ${r.status}`;
      }
    } catch (err) {
      info = err.zeit ? "Zeitüberschreitung (über 20 s)" : "Keine Verbindung";
    }
    const x = { modell, weg, ok, sek: (Date.now() - t0) / 1000, info, kontingent, stufe: modell === aktuellesModell(e, "gut") ? "Lange Texte & Korrektur" : "Kurze Aufgaben" };
    ergebnisse.push(x);
    fortschritt?.(ergebnisse);
    return x;
  };
  const weg = aktuellerWeg(e);
  for (const m of kandidaten) {
    const x = await teste(m, weg);
    if (!x.ok && !x.kontingent && hatModul()) {
      const y = await teste(m, weg === "direkt" ? "modul" : "direkt");
      if (y.ok) speichereEinstellungen({ ...einstellungen(), weg: y.weg });
    }
  }
  const ok = ergebnisse.filter((x) => x.ok).sort((a, b) => a.sek - b.sek);
  return { ergebnisse, beste: ok[0] };
}
