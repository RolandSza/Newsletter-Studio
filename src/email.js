// Europack Newsletter Studio – E-Mail-Generator
// Baut den Newsletter exakt nach der freigegebenen Vorlage (Weihnachten/Betriebsurlaub 2026).
// Header, Footer, Farben, Schriften und Abstände sind fix. Nur die Bausteine in der Karte sind frei.

export const FIRMA = {
  name: "EP Verpackungs GmbH",
  adresse: "Linzerstraße 30a · 4650 Edt bei Lambach · Österreich",
  telefon: "+43 7245 21591",
  telefonLink: "tel:+43724521591",
  email: "office@europack.at",
  shop: "https://www.europack-world.com/",
  kataloge: "https://www.europack-world.com/Medien/Kataloge/",
  impressum: "https://www.europack-world.com/Informationen/Impressum/",
  datenschutz: "https://www.europack-world.com/Informationen/Datenschutz/",
  abmelden: "mailto:office@europack.at?subject=Newsletter%20abmelden",
  logo: "https://www.europack-world.com/media/b5/7f/8c/1797262969/finale%20logo.png?ts=1797262983",
  bewertung: "https://maps.google.com/?cid=13828383513415045324",
};
const MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

const F = "FONT-FAMILY: Arial,Helvetica,sans-serif";
const SERIF = "FONT-FAMILY: Georgia,'Times New Roman',serif";

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Text mit **fett**, Gedankenstrichen und geschützten Leerzeichen bei "ab 50 Stück" usw.
export function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong style="COLOR: #2b2b2b">$1</strong>')
    .replace(/ – /g, " &#8211; ")
    .replace(/(\d)–(\d)/g, "$1&#8211;$2")
    .replace(/(\d)[ \u00a0](Stück|Wochen)/g, "$1&nbsp;$2")
    .replace(/\bca\. (\d)/g, "ca.&nbsp;$1")
    .replace(/\u00a0/g, "&nbsp;");
}

export function absaetze(text) {
  return String(text ?? "")
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean);
}

const p16 = (t, mb = 16) =>
  `<p style="FONT-SIZE: 16px; ${F}; COLOR: #3d3d3d; MARGIN: 0px 0px ${mb}px; LINE-HEIGHT: 27px">${inline(t).replace(/\n/g, "<br>")}</p>`;

function row(inner, pad = "PADDING-BOTTOM: 6px; PADDING-TOP: 10px") {
  return `              <tr>
                <td class="p" style="${pad}; PADDING-LEFT: 48px; PADDING-RIGHT: 48px">
${inner}
                </td>
              </tr>`;
}

// ---------- Bausteine ----------

function bFoto(b) {
  if (!b.url) return "";
  const img = `<img style="MAX-WIDTH: 552px; HEIGHT: auto; WIDTH: 100%; DISPLAY: block; border-radius: 8px 0 10px 0" alt="${esc(b.alt)}" src="${esc(b.url)}" width="552">`;
  return `              <!-- Foto -->
              <tr>
                <td class="pi" style="PADDING-BOTTOM: 0px; PADDING-TOP: 24px; PADDING-LEFT: 24px; PADDING-RIGHT: 24px">${b.link ? `<a href="${esc(b.link)}" target="_blank">${img}</a>` : img}${b.unterschrift ? `
                  <p style="FONT-SIZE: 13px; ${F}; COLOR: #8a7c6b; MARGIN: 8px 0px 0px; LINE-HEIGHT: 18px; TEXT-ALIGN: center">${inline(b.unterschrift)}</p>` : ""}</td>
              </tr>`;
}

function bFotos3(b) {
  const items = (b.items || []).filter((i) => i.url).slice(0, 3);
  if (!items.length) return "";
  const rahmen = b.rahmen ? "BORDER: #e8e2d9 1px solid; " : "";
  const w = b.rahmen ? 174 : 176;
  const gap = `<td style="WIDTH: 12px; FONT-SIZE: 1px; LINE-HEIGHT: 1px" width="12">&nbsp;</td>`;
  const cells = items
    .map((i) => {
      const img = `<img style="MAX-WIDTH: ${w}px; HEIGHT: auto; WIDTH: 100%; DISPLAY: block; ${rahmen}border-radius: 6px 0 8px 0" alt="${esc(i.alt || i.titel)}" src="${esc(i.url)}" width="${w}">`;
      return `<td class="c3" style="WIDTH: 176px" valign="top" width="176">${i.link ? `<a href="${esc(i.link)}" target="_blank">${img}</a>` : img}${
        i.titel
          ? `
                      <p style="FONT-SIZE: 13px; ${F}; COLOR: #6b6b6b; MARGIN: 8px 0px 0px; LINE-HEIGHT: 18px">${esc(i.titel)}</p>`
          : ""
      }</td>`;
    })
    .join(`\n                      ${gap}\n                      `);
  return `              <!-- Produktfotos -->
              <tr>
                <td class="pi" style="PADDING-BOTTOM: 0px; PADDING-TOP: 24px; PADDING-LEFT: 24px; PADDING-RIGHT: 24px">
                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
                    <tr>
                      ${cells}
                    </tr>
                  </table>
                </td>
              </tr>`;
}

function h1Html(text, emoji) {
  const t = String(text || "").trim();
  if (!emoji) return inline(t);
  const i = t.lastIndexOf(" ");
  const vorne = i > 0 ? inline(t.slice(0, i)) + " " : "";
  const letztes = inline(i > 0 ? t.slice(i + 1) : t);
  return `${vorne}<span style="WHITE-SPACE: nowrap">${letztes}&nbsp;<span style="FONT-SIZE: 28px; VERTICAL-ALIGN: 1px; LINE-HEIGHT: 28px">${esc(emoji)}</span></span>`;
}

