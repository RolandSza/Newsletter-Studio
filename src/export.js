// Export-Paket: alle Dateien eines Newsletters in einen Ordner speichern

import { buildEmail, buildText, gaTags, absaetze, esc } from "./email.js";

const T = () => window.__TAURI__;
export const kannSpeichern = () => !!(T()?.dialog && T()?.fs);

export function ordnerName(nl) {
  const name = (nl.titel || "Newsletter").replace(/[^\p{L}\p{N} _.-]+/gu, " ").replace(/\s+/g, " ").trim();
  return `${nl.versand || "ohne-Datum"} ${name}`.slice(0, 80);
}

function wochentag(iso) {
  if (!iso) return "";
  const [j, m, d] = iso.split("-").map(Number);
  const dt = new Date(j, m - 1, d);
  return ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dt.getDay()] + ", " + String(d).padStart(2, "0") + "." + String(m).padStart(2, "0") + "." + j;
}

export function infoText(nl) {
  const g = gaTags(nl);
  return [
    `NEWSLETTER: ${nl.titel}`,
    `Versand: ${wochentag(nl.versand) || "noch offen"}`,
    `Zielgruppe / Liste: ${nl.zielgruppe || "Alle Kunden"}`,
    `Status: ${nl.status}`,
    "",
    `Betreff: ${nl.betreff || ""}`,
    `Vorschautext: ${nl.preheader || ""}`,
    "",
    "GA-Tags für SuperMailer:",
    `  Quelle:   ${g.quelle}`,
    `  Medium:   ${g.medium}`,
    `  Kampagne: ${g.kampagne}`,
    "",
    "So geht's:",
    "1. newsletter.html öffnen (Doppelklick) = so sieht die Mail aus.",
    "2. Inhalt von newsletter.html in SuperMailer in der QUELLTEXT-Ansicht einfügen.",
    "3. textversion.txt bei der Text-E-Mail einfügen, GA-Tags eintragen.",
    "4. Testmail: Computer + Handy, hell + dunkel. Freigabe Chef und Kollegin.",
    "5. Blog-Beitrag (blog-beitrag.html) in Shopware unter News anlegen.",
  ].join("\n");
}

export function blogHtml(blog) {
  const p = (blog.absaetze || []).map((t) => `<p>${esc(t)}</p>`).join("\n");
  const ul = (blog.liste || []).length ? `<ul>\n${blog.liste.map((l) => `  <li>${esc(l)}</li>`).join("\n")}\n</ul>` : "";
  return `<!-- Titel: ${esc(blog.titel)} -->
<!-- Teaser: ${esc(blog.teaser)} -->
<!-- Meta-Beschreibung: ${esc(blog.meta_beschreibung || "")} -->
<h2>${esc(blog.titel)}</h2>
${p}
${ul}
<p>Bei Fragen erreichen Sie uns unter <a href="tel:+43724521591">+43 7245 21591</a> oder <a href="mailto:office@europack.at">office@europack.at</a>.</p>`;
}

