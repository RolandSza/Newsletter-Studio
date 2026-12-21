// KI-Hilfe mit Google Gemini
// Der Schlüssel wird nur auf diesem Computer gespeichert (nie im Code, nie im Newsletter).

import { absaetze } from "./email.js";

const KEY = "ep_gemini_v1";
const BASE = "https://generativelanguage.googleapis.com/v1beta";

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

// In der App über das HTTP-Plugin, im Browser normal
const holen = (url, opt) => (window.__TAURI__?.http?.fetch ? window.__TAURI__.http.fetch(url, opt) : fetch(url, opt));

export async function modelleLaden(schluessel) {
  const r = await holen(`${BASE}/models?pageSize=200`, { headers: { "x-goog-api-key": schluessel } });
  if (r.status === 400 || r.status === 403) throw new Error("Der Schlüssel wird von Google nicht akzeptiert.");
  if (!r.ok) throw new Error(`Google antwortet mit Fehler ${r.status}.`);
  const d = await r.json();
  const liste = (d.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => ({ id: m.name.replace(/^models\//, ""), name: m.displayName || m.name }))
    .filter((m) => /gemini/i.test(m.id) && !/embedding|image|tts|audio|live|vision|thinking-exp/i.test(m.id));
  // Bevorzugt: neuestes „Flash“ (schnell und günstig), dann Pro
  const rang = (m) => (/flash/i.test(m.id) && !/lite/i.test(m.id) ? 0 : /pro/i.test(m.id) ? 1 : 2) * 1000 - versionsNr(m.id);
  return liste.sort((a, b) => rang(a) - rang(b));
}
function versionsNr(id) {
  const m = id.match(/(\d+(?:\.\d+)?)/);
  return m ? Math.round(parseFloat(m[1]) * 10) : 0;
}

const STIL = `Du schreibst E-Mail-Newsletter für Europack (EP Verpackungs GmbH) aus Edt bei Lambach, Oberösterreich.
Europack verkauft Verpackungen (Tragetaschen, Geschenkverpackungen, Flaschenverpackungen, Lebensmittel- und Bäckereiverpackungen, Versandverpackungen), viele davon bedruckbar, an Firmen und Händler in Österreich und Deutschland.
Regeln:
- Sie-Form, freundlich, persönlich, wie ein echter Firmenbrief. Nicht werblich-schreiend, keine Superlative, keine Ausrufezeichen-Ketten.
- Österreichisches Deutsch ist erwünscht (heuer, Jänner), Datumsangaben aber in Ziffern (z. B. 01.02.2027).
- Kurze Absätze. Höchstens ein Emoji, und nur wenn ausdrücklich verlangt.
- Erfinde keine Fakten: keine Preise, Rabatte, Fristen, Lieferzeiten, Mengen oder Produktnamen, die nicht im Auftrag stehen. Wenn etwas fehlt, schreibe [bitte ergänzen].
- Die Anrede „Liebe Kundinnen und Kunden,“ und der Gruß werden automatisch ergänzt – schreibe sie nicht selbst.`;

async function frage(prompt, { json = false, temperatur = 0.7 } = {}) {
  const e = einstellungen();
  if (!e.schluessel) throw new Error("Bitte zuerst unter Einstellungen den Gemini-Schlüssel eintragen.");
  const modell = e.modell || "gemini-flash-latest";
  const body = {
    systemInstruction: { parts: [{ text: STIL }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: temperatur, ...(json ? { responseMimeType: "application/json" } : {}) },
  };
  for (let versuch = 0; versuch < 2; versuch++) {
    const r = await holen(`${BASE}/models/${encodeURIComponent(modell)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": e.schluessel },
      body: JSON.stringify(body),
    });
    if ((r.status === 429 || r.status >= 500) && versuch === 0) {
      await new Promise((ok) => setTimeout(ok, 2000));
      continue;
    }
    if (r.status === 429) throw new Error("Gemini-Kontingent erreicht. Bitte in ein paar Minuten nochmal versuchen.");
    if (r.status === 400 || r.status === 403) throw new Error("Gemini lehnt die Anfrage ab. Ist der Schlüssel noch gültig?");
    if (r.status === 404) throw new Error("Das gewählte KI-Modell gibt es nicht mehr. Bitte unter Einstellungen neu wählen.");
    if (!r.ok) throw new Error(`Gemini antwortet mit Fehler ${r.status}.`);
    const d = await r.json();
    const text = (d.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    if (!text) throw new Error("Gemini hat keine Antwort geliefert. Bitte nochmal versuchen.");
    if (!json) return text;
    try {
      return JSON.parse(text.replace(/^```(json)?\s*|\s*```$/g, ""));
    } catch (err) {
      throw new Error("Die Antwort von Gemini war unvollständig. Bitte nochmal versuchen.");
    }
  }
}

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
    if (b.typ === "infobox") z.push(`Infobox: ${b.titel} ${b.text}`);
    if (b.typ === "ps") z.push(`PS: ${b.text}`);
  }
  return z.filter(Boolean).join("\n");
}

export async function betreffVorschlaege(nl) {
  const d = await frage(
    `Schlage 5 Betreffzeilen für diesen Newsletter vor. Jede höchstens 45 Zeichen, damit sie am Handy ganz sichtbar ist. Verschiedene Ansätze (Nutzen, Frage, Termin). Ohne Emoji.
Antworte als JSON: {"vorschlaege": ["…", "…"]}

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.9 }
  );
  return (d.vorschlaege || []).map(String).filter(Boolean);
}

export async function vorschautextVorschlaege(nl) {
  const d = await frage(
    `Schlage 3 Vorschautexte (Preheader) vor. Jeder 80 bis 110 Zeichen, ergänzt den Betreff „${nl.betreff || ""}“ und wiederholt ihn nicht.
Antworte als JSON: {"vorschlaege": ["…", "…", "…"]}

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.8 }
  );
  return (d.vorschlaege || []).map(String).filter(Boolean);
}

export async function textAusStichpunkten(nl, stichpunkte, laenge = "mittel") {
  const L = { kurz: "2 kurze Absätze", mittel: "2 bis 3 Absätze", lang: "3 bis 4 Absätze" }[laenge] || "2 bis 3 Absätze";
  const d = await frage(
    `Schreibe für den Newsletter unten Dachzeile, Überschrift und Brieftext aus diesen Stichpunkten:
${stichpunkte}

Länge des Brieftexts: ${L}. Der Brieftext beginnt klein (er folgt auf die Anrede „Liebe Kundinnen und Kunden,“). Absätze mit Leerzeile trennen.
Dachzeile: 2 bis 4 Wörter (z. B. „Ostern 2027“). Überschrift: höchstens 45 Zeichen.
Antworte als JSON: {"dachzeile": "…", "ueberschrift": "…", "text": "…"}

Bisheriger Stand:
${zusammenfassung(nl)}`,
    { json: true }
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

export async function umformulieren(text, art) {
  const t = await frage(
    `${ARTEN[art] || ARTEN.korrigieren}
Behalte Absätze (Leerzeilen), **fett** markierte Stellen und alle Daten, Zahlen und Fristen exakt bei. Gib nur den neuen Text zurück, ohne Erklärung.

Text:
${text}`,
    { temperatur: art === "korrigieren" ? 0.1 : 0.6 }
  );
  return t.replace(/^["„]|["“]$/g, "").trim();
}

export async function pruefen(nl) {
  const d = await frage(
    `Prüfe diesen Newsletter wie ein strenger Korrektor: Rechtschreibung, Grammatik, Zeichensetzung, unklare oder doppelte Formulierungen, Widersprüche (z. B. Daten), zu werblicher Ton, fehlende Angaben.
Prüfe auch Betreff („${nl.betreff || ""}“) und Vorschautext („${nl.preheader || ""}“).
Antworte als JSON: {"funde": [{"stelle": "kurzes Zitat", "problem": "was ist falsch", "vorschlag": "korrigierte Fassung"}], "gesamt": "ein Satz Gesamteindruck"}
Wenn alles passt, gib eine leere Liste zurück.

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.2 }
  );
  return { funde: Array.isArray(d.funde) ? d.funde : [], gesamt: d.gesamt || "" };
}

export async function blogBeitrag(nl) {
  const d = await frage(
    `Schreibe aus diesem Newsletter einen Blog-Beitrag für den Bereich „News“ im Europack-Onlineshop (Shopware).
Kein Brief: keine Anrede „Liebe Kundinnen und Kunden“, kein Gruß. Sachlich-freundlich, gut lesbar, 120 bis 220 Wörter. Termine als Liste.
Antworte als JSON: {"titel": "…", "teaser": "1 bis 2 Sätze für die Übersicht", "absaetze": ["…"], "liste": ["…"], "meta_beschreibung": "max. 155 Zeichen"}

${zusammenfassung(nl)}`,
    { json: true, temperatur: 0.5 }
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