function bEinleitung(b, first) {
  const parts = [];
  if (b.dachzeile)
    parts.push(
      `                  <p style="FONT-SIZE: 13px; ${F}; FONT-WEIGHT: bold; COLOR: #cf0a2c; MARGIN: 0px 0px 10px; LINE-HEIGHT: 18px">${esc(b.dachzeile)}</p>`
    );
  if (b.ueberschrift)
    parts.push(
      `                  <h1 class="h1 serif" style="FONT-SIZE: 34px; ${SERIF}; FONT-WEIGHT: normal; COLOR: #2b2b2b; MARGIN: 0px 0px 22px; LINE-HEIGHT: 41px">${h1Html(b.ueberschrift, b.emoji)}</h1>`
    );
  if (b.anrede !== false) parts.push("                  " + p16("Liebe Kundinnen und Kunden,"));
  absaetze(b.text).forEach((t) => parts.push("                  " + p16(t)));
  return `              <!-- Überschrift + Brief -->\n` + row(parts.join("\n"), `PADDING-BOTTOM: 6px; PADDING-TOP: ${first ? 34 : 30}px`);
}

function bText(b) {
  const parts = [];
  if (b.zwischentitel)
    parts.push(
      `                  <p style="FONT-SIZE: 16px; ${F}; FONT-WEIGHT: bold; COLOR: #2b2b2b; MARGIN: 0px 0px 8px; LINE-HEIGHT: 27px">${esc(b.zwischentitel)}</p>`
    );
  absaetze(b.text).forEach((t) => parts.push("                  " + p16(t)));
  if (!parts.length) return "";
  return `              <!-- Text -->\n` + row(parts.join("\n"), "PADDING-BOTTOM: 6px; PADDING-TOP: 10px");
}

function bTermine(b) {
  const rows = (b.zeilen || []).filter((z) => z.datum || z.text);
  if (!rows.length) return "";
  const html = rows
    .map((z, i) => {
      const last = i === rows.length - 1;
      const bb = last ? "BORDER-BOTTOM: #e8e2d9 1px solid; " : "";
      const col = i === 0 && b.ersteRot !== false ? "#cf0a2c" : "#2b2b2b";
      return `                    <tr>
                      <td class="stack day" style="FONT-SIZE: 16px; BORDER-TOP: #e8e2d9 1px solid; WIDTH: 210px; ${bb}FONT-WEIGHT: bold; COLOR: ${col}; PADDING-BOTTOM: 15px; PADDING-TOP: 15px; PADDING-LEFT: 0px; LINE-HEIGHT: 22px; PADDING-RIGHT: 0px" valign="top" width="210">${inline(z.datum)}</td>
                      <td class="stack desc" style="FONT-SIZE: 16px; BORDER-TOP: #e8e2d9 1px solid; ${bb}COLOR: #3d3d3d; PADDING-BOTTOM: 15px; PADDING-TOP: 15px; PADDING-LEFT: 0px; LINE-HEIGHT: 22px; PADDING-RIGHT: 0px" valign="top">${inline(z.text)}</td>
                    </tr>`;
    })
    .join("\n");
  return (
    `              <!-- Termine -->\n` +
    row(
      `                  <table role="presentation" style="${F}" cellspacing="0" cellpadding="0" width="100%" border="0">
${html}
                  </table>`
    )
  );
}

export function buttonBreite(text) {
  // grobe Breite für Outlook (VML): 9 px pro Zeichen + 64 px Innenabstand, auf 20 gerundet
  const w = String(text || "").length * 9 + 64;
  return Math.max(240, Math.ceil(w / 20) * 20);
}

function bButton(b) {
  if (!b.text || !b.link) return "";
  const vorher = absaetze(b.hinweis).map((t) => "                  " + p16(t, 22)).join("\n");
  const w = buttonBreite(b.text);
  return (
    `              <!-- Button -->\n` +
    row(
      `${vorher ? vorher + "\n" : ""}                  <!--[if mso]>
                  <v:rect xmlns:v="urn:schemas-microsoft-com:vml" href="${esc(b.link)}" style="height:48px;v-text-anchor:middle;width:${w}px;" stroke="f" fillcolor="#cf0a2c"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${esc(b.text)}</center></v:rect>
                  <![endif]--><!--[if !mso]><!--><a style="FONT-SIZE: 15px; TEXT-DECORATION: none; ${F}; BACKGROUND: #cf0a2c; FONT-WEIGHT: bold; COLOR: #ffffff; PADDING-BOTTOM: 0px; PADDING-TOP: 0px; PADDING-LEFT: 32px; DISPLAY: inline-block; LINE-HEIGHT: 48px; PADDING-RIGHT: 32px; border-radius: 6px 0 8px 0" href="${esc(b.link)}" target="_blank">${esc(b.text)}</a><!--<![endif]-->`,
      `PADDING-BOTTOM: 0px; PADDING-TOP: ${vorher ? 22 : 28}px`
    )
  );
}