// ---------- Word-Dokument für den Chef (links Text, rechts Anmerkungen in Rot) ----------
export async function chefWord(nl) {
  const D = window.docx;
  if (!D) throw new Error("Word-Baustein fehlt.");
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle } = D;
  const ROT = "CF0A2C", DUNKEL = "2B2B2B", TXT = "3D3D3D", GRAU = "8A7C6B", LINIE = "D9D2C7";
  const L = 5300, R = 3726;
  const r = (text, o = {}) => new TextRun({ text, color: TXT, font: "Arial", size: 21, ...o });
  const P = (runs, after = 60) => new Paragraph({ spacing: { after }, children: runs });
  const b = { style: BorderStyle.SINGLE, size: 4, color: LINIE };
  const borders = { top: b, bottom: b, left: b, right: b };
  const cell = (children, w, fill) =>
    new TableCell({ width: { size: w, type: WidthType.DXA }, borders, margins: { top: 100, bottom: 100, left: 140, right: 140 }, shading: fill ? { fill, type: ShadingType.CLEAR, color: "auto" } : undefined, children });
  const notiz = () => new Paragraph({ run: { color: ROT, size: 22, font: "Arial" }, children: [] });
  const zeile = (lab, absaetzeRuns) =>
    new TableRow({ cantSplit: true, children: [cell([P([r(lab.toUpperCase(), { size: 15, bold: true, color: GRAU })], 40), ...absaetzeRuns.map((x) => P(x))], L), cell([notiz()], R, "FFFDF5")] });

  const rows = [
    new TableRow({ tableHeader: true, children: [cell([P([r("Text im Newsletter", { bold: true, color: "FFFFFF" })], 0)], L, "3D3D3D"), cell([P([r("Ihre Anmerkung", { bold: true, color: "FFFFFF" })], 0)], R, ROT)] }),
    zeile("Betreff", [[r(nl.betreff || "", { bold: true, color: DUNKEL })]]),
    zeile("Vorschautext (im Postfach neben dem Betreff)", [[r(nl.preheader || "")]]),
  ];
  for (const bs of (nl.bausteine || []).filter((x) => x.aktiv !== false)) {
    if (bs.typ === "fotos3") rows.push(zeile("Fotos oben", [[r((bs.items || []).map((i) => i.titel).filter(Boolean).join(", ") || "Produktfotos", { italics: true })]]));
    if (bs.typ === "foto") rows.push(zeile("Großes Foto", [[r(bs.alt || "Foto", { italics: true })]]));
    if (bs.typ === "einleitung") {
      if (bs.dachzeile) rows.push(zeile("Dachzeile", [[r(bs.dachzeile, { bold: true, color: ROT })]]));
      if (bs.ueberschrift) rows.push(zeile("Überschrift", [[r(bs.ueberschrift + (bs.emoji ? " " + bs.emoji : ""), { font: "Georgia", size: 30, color: DUNKEL })]]));
      const a = absaetze(bs.text);
      rows.push(zeile("Text", [...(bs.anrede !== false ? [[r("Liebe Kundinnen und Kunden,")]] : []), ...a.map((t) => [r(t.replace(/\*\*/g, ""))])]));
    }
    if (bs.typ === "text") rows.push(zeile("Text", [...(bs.zwischentitel ? [[r(bs.zwischentitel, { bold: true, color: DUNKEL })]] : []), ...absaetze(bs.text).map((t) => [r(t.replace(/\*\*/g, ""))])]));
    if (bs.typ === "termine") rows.push(zeile("Termine", (bs.zeilen || []).filter((z) => z.datum || z.text).map((z, i) => [r(z.datum + ": ", { bold: true, color: i === 0 && bs.ersteRot !== false ? ROT : DUNKEL }), r(z.text)])));
    if (bs.typ === "button") {
      if (bs.hinweis) rows.push(zeile("Text", absaetze(bs.hinweis).map((t) => [r(t)])));
      rows.push(zeile("Roter Button", [[r(bs.text || "", { bold: true, color: ROT }), r("  → " + (bs.link || ""), { color: GRAU, size: 18 })]]));
    }
    if (bs.typ === "infobox") rows.push(zeile("Infobox", [[r(bs.titel || "", { bold: true, color: DUNKEL })], [r((bs.text || "") + (bs.kontakt ? " +43 7245 21591 oder office@europack.at" : ""))]]));
    if (bs.typ === "gruss") rows.push(zeile("Gruß", [...absaetze(bs.dank).map((t) => [r(t)]), [r("Herzliche Grüße aus Edt bei Lambach")], [r("Ihr Europack-Team", { font: "Georgia", italics: true, size: 26, color: DUNKEL })]]));
    if (bs.typ === "ps" && bs.text) rows.push(zeile("PS", [[r("PS: ", { bold: true, color: DUNKEL }), r(bs.text)]]));
  }
  rows.push(new TableRow({ cantSplit: true, children: [cell([P([r("SONSTIGES", { size: 15, bold: true, color: GRAU })], 40), P([r("Weitere Wünsche oder Freigabe", { color: GRAU })])], L), cell([notiz(), notiz(), notiz()], R, "FFFDF5")] }));

  const doc = new Document({
    creator: "Europack Newsletter Studio",
    title: nl.titel,
    styles: { default: { document: { run: { font: "Arial", size: 21, color: TXT } } } },
    sections: [
      {
        properties: { page: { margin: { top: 1000, bottom: 1000, left: 1134, right: 1134 } } },
        children: [
          P([r(nl.titel || "Newsletter", { font: "Georgia", size: 36, color: DUNKEL })], 40),
          P([r(`Versand ${wochentag(nl.versand) || "offen"} · ${nl.zielgruppe || "Alle Kunden"}`, { color: GRAU, size: 19 })], 160),
          P([r("So sieht die fertige Mail aus: Datei „newsletter.html“ doppelklicken. Änderungswünsche einfach rechts neben die Zeile schreiben (wird automatisch rot) und die Datei zurückschicken. Danke!", { bold: true, color: DUNKEL })], 200),
          new Table({ width: { size: L + R, type: WidthType.DXA }, columnWidths: [L, R], rows }),
        ],
      },
    ],
  });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}

export async function paketDateien(nl, blog) {
  const dateien = [
    { name: "newsletter.html", inhalt: buildEmail(nl) },
    { name: "textversion.txt", inhalt: buildText(nl) },
    { name: "info-betreff-ga-tags.txt", inhalt: infoText(nl) },
    { name: "chef-anmerkungen.docx", inhalt: await chefWord(nl) },
  ];
  if (blog) dateien.push({ name: "blog-beitrag.html", inhalt: blogHtml(blog) });
  return dateien;
}

// Speichert alle Dateien in einen neuen Unterordner. Gibt den Pfad zurück.
export async function speichereOrdner(nl, dateien) {
  const t = T();
  if (!kannSpeichern()) {
    // Browser: einzeln herunterladen
    for (const d of dateien) {
      const blob = new Blob([d.inhalt], { type: d.name.endsWith(".docx") ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = d.name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    return "Downloads";
  }
  const basis = await t.dialog.open({ directory: true, title: "Wo soll der Newsletter-Ordner gespeichert werden?" });
  if (!basis) return null;
  const sep = basis.includes("\\") ? "\\" : "/";
  const ziel = basis + sep + ordnerName(nl);
  await t.fs.mkdir(ziel, { recursive: true });
  for (const d of dateien) {
    const pfad = ziel + sep + d.name;
    if (typeof d.inhalt === "string") await t.fs.writeTextFile(pfad, d.inhalt);
    else await t.fs.writeFile(pfad, d.inhalt);
  }
  return ziel;
}
