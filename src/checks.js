// Prüfungen vor dem Export (Checkliste aus der Newsletter-Vorlage)

const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const TAGE_LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

// Findet Angaben wie "Mo, 01.02.2027" oder "Montag, 1.2.2027" und prüft den Wochentag.
export function pruefeWochentage(text) {
  const fehler = [];
  const re = /\b(Mo|Di|Mi|Do|Fr|Sa|So|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\.?,?\s+(\d{1,2})\.(\d{1,2})\.(\d{4})/g;
  let m;
  while ((m = re.exec(String(text || "")))) {
    const [ganz, tag, d, mo, j] = m;
    const dt = new Date(Number(j), Number(mo) - 1, Number(d));
    if (dt.getDate() !== Number(d) || dt.getMonth() !== Number(mo) - 1) {
      fehler.push(`„${ganz}“: Dieses Datum gibt es nicht.`);
      continue;
    }
    const richtig = TAGE[dt.getDay()];
    const kurz = tag.slice(0, 2);
    if (kurz !== richtig) fehler.push(`„${ganz}“: Der ${d}.${mo}.${j} ist ein ${TAGE_LANG[dt.getDay()]}.`);
  }
  return fehler;
}

export function alleTexte(nl) {
  const t = [nl.betreff, nl.preheader];
  for (const b of nl.bausteine || []) {
    if (b.aktiv === false) continue;
    t.push(b.dachzeile, b.ueberschrift, b.text, b.hinweis, b.titel, b.dank, b.zwischentitel, b.name, b.linktext);
    (b.punkte || []).forEach((x) => t.push(x));
    (b.items || []).forEach((i) => t.push(i.titel, i.text));
    t.push(b.unterschrift, b.buttonText);
    (b.zeilen || []).forEach((z) => t.push(z.datum, z.text));
  }
  return t.filter(Boolean).join("\n");
}

export function runChecks(nl) {
  const out = [];
  const ok = (msg) => out.push({ lvl: "ok", msg });
  const warn = (msg) => out.push({ lvl: "warn", msg });
  const err = (msg) => out.push({ lvl: "err", msg });

  const betreff = (nl.betreff || "").trim();
  if (!betreff) err("Betreff fehlt.");
  else if (betreff.length > 45) warn(`Betreff hat ${betreff.length} Zeichen. Am Handy werden nur ca. 45 ganz angezeigt.`);
  else ok(`Betreff: ${betreff.length} Zeichen`);

  const pre = (nl.preheader || "").trim();
  if (!pre) err("Vorschautext fehlt.");
  else if (pre.length < 80 || pre.length > 110) warn(`Vorschautext hat ${pre.length} Zeichen (ideal 80–110).`);
  else ok(`Vorschautext: ${pre.length} Zeichen`);

  const aktiv = (nl.bausteine || []).filter((b) => b.aktiv !== false);
  if (!aktiv.some((b) => b.typ === "einleitung" && b.ueberschrift)) err("Es fehlt eine Überschrift (Baustein „Überschrift + Brief“).");
  if (!aktiv.some((b) => b.typ === "gruss")) warn("Kein Gruß am Ende.");

  const wt = pruefeWochentage(alleTexte(nl));
  if (wt.length) wt.forEach((f) => err(f));
  else ok("Wochentage stimmen");

  // Emoji: höchstens eines
  const emojiCount = (alleTexte(nl).match(/\p{Extended_Pictographic}/gu) || []).length + aktiv.filter((b) => b.emoji).length;
  if (emojiCount > 1) warn(`${emojiCount} Emojis gefunden. Regel: höchstens eines.`);

  // Bilder und Links
  let bilder = 0, ohneAlt = 0, httpFehler = 0;
  const links = [];
  for (const b of aktiv) {
    const imgs = b.typ === "foto" || b.typ === "produkt" ? [b] : b.typ === "fotos3" || b.typ === "spalten3" ? (b.items || []) : [];
    for (const i of imgs) {
      if (!i.url) continue;
      bilder++;
      if (!(i.alt || i.titel)) ohneAlt++;
      if (!/^https:\/\//.test(i.url)) httpFehler++;
      if (/\.svg(\?|$)/i.test(i.url)) err("SVG-Bild gefunden. In Mails nur PNG oder JPG verwenden.");
      if (i.link && i !== b) links.push(i.link);
    }
    if (b.link) links.push(b.link);
  }
  if (nl.kopf?.art === "banner") {
    if (!nl.kopf.url) err("Banner gewählt, aber kein Banner-Bild eingetragen.");
    else {
      bilder++;
      if (!nl.kopf.alt) ohneAlt++;
      if (!/^https:\/\//.test(nl.kopf.url)) httpFehler++;
      if (nl.kopf.link) links.push(nl.kopf.link);
    }
  }
  if (nl.webversion && !nl.webLink) warn("„Im Browser ansehen“ ist an, aber es fehlt der Link – die Zeile wird nicht angezeigt.");
  if (aktiv.filter((b) => b.typ === "farbflaeche").length > 1) warn("Mehr als eine Farbfläche – besser nur ein Highlight pro Newsletter.");
  if (ohneAlt) err(`${ohneAlt} Bild(er) ohne Alt-Text.`);
  else if (bilder) ok(`${bilder} Bild(er) mit Alt-Text`);
  if (httpFehler) err("Bild-Adressen müssen mit https:// beginnen.");
  const schlecht = links.filter((l) => !/^(https:\/\/|mailto:|tel:)/.test(l));
  if (schlecht.length) err(`Link ohne https://: ${schlecht[0]}`);
  else if (links.length) ok("Alle Links vollständig");

  const btn = aktiv.find((b) => b.typ === "button");
  if (btn && (!btn.text || !btn.link)) warn("Button braucht Text und Link, sonst wird er nicht angezeigt.");
  const buttons = aktiv.filter((b) => b.typ === "button" && b.text && b.link).length;
  if (buttons > 1) warn(`${buttons} rote Buttons. Besser nur einer, damit klar ist, wohin geklickt werden soll.`);
  if (aktiv.some((b) => b.typ === "zitat" && b.text && !b.name)) warn("Kundenstimme ohne Namen – bitte Name oder Firma angeben.");
  const offen = alleTexte(nl).match(/\[bitte ergänzen\]/gi);
  if (offen) err(`Noch ${offen.length}× „[bitte ergänzen]“ im Text.`);

  return out;
}

// Lädt jedes Bild und prüft, ob es erreichbar ist und welche Größe es hat.
export async function pruefeBilder(nl) {
  const urls = [];
  if (nl.kopf?.art === "banner" && nl.kopf.url) urls.push({ url: nl.kopf.url, soll: 600 });
  for (const b of nl.bausteine || []) {
    if (b.aktiv === false) continue;
    if (b.typ === "foto" && b.url) urls.push({ url: b.url, soll: 552 });
    if (b.typ === "fotos3") (b.items || []).forEach((i) => i.url && urls.push({ url: i.url, soll: 176 }));
    if (b.typ === "produkt" && b.url) urls.push({ url: b.url, soll: 180 });
    if (b.typ === "spalten3") (b.items || []).forEach((i) => i.url && urls.push({ url: i.url, soll: 176 }));
  }
  const res = await Promise.all(
    urls.map(
      (u) =>
        new Promise((resolve) => {
          const img = new Image();
          const t = setTimeout(() => resolve({ ...u, ok: false, grund: "Zeitüberschreitung" }), 12000);
          img.onload = () => {
            clearTimeout(t);
            resolve({ ...u, ok: true, w: img.naturalWidth, h: img.naturalHeight });
          };
          img.onerror = () => {
            clearTimeout(t);
            resolve({ ...u, ok: false, grund: "lädt nicht (404 oder kein Bild)" });
          };
          img.src = u.url;
        })
    )
  );
  return res.map((r) => {
    if (!r.ok) return { lvl: "err", msg: `Bild ${r.grund}: ${r.url}` };
    if (r.w < r.soll * 1.5) return { lvl: "warn", msg: `Bild nur ${r.w}×${r.h} px – für scharfe Anzeige mindestens ${r.soll * 2} px breit.` };
    return { lvl: "ok", msg: `Bild lädt (${r.w}×${r.h} px)` };
  });
}