function bInfobox(b) {
  if (!b.titel && !b.text && !b.kontakt) return "";
  const kontakt = b.kontakt
    ? `${b.text ? "<br>" : ""}<a style="TEXT-DECORATION: none; FONT-WEIGHT: bold; COLOR: #2b2b2b" href="${FIRMA.telefonLink}">${FIRMA.telefon}</a> &nbsp;oder&nbsp; <a style="TEXT-DECORATION: underline; COLOR: #cf0a2c" href="mailto:${FIRMA.email}">${FIRMA.email}</a>`
    : "";
  return (
    `              <!-- Infobox -->\n` +
    row(
      `                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
                    <tr>
                      <td style="${F}; BACKGROUND: #f8f5f0; PADDING-BOTTOM: 20px; PADDING-TOP: 20px; PADDING-LEFT: 24px; PADDING-RIGHT: 24px; border-radius: 8px 0 10px 0">
                        ${b.titel ? `<p style="FONT-SIZE: 15px; FONT-WEIGHT: bold; COLOR: #2b2b2b; MARGIN: 0px 0px 6px; LINE-HEIGHT: 22px">${esc(b.titel)}</p>\n                        ` : ""}<p style="FONT-SIZE: 15px; COLOR: #3d3d3d; MARGIN: 0px; LINE-HEIGHT: 24px">${inline(b.text || "")}${kontakt}</p>
                      </td>
                    </tr>
                  </table>`,
      "PADDING-BOTTOM: 0px; PADDING-TOP: 32px"
    )
  );
}

function bGruss(b) {
  const dank = absaetze(b.dank).map((t) => "                  " + p16(t, 18)).join("\n");
  return (
    `              <!-- Gruß -->\n` +
    row(
      `${dank ? dank + "\n" : ""}                  <p style="FONT-SIZE: 16px; ${F}; COLOR: #3d3d3d; MARGIN: 0px 0px 4px; LINE-HEIGHT: 24px">Herzliche Grüße aus Edt bei Lambach</p>
                  <p class="serif" style="FONT-SIZE: 21px; ${SERIF}; COLOR: #2b2b2b; FONT-STYLE: italic; MARGIN: 0px; LINE-HEIGHT: 28px">Ihr Europack-Team</p>`,
      "PADDING-BOTTOM: 38px; PADDING-TOP: 30px"
    )
  );
}

function bPs(b) {
  if (!b.text) return "";
  let t = inline(b.text);
  if (b.linkwort && b.link) {
    const w = esc(b.linkwort);
    const a = `<a style="COLOR: #cf0a2c" href="${esc(b.link)}" target="_blank">${w}</a>`;
    t = t.includes(w) ? t.replace(w, a) : t + " " + a;
  }
  return (
    `              <!-- PS -->\n` +
    row(
      `                  <p style="FONT-SIZE: 14px; BORDER-TOP: #e8e2d9 1px solid; ${F}; COLOR: #6b6b6b; PADDING-TOP: 20px; MARGIN: 0px; LINE-HEIGHT: 22px"><strong style="COLOR: #2b2b2b">PS:</strong> ${t}</p>`,
      "PADDING-BOTTOM: 34px; PADDING-TOP: 0px"
    )
  );
}

function bProdukt(b) {
  if (!b.titel && !b.url) return "";
  const rahmen = b.rahmen ? "BORDER: #e8e2d9 1px solid; " : "";
  const img = b.url ? `<img style="MAX-WIDTH: 180px; HEIGHT: auto; WIDTH: 100%; DISPLAY: block; ${rahmen}border-radius: 6px 0 8px 0" alt="${esc(b.alt || b.titel)}" src="${esc(b.url)}" width="180">` : "";
  const bild = img ? (b.link ? `<a href="${esc(b.link)}" target="_blank">${img}</a>` : img) : "";
  const link = b.link && b.linktext ? `\n                        <p style="FONT-SIZE: 15px; ${F}; MARGIN: 0px; LINE-HEIGHT: 22px"><a style="COLOR: #cf0a2c; FONT-WEIGHT: bold; TEXT-DECORATION: underline" href="${esc(b.link)}" target="_blank">${esc(b.linktext)}</a></p>` : "";
  const text = absaetze(b.text).map((t) => `\n                        <p style="FONT-SIZE: 15px; ${F}; COLOR: #3d3d3d; MARGIN: 0px 0px 12px; LINE-HEIGHT: 24px">${inline(t).replace(/\n/g, "<br>")}</p>`).join("");
  const rechts = `${b.titel ? `\n                        <p style="FONT-SIZE: 18px; ${SERIF}; COLOR: #2b2b2b; MARGIN: 0px 0px 8px; LINE-HEIGHT: 24px" class="serif">${inline(b.titel)}</p>` : ""}${text}${link}`;
  // Bild rechts: per dir="rtl" – im Code steht das Bild trotzdem zuerst, damit es am Handy oben bleibt
  const r = b.seite === "rechts" && bild;
  return (
    `              <!-- Produkt -->\n` +
    row(
      `                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0"${r ? ' dir="rtl"' : ""}>
                    <tr>
                      ${bild ? `<td class="stack pimg" style="WIDTH: 180px; ${r ? "PADDING-LEFT: 22px" : "PADDING-RIGHT: 22px"}" valign="top" width="180"${r ? ' dir="ltr"' : ""}>${bild}</td>
                      ` : ""}<td class="stack" valign="top"${r ? ' dir="ltr"' : ""}>${rechts}
                      </td>
                    </tr>
                  </table>`,
      "PADDING-BOTTOM: 6px; PADDING-TOP: 24px"
    )
  );
}

function bVorteile(b) {
  const punkte = (b.punkte || []).map((t) => String(t || "").trim()).filter(Boolean);
  if (!punkte.length) return "";
  const titel = b.titel ? `                  <p style="FONT-SIZE: 16px; ${F}; FONT-WEIGHT: bold; COLOR: #2b2b2b; MARGIN: 0px 0px 8px; LINE-HEIGHT: 27px">${esc(b.titel)}</p>\n` : "";
  const zeilen = punkte
    .map(
      (t) => `                    <tr>
                      <td style="FONT-SIZE: 16px; ${F}; FONT-WEIGHT: bold; COLOR: #cf0a2c; WIDTH: 26px; PADDING-BOTTOM: 8px; LINE-HEIGHT: 24px" valign="top" width="26">&#10003;</td>
                      <td style="FONT-SIZE: 16px; ${F}; COLOR: #3d3d3d; PADDING-BOTTOM: 8px; LINE-HEIGHT: 24px" valign="top">${inline(t)}</td>
                    </tr>`
    )
    .join("\n");
  return (
    `              <!-- Vorteile -->\n` +
    row(
      `${titel}                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
${zeilen}
                  </table>`,
      "PADDING-BOTTOM: 6px; PADDING-TOP: 14px"
    )
  );
}

function bHinweis(b) {
  if (!b.titel && !b.text) return "";
  return (
    `              <!-- Hinweis -->\n` +
    row(
      `                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
                    <tr>
                      <td style="${F}; BORDER-LEFT: #cf0a2c 4px solid; BACKGROUND: #f8f5f0; PADDING-BOTTOM: 18px; PADDING-TOP: 18px; PADDING-LEFT: 20px; PADDING-RIGHT: 22px; border-radius: 0 0 10px 0">
                        ${b.titel ? `<p style="FONT-SIZE: 16px; FONT-WEIGHT: bold; COLOR: #cf0a2c; MARGIN: 0px 0px 6px; LINE-HEIGHT: 23px">${inline(b.titel)}</p>\n                        ` : ""}${absaetze(b.text).map((t) => `<p style="FONT-SIZE: 15px; COLOR: #3d3d3d; MARGIN: 0px; LINE-HEIGHT: 24px">${inline(t).replace(/\n/g, "<br>")}</p>`).join('\n                        ')}
                      </td>
                    </tr>
                  </table>`,
      "PADDING-BOTTOM: 6px; PADDING-TOP: 24px"
    )
  );
}

function bZitat(b) {
  if (!b.text) return "";
  return (
    `              <!-- Kundenstimme -->\n` +
    row(
      `                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
                    <tr>
                      <td style="BORDER-LEFT: #e8e2d9 3px solid; PADDING-LEFT: 20px; PADDING-TOP: 2px; PADDING-BOTTOM: 2px">
                        <p class="serif" style="FONT-SIZE: 19px; ${SERIF}; FONT-STYLE: italic; COLOR: #2b2b2b; MARGIN: 0px 0px 8px; LINE-HEIGHT: 28px">&#8222;${inline(b.text)}&#8220;</p>
                        ${b.name ? `<p style="FONT-SIZE: 13px; ${F}; COLOR: #8a7c6b; MARGIN: 0px; LINE-HEIGHT: 18px">${esc(b.name)}</p>` : ""}
                      </td>
                    </tr>
                  </table>`,
      "PADDING-BOTTOM: 6px; PADDING-TOP: 24px"
    )
  );
}

function bSpalten3(b) {
  const items = (b.items || []).filter((i) => i.url || i.titel || i.text).slice(0, 3);
  if (!items.length) return "";
  const gap = `<td class="c3s-gap" style="WIDTH: 12px; FONT-SIZE: 1px; LINE-HEIGHT: 1px" width="12">&nbsp;</td>`;
  const cells = items
    .map((i) => {
      const img = i.url ? `<img style="MAX-WIDTH: 176px; HEIGHT: auto; WIDTH: 100%; DISPLAY: block; border-radius: 6px 0 8px 0" alt="${esc(i.alt || i.titel)}" src="${esc(i.url)}" width="176">` : "";
      const bild = img ? (i.link ? `<a href="${esc(i.link)}" target="_blank">${img}</a>` : img) : "";
      return `<td class="c3s" style="WIDTH: 176px" valign="top" width="176">${bild}${
        i.titel ? `
                      <p style="FONT-SIZE: 15px; ${F}; FONT-WEIGHT: bold; COLOR: #2b2b2b; MARGIN: ${img ? 12 : 0}px 0px 4px; LINE-HEIGHT: 21px">${inline(i.titel)}</p>` : ""
      }${i.text ? `
                      <p style="FONT-SIZE: 14px; ${F}; COLOR: #3d3d3d; MARGIN: 0px 0px 8px; LINE-HEIGHT: 21px">${inline(i.text)}</p>` : ""}${
        i.link && i.linktext ? `
                      <p style="FONT-SIZE: 14px; ${F}; MARGIN: 0px; LINE-HEIGHT: 21px"><a style="COLOR: #cf0a2c; FONT-WEIGHT: bold; TEXT-DECORATION: underline" href="${esc(i.link)}" target="_blank">${esc(i.linktext)}</a></p>` : ""
      }</td>`;
    })
    .join(`\n                      ${gap}\n                      `);
  return `              <!-- 3 Spalten -->
              <tr>
                <td class="pi" style="PADDING-BOTTOM: 6px; PADDING-TOP: 24px; PADDING-LEFT: 24px; PADDING-RIGHT: 24px">
                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
                    <tr>
                      ${cells}
                    </tr>
                  </table>
                </td>
              </tr>`;
}

function bFarbflaeche(b) {
  if (!b.titel && !b.text) return "";
  const rot = b.farbe === "rot";
  const bg = rot ? "#cf0a2c" : "#f2eee8";
  const tf = rot ? "#ffffff" : "#2b2b2b";
  const tf2 = rot ? "#ffffff" : "#3d3d3d";
  const btnBg = rot ? "#ffffff" : "#cf0a2c";
  const btnTf = rot ? "#cf0a2c" : "#ffffff";
  const w = buttonBreite(b.buttonText);
  const knopf =
    b.buttonText && b.link
      ? `
                        <!--[if mso]>
                        <v:rect xmlns:v="urn:schemas-microsoft-com:vml" href="${esc(b.link)}" style="height:46px;v-text-anchor:middle;width:${w}px;" stroke="f" fillcolor="${btnBg}"><w:anchorlock/><center style="color:${btnTf};font-family:Arial,sans-serif;font-size:15px;font-weight:bold;">${esc(b.buttonText)}</center></v:rect>
                        <![endif]--><!--[if !mso]><!--><a style="FONT-SIZE: 15px; TEXT-DECORATION: none; ${F}; BACKGROUND: ${btnBg}; FONT-WEIGHT: bold; COLOR: ${btnTf}; DISPLAY: inline-block; LINE-HEIGHT: 46px; PADDING-LEFT: 30px; PADDING-RIGHT: 30px; border-radius: 6px 0 8px 0" href="${esc(b.link)}" target="_blank">${esc(b.buttonText)}</a><!--<![endif]-->`
      : "";
  return `              <!-- Farbfläche -->
              <tr>
                <td class="pi" style="PADDING-BOTTOM: 6px; PADDING-TOP: 28px; PADDING-LEFT: 24px; PADDING-RIGHT: 24px">
                  <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
                    <tr>
                      <td class="ff" style="BACKGROUND: ${bg}; PADDING-BOTTOM: 30px; PADDING-TOP: 30px; PADDING-LEFT: 32px; PADDING-RIGHT: 32px; border-radius: 10px 0 12px 0" align="center" bgcolor="${bg}">
                        ${b.titel ? `<h2 class="serif" style="FONT-SIZE: 26px; ${SERIF}; FONT-WEIGHT: normal; COLOR: ${tf}; MARGIN: 0px 0px 12px; LINE-HEIGHT: 32px">${inline(b.titel).replace(/COLOR: #2b2b2b/g, `COLOR: ${tf}`)}</h2>` : ""}
                        ${absaetze(b.text).map((t) => `<p style="FONT-SIZE: 16px; ${F}; COLOR: ${tf2}; MARGIN: 0px 0px 18px; LINE-HEIGHT: 26px">${inline(t).replace(/COLOR: #2b2b2b/g, `COLOR: ${tf}`)}</p>`).join("\n                        ")}${knopf}
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`;
}

function bTrenner() {
  return (
    `              <!-- Trennlinie -->\n` +
    row(`                  <div style="BORDER-TOP: #e8e2d9 1px solid; FONT-SIZE: 1px; LINE-HEIGHT: 1px; HEIGHT: 1px">&nbsp;</div>`, "PADDING-BOTTOM: 6px; PADDING-TOP: 24px")
  );
}

const RENDER = {
  foto: bFoto,
  fotos3: bFotos3,
  einleitung: bEinleitung,
  text: bText,
  termine: bTermine,
  button: bButton,
  infobox: bInfobox,
  gruss: bGruss,
  ps: bPs,
  produkt: bProdukt,
  vorteile: bVorteile,
  hinweis: bHinweis,
  zitat: bZitat,
  trenner: bTrenner,
  spalten3: bSpalten3,
  farbflaeche: bFarbflaeche,
};

// ---------- Bewertung & Fußzeile ----------
// Ohne nl.fuss: exakt die freigegebene Fußzeile. Mit nl.fuss (aus den Einstellungen der App): bearbeitbar.
function bewertungHtml(nl) {
  if (!nl.bewertung) return "";
  const link = esc(nl.bewertungLink || FIRMA.bewertung);
  return `
        <!-- Bewertung -->
        <tr>
          <td style="PADDING-BOTTOM: 0px; PADDING-TOP: 26px; PADDING-LEFT: 0px; PADDING-RIGHT: 0px" align="center">
            <table role="presentation" style="MAX-WIDTH: 420px" cellspacing="0" cellpadding="0" width="100%" border="0">
              <tr>
                <td style="BORDER: #e8e2d9 1px solid; BACKGROUND: #ffffff; PADDING-BOTTOM: 24px; PADDING-TOP: 22px; PADDING-LEFT: 24px; PADDING-RIGHT: 24px; border-radius: 10px 0 12px 0" align="center" bgcolor="#ffffff">
                  <p style="FONT-SIZE: 22px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #e0a33a; MARGIN: 0px 0px 6px; LINE-HEIGHT: 24px; letter-spacing: 4px">&#9733;&#9733;&#9733;&#9733;&#9733;</p>
                  <p class="serif" style="FONT-SIZE: 19px; FONT-FAMILY: Georgia,'Times New Roman',serif; COLOR: #2b2b2b; MARGIN: 0px 0px 6px; LINE-HEIGHT: 25px">Zufrieden mit Europack?</p>
                  <p style="FONT-SIZE: 14px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #6b6b6b; MARGIN: 0px 0px 16px; LINE-HEIGHT: 21px">Ihre Bewertung auf Google hilft anderen Betrieben bei der Wahl &#8211; und uns, noch besser zu werden.</p>
                  <!--[if mso]>
                  <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${link}" style="height:42px;v-text-anchor:middle;width:230px;" arcsize="50%" strokecolor="#2b2b2b" fillcolor="#2b2b2b"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:14px;font-weight:bold;">&#9733; Jetzt bewerten</center></v:roundrect>
                  <![endif]--><!--[if !mso]><!--><a style="FONT-SIZE: 14px; TEXT-DECORATION: none; FONT-FAMILY: Arial,Helvetica,sans-serif; BACKGROUND: #2b2b2b; FONT-WEIGHT: bold; COLOR: #ffffff; DISPLAY: inline-block; LINE-HEIGHT: 42px; PADDING-LEFT: 26px; PADDING-RIGHT: 28px; border-radius: 21px" href="${link}" target="_blank"><span style="COLOR: #e0a33a">&#9733;</span>&nbsp; Jetzt auf Google bewerten</a><!--<![endif]-->
                </td>
              </tr>
            </table>
          </td>
        </tr>`;
}
const RECHT = `<a style="TEXT-DECORATION: underline; COLOR: #9a8f82" href="https://www.europack-world.com/Informationen/Impressum/" target="_blank">Impressum</a> &nbsp;·&nbsp; <a style="TEXT-DECORATION: underline; COLOR: #9a8f82" href="https://www.europack-world.com/Informationen/Datenschutz/" target="_blank">Datenschutz</a> &nbsp;·&nbsp; <a style="TEXT-DECORATION: underline; COLOR: #9a8f82" href="mailto:office@europack.at?subject=Newsletter%20abmelden">Newsletter abbestellen</a>`;
function fussHtml(nl) {
  const f = nl.fuss;
  if (!f) {
    return `        <!-- Vertrauenszeile -->
        <tr>
          <td class="p" style="FONT-SIZE: 13px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #8a7c6b; PADDING-BOTTOM: 6px; PADDING-TOP: 22px; PADDING-LEFT: 24px; LINE-HEIGHT: 20px; PADDING-RIGHT: 24px" align="center">Verpackungen aus Oberösterreich seit 1999 &nbsp;·&nbsp; Lieferung nach Österreich und Deutschland</td>
        </tr>${bewertungHtml(nl)}
        <!-- Fußzeile -->
        <tr>
          <td class="p" style="FONT-SIZE: 12px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #9a8f82; PADDING-BOTTOM: 0px; PADDING-TOP: 10px; PADDING-LEFT: 24px; LINE-HEIGHT: 19px; PADDING-RIGHT: 24px" align="center">EP Verpackungs GmbH · Linzerstraße 30a · 4650 Edt bei Lambach · Österreich<br><a style="TEXT-DECORATION: none; COLOR: #9a8f82" href="https://www.europack-world.com/" target="_blank">www.europack-world.com</a><br><br>${RECHT}</td>
        </tr>`;
  }
  const zeile = String(f.zeile || "").trim();
  const firma = String(f.firma || "").trim();
  return `${bewertungHtml(nl)}${
    zeile
      ? `
        <!-- Zusatzzeile -->
        <tr>
          <td class="p" style="FONT-SIZE: 13px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #8a7c6b; PADDING-BOTTOM: 0px; PADDING-TOP: 24px; PADDING-LEFT: 24px; LINE-HEIGHT: 20px; PADDING-RIGHT: 24px" align="center">${inline(zeile)}</td>
        </tr>`
      : ""
  }
        <!-- Fußzeile -->
        <tr>
          <td class="p" style="FONT-SIZE: 12px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #9a8f82; PADDING-BOTTOM: 0px; PADDING-TOP: ${zeile ? 10 : 24}px; PADDING-LEFT: 24px; LINE-HEIGHT: 19px; PADDING-RIGHT: 24px" align="center">${firma ? esc(firma) + "<br>" : ""}${f.webseite !== false ? `<a style="TEXT-DECORATION: none; COLOR: #9a8f82" href="https://www.europack-world.com/" target="_blank">www.europack-world.com</a><br>` : ""}<br>${RECHT}</td>
        </tr>`;
}

export function buildEmail(nl, opt = {}) {
  const bl = (nl.bausteine || []).filter((b) => b.aktiv !== false);
  const body = bl
    .map((b, i) => {
      let html;
      if (b.typ === "einleitung") {
        // Nach großem Foto (oder ganz oben) 34px wie in der Vorlage, nach der Fotoreihe 30px.
        const vorher = i > 0 ? bl[i - 1].typ : "";
        html = bEinleitung(b, vorher !== "fotos3");
      } else html = RENDER[b.typ] ? RENDER[b.typ](b) : "";
      // Nur in der Vorschau: Markierung, damit ein Klick den passenden Baustein öffnet
      if (opt.vorschau && html) html = html.replace("<td ", `<td data-bid="${b.id}" `);
      return html;
    })
    .filter(Boolean)
    .join("\n");

  const titel = `${nl.titel || nl.betreff || "Newsletter"} – Europack`;
  const pre = esc(nl.preheader || "").replace(/–/g, "&#8211;");
  const braucht3 = bl.some((b) => b.typ === "fotos3");
  const brauchtProdukt = bl.some((b) => b.typ === "produkt" && b.url);
  const brauchtSpalten = bl.some((b) => b.typ === "spalten3");
  const brauchtFarbe = bl.some((b) => b.typ === "farbflaeche");
  // Kopf: Standard oder Banner (für Events); oben optional „Im Browser ansehen“; unten optional Google-Bewertung
  const banner = nl.kopf?.art === "banner" && nl.kopf.url;
  const webLink = nl.webversion && nl.webLink ? nl.webLink : "";
  const monat = nl.versand ? `${MONATE[Number(nl.versand.slice(5, 7)) - 1]} ${nl.versand.slice(0, 4)}` : "";

  return `<html lang="de" xmlns:v="urn:schemas-microsoft-com:vml">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<!--[if mso]><style>table,td{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0;} td,a,p,span{font-family:Arial,Helvetica,sans-serif !important;} .serif{font-family:Georgia,'Times New Roman',serif !important;} .cond{font-family:'Arial Narrow',Arial,sans-serif !important;}</style><![endif]-->
<style>
  body{margin:0;padding:0;background:#f2eee8;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;}
  h1 img{display:inline !important;width:auto !important;height:28px !important;vertical-align:-3px !important;}
  a{color:#cf0a2c;}
  @media only screen and (max-width:620px){
    .w{width:100% !important;}
    .p{padding-left:24px !important;padding-right:24px !important;}
    .pi{padding-left:16px !important;padding-right:16px !important;}
    .h1{font-size:29px !important;line-height:35px !important;}
    .stack{display:block !important;width:100% !important;}
    .day{padding-bottom:0 !important;border-bottom:0 !important;}
    .desc{border-top:0 !important;padding-top:4px !important;}${braucht3 ? "\n    .c3{width:31% !important;}" : ""}${brauchtProdukt ? "\n    .pimg{padding-right:0 !important;padding-left:0 !important;padding-bottom:14px !important;}" : ""}${brauchtSpalten ? "\n    .c3s{display:block !important;width:100% !important;padding-bottom:22px !important;}\n    .c3s img{width:100% !important;max-width:240px !important;}\n    .c3s-gap{display:none !important;}" : ""}${brauchtFarbe ? "\n    .ff{padding-left:22px !important;padding-right:22px !important;}" : ""}
  }
</style>
<title>${esc(titel)}</title>
</head>
<body style="BACKGROUND: #f2eee8; PADDING-BOTTOM: 0px; PADDING-TOP: 0px; PADDING-LEFT: 0px; MARGIN: 0px; PADDING-RIGHT: 0px">
<div style="FONT-SIZE: 1px; OVERFLOW: hidden; COLOR: #f2eee8; DISPLAY: none; LINE-HEIGHT: 1px; MAX-HEIGHT: 0px; opacity: 0; mso-hide: all">${pre}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847; </div>
<table role="presentation" style="BACKGROUND: #f2eee8" cellspacing="0" cellpadding="0" width="100%" border="0">
  <tr>
    <td style="PADDING-BOTTOM: 36px; PADDING-TOP: 32px; PADDING-LEFT: 10px; PADDING-RIGHT: 10px" align="center">
      <table role="presentation" class="w" style="MAX-WIDTH: 600px; WIDTH: 600px" cellspacing="0" cellpadding="0" width="600" border="0">${
        webLink
          ? `
        <!-- Web-Version -->
        <tr>
          <td style="PADDING-BOTTOM: 14px; PADDING-TOP: 0px; PADDING-LEFT: 8px; PADDING-RIGHT: 8px">
            <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
              <tr>
                <td style="FONT-SIZE: 12px; FONT-FAMILY: Arial,Helvetica,sans-serif; COLOR: #9a8f82; LINE-HEIGHT: 18px" valign="middle">${monat ? `Newsletter ${esc(monat)}` : "Europack-Newsletter"}</td>
                <td style="FONT-SIZE: 12px; FONT-FAMILY: Arial,Helvetica,sans-serif; LINE-HEIGHT: 18px" valign="middle" align="right"><a style="COLOR: #8a7c6b; TEXT-DECORATION: none; BORDER-BOTTOM: #cfc5b6 1px solid" href="${esc(webLink)}" target="_blank">Im Browser ansehen&nbsp;&#8250;</a></td>
              </tr>
            </table>
          </td>
        </tr>`
          : ""
      }
        <!-- Kopf (auf dem warmen Hintergrund) -->
        <tr>
          <td class="p" style="PADDING-BOTTOM: 18px; PADDING-TOP: 0px; PADDING-LEFT: 8px; PADDING-RIGHT: 8px">
            <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">
              <tr>
                <td style="WIDTH: 50%" valign="middle"><a href="https://www.europack-world.com/" target="_blank"><img style="HEIGHT: 60px; WIDTH: 88px; DISPLAY: block" alt="Europack" src="${FIRMA.logo}" width="88" height="60"></a></td>
                <td class="cond" style="FONT-FAMILY: 'HelveticaNeue-CondensedBold','Helvetica Neue Condensed Bold','Arial Narrow',Arial,Helvetica,sans-serif; FONT-WEIGHT: bold; WIDTH: 50%; COLOR: #8a7c6b; TEXT-ALIGN: right; mso-line-height-rule: exactly" valign="middle" align="right">
                  <div class="cond" style="FONT-SIZE: 20px; LINE-HEIGHT: 19px; letter-spacing: 0.5px">IDEEN</div>
                  <div class="cond" style="FONT-SIZE: 30px; LINE-HEIGHT: 28px">GUT</div>
                  <div class="cond" style="FONT-SIZE: 13px; LINE-HEIGHT: 15px">VERPACKT</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Karte -->
        <tr>
          <td style="BORDER-TOP: #cf0a2c 4px solid; BACKGROUND: #ffffff; border-radius: 10px 0 12px 0">
            <table role="presentation" cellspacing="0" cellpadding="0" width="100%" border="0">${
              banner
                ? `
              <!-- Banner -->
              <tr>
                <td style="PADDING-BOTTOM: 0px; PADDING-TOP: 0px; PADDING-LEFT: 0px; PADDING-RIGHT: 0px; LINE-HEIGHT: 0px; FONT-SIZE: 0px">${nl.kopf.link ? `<a href="${esc(nl.kopf.link)}" target="_blank">` : ""}<img style="MAX-WIDTH: 600px; HEIGHT: auto; WIDTH: 100%; DISPLAY: block; border-radius: 8px 0 0 0" alt="${esc(nl.kopf.alt)}" src="${esc(nl.kopf.url)}" width="600">${nl.kopf.link ? "</a>" : ""}</td>
              </tr>`
                : ""
            }
${body}
            </table>
          </td>
        </tr>
${fussHtml(nl)}
      </table>
    </td>
  </tr>
</table>
</body>
</html>
`;
}

// ---------- Textversion ----------

const plain = (s) => String(s ?? "").replace(/\*\*(.+?)\*\*/g, "$1");

export function buildText(nl) {
  const L = ["EUROPACK – Ideen gut verpackt", ""];
  if (nl.webversion && nl.webLink) L.push(`Im Browser ansehen: ${nl.webLink}`, "");
  for (const b of (nl.bausteine || []).filter((x) => x.aktiv !== false)) {
    if (b.typ === "einleitung") {
      if (b.dachzeile) L.push(b.dachzeile.toUpperCase());
      if (b.ueberschrift) L.push(plain(b.ueberschrift), "");
      if (b.anrede !== false) L.push("Liebe Kundinnen und Kunden,", "");
      absaetze(b.text).forEach((t) => L.push(plain(t), ""));
    } else if (b.typ === "text") {
      if (b.zwischentitel) L.push(b.zwischentitel);
      absaetze(b.text).forEach((t) => L.push(plain(t), ""));
    } else if (b.typ === "termine") {
      (b.zeilen || []).filter((z) => z.datum || z.text).forEach((z) => L.push(`${plain(z.datum)} – ${plain(z.text)}`));
      L.push("");
    } else if (b.typ === "button" && b.text && b.link) {
      absaetze(b.hinweis).forEach((t) => L.push(plain(t), ""));
      L.push(`${b.text}: ${b.link}`, "");
    } else if (b.typ === "infobox") {
      if (b.titel) L.push(b.titel);
      const k = b.kontakt ? `${b.text ? " " : ""}${FIRMA.telefon} oder ${FIRMA.email}` : "";
      if (b.text || k) L.push(plain(b.text || "") + k);
      L.push("");
    } else if (b.typ === "gruss") {
      absaetze(b.dank).forEach((t) => L.push(plain(t), ""));
      L.push("Herzliche Grüße aus Edt bei Lambach", "Ihr Europack-Team", "");
    } else if (b.typ === "ps" && b.text) {
      L.push(`PS: ${plain(b.text)}${b.link ? ": " + b.link : ""}`, "");
    } else if (b.typ === "produkt") {
      if (b.titel) L.push(plain(b.titel));
      absaetze(b.text).forEach((t) => L.push(plain(t)));
      if (b.link) L.push(`${b.linktext || "Zum Produkt"}: ${b.link}`);
      L.push("");
    } else if (b.typ === "vorteile") {
      if (b.titel) L.push(b.titel);
      (b.punkte || []).filter(Boolean).forEach((t) => L.push(`✓ ${plain(t)}`));
      L.push("");
    } else if (b.typ === "hinweis") {
      if (b.titel) L.push(plain(b.titel).toUpperCase());
      absaetze(b.text).forEach((t) => L.push(plain(t)));
      L.push("");
    } else if (b.typ === "zitat" && b.text) {
      L.push(`„${plain(b.text)}“${b.name ? " – " + b.name : ""}`, "");
    } else if (b.typ === "spalten3") {
      (b.items || []).filter((i) => i.titel || i.text).forEach((i) => L.push(`${plain(i.titel || "")}${i.text ? (i.titel ? ": " : "") + plain(i.text) : ""}${i.link ? " – " + i.link : ""}`));
      L.push("");
    } else if (b.typ === "farbflaeche") {
      if (b.titel) L.push(plain(b.titel).toUpperCase());
      absaetze(b.text).forEach((t) => L.push(plain(t)));
      if (b.buttonText && b.link) L.push(`${b.buttonText}: ${b.link}`);
      L.push("");
    } else if (b.typ === "foto" && b.unterschrift) {
      L.push(plain(b.unterschrift), "");
    } else if (b.typ === "trenner") {
      L.push("---", "");
    } else if (b.typ === "fotos3") {
      // Bilder erscheinen in der Textversion nicht
    }
  }
  const f = nl.fuss;
  L.push(
    "---",
    ...(f ? (f.zeile ? [f.zeile] : []) : ["Verpackungen aus Oberösterreich seit 1999 · Lieferung nach Österreich und Deutschland"]),
    ...(f ? (f.firma ? [f.firma] : []) : ["EP Verpackungs GmbH · Linzerstraße 30a · 4650 Edt bei Lambach · Österreich"]),
    ...(!f || f.webseite !== false ? ["www.europack-world.com"] : []),
    ...(nl.bewertung ? ["", `Zufrieden mit uns? Bewerten Sie Europack auf Google: ${nl.bewertungLink || FIRMA.bewertung}`] : []),
    "",
    `Impressum: ${FIRMA.impressum}`,
    `Datenschutz: ${FIRMA.datenschutz}`,
    `Newsletter abbestellen: ${FIRMA.abmelden}`
  );
  return L.join("\n").replace(/\n{3,}/g, "\n\n");
}

// ---------- GA-Tags ----------

export function slug(s) {
  return String(s || "")
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
    .replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export function gaTags(nl) {
  const d = nl.versand || "";
  return {
    quelle: "newsletter",
    medium: "email",
    kampagne: `${d}${d ? "_" : ""}${slug(nl.thema || nl.titel || "Newsletter")}`,
  };
}
