import { buildEmail, buildText, gaTags, esc } from "./email.js";
import { runChecks, pruefeBilder } from "./checks.js";
import { BAUSTEINE, VORLAGEN, neuerBaustein } from "./vorlagen.js";
import * as KI from "./gemini.js";
import { vonShopLink, alleBilder, bildMerken, bildVergessen, eigeneBilder, inApp } from "./produkt.js";
import { paketDateien, speichereOrdner, blogHtml, kannSpeichern } from "./export.js";
import { PLAN_2027, STREAMS } from "./plan2027.js";

const KEY = "ep_studio_v1";
const KEY_VERLAUF = "ep_verlauf_v1";
const KEY_PLAN = "ep_plan_v1";
const STATUS = ["In Arbeit", "Zur Freigabe", "Freigegeben", "Versendet"];
const STATUS_KLASSE = { "In Arbeit": "s-arbeit", "Zur Freigabe": "s-freigabe", Freigegeben: "s-frei", Versendet: "s-versendet" };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const T = window.__TAURI__;
const MAC = /Mac/i.test(navigator.platform);

// ============================================================ Daten
const lesen = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};
let db = laden();
let offen = new Set();
function laden() {
  const d = lesen(KEY, null);
  if (d && Array.isArray(d.newsletter)) return d;
  const start = ausVorlage("branche");
  return { newsletter: [start], aktiv: start.id };
}
let speicherTimer;
function speichern() {
  $("#save-state").textContent = "Speichert …";
  clearTimeout(speicherTimer);
  speicherTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
      $("#save-state").textContent = "Gespeichert";
    } catch (e) {
      $("#save-state").textContent = "Speichern fehlgeschlagen";
    }
  }, 300);
}
function neueId(p) {
  return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function ausVorlage(id) {
  const v = VORLAGEN.find((x) => x.id === id) || VORLAGEN[0];
  const nl = v.erstelle();
  return {
    id: neueId("n"),
    titel: nl.titel || "Neuer Newsletter",
    thema: nl.thema || "",
    versand: nl.versand || "",
    zielgruppe: nl.zielgruppe || "Alle Kunden",
    status: "In Arbeit",
    betreff: nl.betreff || "",
    preheader: nl.preheader || "",
    notiz: "",
    bausteine: nl.bausteine,
    geaendert: Date.now(),
  };
}
const aktiv = () => db.newsletter.find((n) => n.id === db.aktiv) || db.newsletter[0];
const KEY_STREAMS = "ep_streams_v1";
const plan = () => lesen(KEY_PLAN, null) || PLAN_2027;
const streams = () => ({ ...STREAMS, ...lesen(KEY_STREAMS, {}) });

// ============================================================ Rückgängig & Verlauf
const hist = {};
let eingabeLaeuft = null;
const H = (id) => (hist[id] ||= { undo: [], redo: [] });
function merkeVorher() {
  const n = aktiv();
  const h = H(n.id);
  h.undo.push(JSON.stringify(n));
  if (h.undo.length > 80) h.undo.shift();
  h.redo = [];
  undoKnoepfe();
}
function eingabeMerken() {
  if (!eingabeLaeuft) merkeVorher();
  clearTimeout(eingabeLaeuft);
  eingabeLaeuft = setTimeout(() => (eingabeLaeuft = null), 1200);
}
function zurueck(richtung) {
  const n = aktiv();
  const h = H(n.id);
  const von = richtung === "undo" ? h.undo : h.redo;
  const nach = richtung === "undo" ? h.redo : h.undo;
  if (!von.length) return;
  nach.push(JSON.stringify(n));
  const alt = JSON.parse(von.pop());
  Object.keys(n).forEach((k) => delete n[k]);
  Object.assign(n, alt);
  speichern();
  alles();
  toast(richtung === "undo" ? "Rückgängig gemacht" : "Wiederhergestellt");
}
function undoKnoepfe() {
  const h = H(aktiv().id);
  const u = $("#btn-undo"), r = $("#btn-redo");
  if (u) u.disabled = !h.undo.length;
  if (r) r.disabled = !h.redo.length;
}
const verlauf = () => lesen(KEY_VERLAUF, {});
function standSichern(grund, n = aktiv()) {
  const v = verlauf();
  const liste = (v[n.id] ||= []);
  const json = JSON.stringify(n);
  if (liste[0]?.json === json) return;
  liste.unshift({ zeit: Date.now(), grund, json });
  v[n.id] = liste.slice(0, 30);
  try {
    localStorage.setItem(KEY_VERLAUF, JSON.stringify(v));
  } catch (e) {}
}
let letzterAutoStand = Date.now();
function autoStand() {
  if (Date.now() - letzterAutoStand > 5 * 60 * 1000) {
    standSichern("Automatisch");
    letzterAutoStand = Date.now();
  }
}

// ============================================================ Hilfen
function toast(msg, lang) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), lang ? 4500 : 2300);
}
async function kopieren(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(msg);
}
function modal(titel, html, breit) {
  $("#modal-titel").textContent = titel;
  $("#modal-body").innerHTML = html;
  $("#modal-body").onclick = null;
  $(".modal-box").classList.toggle("breit", !!breit);
  $("#modal").hidden = false;
}
const modalZu = () => ($("#modal").hidden = true);
$("#modal-x").onclick = modalZu;
$("#modal").onclick = (e) => e.target.id === "modal" && modalZu();
function frage(text, ja = "Ja", nein = "Abbrechen") {
  return new Promise((resolve) => {
    modal("Bitte bestätigen", `<p style="margin-top:0;white-space:pre-line">${esc(text)}</p><div class="row-btns"><button class="btn btn-primary" id="f-ja">${esc(ja)}</button><button class="btn" id="f-nein">${esc(nein)}</button></div>`);
    $("#f-ja").onclick = () => (modalZu(), resolve(true));
    $("#f-nein").onclick = () => (modalZu(), resolve(false));
  });
}
const laedt = (text = "Gemini denkt nach …") => `<div class="laedt"><span class="spinner"></span>${esc(text)}</div>`;
function datumText(iso) {
  if (!iso) return "";
  const [j, m, d] = iso.split("-").map(Number);
  const dt = new Date(j, m - 1, d);
  return ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dt.getDay()] + ", " + String(d).padStart(2, "0") + "." + String(m).padStart(2, "0") + "." + j;
}
const heuteIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const tageBis = (iso) => Math.round((new Date(iso + "T12:00") - new Date(heuteIso() + "T12:00")) / 864e5);
function kiNoetig() {
  if (KI.istBereit()) return true;
  modal(
    "KI-Hilfe einrichten",
    `<p style="margin-top:0">Für die KI-Hilfe braucht das Studio einmalig Ihren <strong>Gemini-Schlüssel</strong>. Er wird nur auf diesem Computer gespeichert.</p><button class="btn btn-primary" id="zu-einst">Zu den Einstellungen</button>`
  );
  $("#zu-einst").onclick = () => (modalZu(), zeigeTab("einstellungen"));
  return false;
}

// ============================================================ Tabs
function zeigeTab(name) {
  $$(".tab").forEach((x) => x.classList.toggle("active", x.dataset.view === name));
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  if (name === "plan") renderPlan();
  if (name === "bilder") renderBilder();
  if (name === "einstellungen") renderEinstellungen();
}
$$(".tab").forEach((t) => (t.onclick = () => zeigeTab(t.dataset.view)));

// ============================================================ Liste
function renderListe() {
  const q = ($("#suche").value || "").toLowerCase();
  const items = db.newsletter
    .filter((n) => !q || (n.titel + " " + n.betreff + " " + n.zielgruppe).toLowerCase().includes(q))
    .sort((a, b) => (a.versand || "9").localeCompare(b.versand || "9"));
  $("#nl-liste").innerHTML =
    items
      .map(
        (n) => `<div class="nl-item ${n.id === db.aktiv ? "active" : ""}" data-id="${n.id}">
        <div class="nl-titel">${esc(n.titel)}</div>
        <div class="nl-meta"><span>${n.versand ? datumText(n.versand) : "ohne Datum"}</span><span class="status ${STATUS_KLASSE[n.status] || ""}">${esc(n.status)}</span></div>
      </div>`
      )
      .join("") || `<p class="muted">Nichts gefunden.</p>`;
}
$("#nl-liste").onclick = (e) => {
  const it = e.target.closest(".nl-item");
  if (!it) return;
  db.aktiv = it.dataset.id;
  offen.clear();
  speichern();
  alles();
};
$("#suche").oninput = renderListe;
$("#btn-neu").onclick = () => {
  modal(
    "Neuer Newsletter",
    `<p class="muted" style="margin-top:0">Womit möchten Sie starten? Alles lässt sich danach frei ändern. Newsletter aus dem Jahresplan legen Sie am besten im Tab „Jahresplan“ an.</p>
     <div class="vorlagen">${VORLAGEN.map((v) => `<button class="vorlage" data-v="${v.id}"><strong>${esc(v.name)}</strong><span>${esc(v.beschreibung)}</span></button>`).join("")}</div>`
  );
  $("#modal-body").onclick = (e) => {
    const b = e.target.closest(".vorlage");
    if (!b) return;
    const nl = ausVorlage(b.dataset.v);
    db.newsletter.push(nl);
    db.aktiv = nl.id;
    offen = new Set();
    speichern();
    modalZu();
    alles();
    toast("Newsletter angelegt");
  };
};

// ============================================================ Editor
function feld(label, pfad, wert, opt = {}) {
  const typ = opt.typ || "text";
  const len = String(wert || "").length;
  const zaehler = opt.max ? `<span class="zaehler ${len > opt.max || (opt.min && len && len < opt.min) ? "zu-lang" : ""}" data-z="${pfad}" data-max="${opt.max}" data-min="${opt.min || 0}">${len} / ${opt.max}</span>` : "";
  const ki = opt.ki ? `<button class="ki-btn" data-ki="${opt.ki}" data-pfad="${pfad}" title="KI-Hilfe">✦ ${esc(opt.kiText || "KI")}</button>` : "";
  const ctl =
    typ === "textarea"
      ? `<textarea data-p="${pfad}" rows="${opt.rows || 4}" placeholder="${esc(opt.ph || "")}">${esc(wert)}</textarea>`
      : typ === "select"
      ? `<select data-p="${pfad}">${opt.optionen.map((o) => `<option ${o === wert ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : `<input type="${typ}" data-p="${pfad}" value="${esc(wert)}" placeholder="${esc(opt.ph || "")}">`;
  return `<div class="feld"><label><span>${label}</span><span class="label-rechts">${zaehler}${ki}</span></label>${ctl}${opt.hilfe ? `<span class="hilfe">${opt.hilfe}</span>` : ""}</div>`;
}
const check = (label, pfad, wert) => `<label class="check"><input type="checkbox" data-p="${pfad}" ${wert ? "checked" : ""}> ${label}</label>`;
const umformMenu = (pfad) =>
  `<div class="ki-leiste"><span class="muted">✦ KI:</span>${Object.entries(KI.UMFORMULIEREN)
    .map(([k, v]) => `<button class="chip" data-umform="${k}" data-pfad="${pfad}">${v}</button>`)
    .join("")}</div>`;

function kurzInfo(b) {
  const t =
    b.typ === "einleitung" ? b.ueberschrift :
    b.typ === "text" ? b.zwischentitel || b.text :
    b.typ === "button" ? b.text :
    b.typ === "infobox" ? b.titel :
    b.typ === "termine" ? (b.zeilen || []).map((z) => z.datum).filter(Boolean).join(" · ") :
    b.typ === "fotos3" ? (b.items || []).map((i) => i.titel).filter(Boolean).join(" · ") :
    b.typ === "foto" ? b.alt :
    b.typ === "ps" ? b.text : "";
  return t ? esc(String(t).slice(0, 46)) : "";
}

function fotoItem(it, P, nr, gross) {
  return `<div class="foto-item">
    <div class="foto-thumb" style="background-image:url('${esc(it.url)}')"></div>
    <div>
      <div class="shoplink">
        <input data-shoplink="${P}" placeholder="Shop-Link einfügen (Produkt oder Kategorie) …">
        <button class="btn btn-klein" data-act="shop-holen" data-pfad="${P}" data-gross="${gross ? 1 : ""}">Holen</button>
        <button class="btn btn-klein" data-act="bibliothek" data-pfad="${P}" data-gross="${gross ? 1 : ""}">Bibliothek</button>
      </div>
      ${feld(`${nr ? `Foto ${nr} – ` : ""}Bild-Adresse`, P + "url", it.url, { ph: "https://www.europack-world.com/…" })}
      <div class="zwei">${feld(gross ? "Alt-Text" : "Beschriftung", gross ? P + "alt" : P + "titel", gross ? it.alt : it.titel)}${gross ? feld("Link beim Klick", P + "link", it.link) : feld("Alt-Text", P + "alt", it.alt)}</div>
      ${gross ? "" : feld("Link beim Klick", P + "link", it.link)}
    </div>
  </div>`;
}

function bausteinBody(b, i) {
  const P = `b.${i}.`;
  switch (b.typ) {
    case "einleitung":
      return (
        `<div class="ki-box"><button class="btn btn-ki" data-act="ki-stichpunkte" data-i="${i}">✦ Text aus Stichpunkten schreiben</button><span class="hilfe">Gemini schreibt Dachzeile, Überschrift und Brief im Europack-Ton.</span></div>` +
        feld("Dachzeile (klein, rot)", P + "dachzeile", b.dachzeile, { ph: "z. B. Ostern 2027" }) +
        `<div class="zwei">${feld("Überschrift", P + "ueberschrift", b.ueberschrift)}${feld("Emoji am Ende (optional)", P + "emoji", b.emoji, { ph: "z. B. 🎄" })}</div>` +
        check("Anrede „Liebe Kundinnen und Kunden,“", P + "anrede", b.anrede !== false) +
        feld("Text", P + "text", b.text, { typ: "textarea", rows: 7, hilfe: "Leerzeile = neuer Absatz. **Wort** = fett." }) +
        umformMenu(P + "text")
      );
    case "text":
      return feld("Fetter Zwischentitel (optional)", P + "zwischentitel", b.zwischentitel) + feld("Text", P + "text", b.text, { typ: "textarea", rows: 5, hilfe: "Leerzeile = neuer Absatz. **Wort** = fett." }) + umformMenu(P + "text");
    case "termine":
      return (
        `<div class="hilfe" style="margin-bottom:6px">Datum mit Wochentag schreiben, z. B. „Mo, 01.02.2027“ – das Studio prüft, ob er stimmt.</div>` +
        (b.zeilen || [])
          .map(
            (z, k) => `<div class="zeile"><input data-p="${P}zeilen.${k}.datum" value="${esc(z.datum)}" placeholder="Mo, 01.02.2027"><input data-p="${P}zeilen.${k}.text" value="${esc(z.text)}" placeholder="Beschreibung"><button class="btn-text gefahr" data-act="zeile-weg" data-i="${i}" data-k="${k}" title="Zeile entfernen">✕</button></div>`
          )
          .join("") +
        `<button class="btn btn-klein" data-act="zeile-neu" data-i="${i}">+ Zeile</button>` +
        check("Erste Zeile rot hervorheben (Stichtag)", P + "ersteRot", b.ersteRot !== false)
      );
    case "button":
      return (
        feld("Text über dem Button (optional)", P + "hinweis", b.hinweis, { typ: "textarea", rows: 3 }) +
        umformMenu(P + "hinweis") +
        `<div class="zwei">${feld("Button-Text", P + "text", b.text)}${feld("Link", P + "link", b.link, { typ: "url", ph: "https://www.europack-world.com/…" })}</div>`
      );
    case "infobox":
      return feld("Frage / Titel (fett)", P + "titel", b.titel) + feld("Text", P + "text", b.text, { typ: "textarea", rows: 2 }) + check("Telefon und E-Mail anzeigen", P + "kontakt", b.kontakt);
    case "gruss":
      return feld("Dankessatz davor (optional)", P + "dank", b.dank, { typ: "textarea", rows: 3, hilfe: "„Herzliche Grüße aus Edt bei Lambach – Ihr Europack-Team“ steht immer darunter." });
    case "ps":
      return feld("PS-Text", P + "text", b.text, { typ: "textarea", rows: 2 }) + `<div class="zwei">${feld("Verlinktes Wort", P + "linkwort", b.linkwort)}${feld("Link", P + "link", b.link, { ph: "https://…" })}</div>`;
    case "foto":
      return fotoItem(b, P, 0, true);
    case "fotos3":
      return (b.items || []).map((it, k) => fotoItem(it, `${P}items.${k}.`, k + 1, false)).join("") + check("Feiner Rahmen (für Fotos mit weißem Hintergrund)", P + "rahmen", b.rahmen);
  }
  return "";
}

function renderEditor() {
  const n = aktiv();
  if (!n) return;
  const planInfo = n.planNr ? plan().find((p) => p.nr === n.planNr) : null;
  const bs = n.bausteine
    .map(
      (b, i) => `<div class="bs ${offen.has(b.id) ? "offen" : ""} ${b.aktiv === false ? "aus" : ""}" data-bid="${b.id}" data-i="${i}">
      <div class="bs-kopf" data-act="toggle" data-i="${i}">
        <span class="griff" draggable="true" data-drag="${i}" title="Ziehen zum Verschieben">⋮⋮</span>
        <span class="pfeil">▸</span>
        <span class="bs-name">${esc(BAUSTEINE[b.typ]?.name || b.typ)}<span class="bs-vorschau">${kurzInfo(b)}</span></span>
        <label class="schalter" title="Anzeigen / ausblenden" data-stop><input type="checkbox" data-p="b.${i}.aktiv" ${b.aktiv !== false ? "checked" : ""}><span></span></label>
        <button class="btn-text" data-act="kopie" data-i="${i}" title="Duplizieren">⧉</button>
        <button class="btn-text gefahr" data-act="weg" data-i="${i}" title="Entfernen">✕</button>
      </div>
      <div class="bs-body">${bausteinBody(b, i)}</div>
    </div>`
    )
    .join("");

  $("#editor").innerHTML = `
    <div class="ed-kopf">
      <input data-p="titel" value="${esc(n.titel)}" title="Name des Newsletters">
      <button class="btn-text gross" id="btn-undo" data-act="undo" title="Rückgängig (${MAC ? "⌘" : "Strg+"}Z)">↶</button>
      <button class="btn-text gross" id="btn-redo" data-act="redo" title="Wiederholen">↷</button>
      <button class="btn-text" data-act="verlauf" title="Frühere Stände">Verlauf</button>
      <button class="btn-text" data-act="nl-kopie" title="Newsletter duplizieren">⧉</button>
      <button class="btn-text gefahr" data-act="nl-weg" title="Newsletter löschen">🗑</button>
    </div>
    ${planInfo ? `<div class="plan-hinweis"><strong>Aus dem Jahresplan (Nr. ${planInfo.nr}):</strong> ${esc(planInfo.thema)}${planInfo.mechanik ? ` · ${esc(planInfo.mechanik)}` : ""}${planInfo.notiz ? `<br><span class="muted">${esc(planInfo.notiz)}</span>` : ""}</div>` : ""}
    <div class="sektion">
      <h3>Grunddaten</h3>
      <div class="zwei">${feld("Versanddatum", "versand", n.versand, { typ: "date" })}${feld("Status", "status", n.status, { typ: "select", optionen: STATUS })}</div>
      <div class="zwei">${feld("Zielgruppe / Liste", "zielgruppe", n.zielgruppe, { ph: "z. B. Alle Kunden" })}${feld("Thema (für GA-Kampagne)", "thema", n.thema, { ph: "z. B. Ostern_Baecker" })}</div>
    </div>
    <div class="sektion">
      <h3>Postfach</h3>
      ${feld("Betreff", "betreff", n.betreff, { max: 45, ki: "betreff", kiText: "Vorschläge", hilfe: "Kurz, damit er am Handy ganz sichtbar ist. Höchstens ein Emoji am Ende." })}
      ${feld("Vorschautext", "preheader", n.preheader, { typ: "textarea", rows: 2, max: 110, min: 80, ki: "preheader", kiText: "Vorschläge", hilfe: "Steht im Postfach neben dem Betreff. Ideal 80–110 Zeichen." })}
    </div>
    <div class="sektion">
      <h3>Inhalt <span class="h3-tipp">Tipp: in der Vorschau auf einen Bereich klicken</span></h3>
      <div id="bs-liste">${bs}</div>
      <button class="btn btn-block" data-act="plus">+ Baustein hinzufügen</button>
      <div class="plus-menu" id="plus-menu" hidden>${Object.entries(BAUSTEINE).map(([k, v]) => `<button class="plus-item" data-act="neu" data-typ="${k}"><strong>${esc(v.name)}</strong><span>${esc(v.hilfe)}</span></button>`).join("")}</div>
    </div>`;
  undoKnoepfe();
}

function holePfad(obj, pfad) {
  return pfad.replace(/\.$/, "").split(".").reduce((o, t) => (o == null ? o : o[t === "b" ? "bausteine" : t]), obj);
}
function setzePfad(obj, pfad, wert) {
  const teile = pfad.replace(/\.$/, "").split(".");
  let o = obj;
  for (let k = 0; k < teile.length - 1; k++) o = o[teile[k] === "b" ? "bausteine" : teile[k]];
  o[teile[teile.length - 1]] = wert;
}
function feldAktualisieren(pfad, wert) {
  const el = $(`#editor [data-p="${pfad}"]`);
  if (el) {
    el.value = wert;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

$("#editor").addEventListener("input", (e) => {
  const p = e.target.dataset.p;
  if (!p) return;
  const n = aktiv();
  const wert = e.target.type === "checkbox" ? e.target.checked : e.target.value;
  eingabeMerken();
  setzePfad(n, p, wert);
  n.geaendert = Date.now();
  const z = $(`[data-z="${p}"]`);
  if (z) {
    const max = Number(z.dataset.max), min = Number(z.dataset.min), len = String(wert).length;
    z.textContent = `${len} / ${max}`;
    z.classList.toggle("zu-lang", len > max || (min && len && len < min));
  }
  if (p.endsWith(".url")) {
    const th = e.target.closest(".foto-item")?.querySelector(".foto-thumb");
    if (th) th.style.backgroundImage = `url('${wert}')`;
  }
  if (p.endsWith(".aktiv")) e.target.closest(".bs").classList.toggle("aus", !wert);
  if (p === "titel" || p === "status" || p === "versand") renderListe();
  const bsEl = e.target.closest(".bs");
  if (bsEl) {
    const b = n.bausteine[Number(bsEl.dataset.i)];
    const v = bsEl.querySelector(".bs-vorschau");
    if (b && v) v.innerHTML = kurzInfo(b);
  }
  autoStand();
  speichern();
  vorschauBald();
});
$("#editor").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset.shoplink !== undefined) {
    e.preventDefault();
    e.target.parentElement.querySelector('[data-act="shop-holen"]').click();
  }
});

$("#editor").addEventListener("click", async (e) => {
  if (e.target.closest("[data-stop]")) return;
  const ki = e.target.closest("[data-ki]");
  if (ki) return kiVorschlaege(ki.dataset.ki, ki.dataset.pfad);
  const um = e.target.closest("[data-umform]");
  if (um) return kiUmformulieren(um.dataset.pfad, um.dataset.umform);
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const n = aktiv();
  const i = Number(el.dataset.i);
  const act = el.dataset.act;
  const bs = n.bausteine;
  switch (act) {
    case "toggle": {
      if (e.target.closest("button,.griff")) return;
      const id = bs[i].id;
      offen.has(id) ? offen.delete(id) : offen.add(id);
      el.closest(".bs").classList.toggle("offen");
      return;
    }
    case "undo": return zurueck("undo");
    case "redo": return zurueck("redo");
    case "verlauf": return zeigeVerlauf();
    case "plus": $("#plus-menu").hidden = !$("#plus-menu").hidden; return;
    case "ki-stichpunkte": return kiStichpunkte(i);
    case "shop-holen": return shopHolen(el);
    case "bibliothek": return bibliothekWaehlen(el.dataset.pfad, !!el.dataset.gross);
  }
  if (act === "weg" && !(await frage(`Baustein „${BAUSTEINE[bs[i].typ]?.name}“ entfernen?\n(Lässt sich mit „Rückgängig“ zurückholen.)`, "Entfernen"))) return;
  if (act === "nl-weg" && !(await frage(`Newsletter „${n.titel}“ wirklich löschen?`, "Löschen"))) return;
  merkeVorher();
  if (act === "kopie") {
    const c = JSON.parse(JSON.stringify(bs[i]));
    c.id = neueId("b");
    bs.splice(i + 1, 0, c);
  }
  if (act === "weg") bs.splice(i, 1);
  if (act === "neu") {
    const b = neuerBaustein(el.dataset.typ);
    const gruss = bs.findIndex((x) => x.typ === "gruss");
    bs.splice(gruss >= 0 ? gruss : bs.length, 0, b);
    offen.add(b.id);
  }
  if (act === "zeile-neu") bs[i].zeilen.push({ datum: "", text: "" });
  if (act === "zeile-weg") bs[i].zeilen.splice(Number(el.dataset.k), 1);
  if (act === "nl-kopie") {
    const c = JSON.parse(JSON.stringify(n));
    c.id = neueId("n");
    c.titel += " (Kopie)";
    c.status = "In Arbeit";
    delete c.planNr;
    db.newsletter.push(c);
    db.aktiv = c.id;
    toast("Kopie angelegt");
  }
  if (act === "nl-weg") {
    standSichern("Vor dem Löschen", n);
    db.newsletter = db.newsletter.filter((x) => x.id !== n.id);
    if (!db.newsletter.length) db.newsletter.push(ausVorlage("leer"));
    db.aktiv = db.newsletter[0].id;
    toast("Gelöscht");
  }
  n.geaendert = Date.now();
  speichern();
  alles();
});

// ---------- Bausteine ziehen ----------
let ziehVon = null;
$("#editor").addEventListener("dragstart", (e) => {
  const g = e.target.closest("[data-drag]");
  if (!g) return;
  ziehVon = Number(g.dataset.drag);
  e.dataTransfer.effectAllowed = "move";
  e.dataTransfer.setData("text/plain", String(ziehVon));
  g.closest(".bs").classList.add("zieht");
});
$("#editor").addEventListener("dragover", (e) => {
  if (ziehVon === null) return;
  const z = e.target.closest(".bs");
  if (!z) return;
  e.preventDefault();
  $$(".bs.ziel-oben, .bs.ziel-unten").forEach((x) => x.classList.remove("ziel-oben", "ziel-unten"));
  const r = z.getBoundingClientRect();
  z.classList.add(e.clientY > r.top + r.height / 2 ? "ziel-unten" : "ziel-oben");
});
$("#editor").addEventListener("drop", (e) => {
  const z = e.target.closest(".bs");
  if (ziehVon === null || !z) return;
  e.preventDefault();
  let nach = Number(z.dataset.i);
  const r = z.getBoundingClientRect();
  if (e.clientY > r.top + r.height / 2) nach++;
  const n = aktiv();
  merkeVorher();
  const [b] = n.bausteine.splice(ziehVon, 1);
  if (nach > ziehVon) nach--;
  n.bausteine.splice(nach, 0, b);
  ziehVon = null;
  speichern();
  alles();
});
$("#editor").addEventListener("dragend", () => {
  ziehVon = null;
  $$(".bs").forEach((x) => x.classList.remove("zieht", "ziel-oben", "ziel-unten"));
});

// ---------- Produkte & Bilder ----------
function kurzName(t) {
  return String(t || "").split(/,| mit | aus | für /)[0].trim().slice(0, 30);
}
async function shopHolen(btn) {
  const pfad = btn.dataset.pfad;
  const input = btn.parentElement.querySelector("[data-shoplink]");
  const link = input.value.trim();
  if (!link) return toast("Bitte zuerst einen Shop-Link einfügen");
  btn.disabled = true;
  btn.textContent = "Lädt …";
  try {
    const p = await vonShopLink(link, !!btn.dataset.gross);
    const n = aktiv();
    merkeVorher();
    const ziel = holePfad(n, pfad);
    ziel.url = p.bild;
    ziel.link = p.link;
    if (btn.dataset.gross) ziel.alt = ziel.alt || p.titel;
    else {
      ziel.titel = kurzName(p.titel);
      ziel.alt = p.titel;
    }
    bildMerken({ url: p.bild, titel: p.titel, link: p.link });
    speichern();
    renderEditor();
    renderVorschau();
    toast(`Übernommen: ${p.titel}`);
  } catch (err) {
    toast(err.message, true);
    btn.disabled = false;
    btn.textContent = "Holen";
  }
}
function bibliothekWaehlen(pfad, gross) {
  const bilder = alleBilder().filter((b) => !!b.gross === !!gross || b.gruppe === "Eigene");
  modal(
    "Bild aus der Bibliothek",
    `<div class="bib-grid">${bilder.map((b, k) => `<button class="bib-item" data-k="${k}"><span class="bib-bild" style="background-image:url('${esc(b.url)}')"></span><span class="bib-titel">${esc(b.titel)}</span><span class="muted bib-gruppe">${esc(b.gruppe || "")}</span></button>`).join("")}</div>`,
    true
  );
  $("#modal-body").onclick = (e) => {
    const it = e.target.closest(".bib-item");
    if (!it) return;
    const b = bilder[Number(it.dataset.k)];
    const n = aktiv();
    merkeVorher();
    const ziel = holePfad(n, pfad);
    ziel.url = b.url;
    ziel.link = b.link || ziel.link;
    if (gross) ziel.alt = b.titel;
    else {
      ziel.titel = kurzName(b.titel);
      ziel.alt = b.titel;
      const block = n.bausteine.find((x) => x.items && x.items.includes(ziel));
      if (block && b.rahmen) block.rahmen = true;
    }
    speichern();
    modalZu();
    renderEditor();
    renderVorschau();
  };
}

// ============================================================ KI
async function kiVorschlaege(art, pfad) {
  if (!kiNoetig()) return;
  const n = aktiv();
  modal(art === "betreff" ? "Betreff-Vorschläge" : "Vorschautext-Vorschläge", laedt());
  try {
    const liste = art === "betreff" ? await KI.betreffVorschlaege(n) : await KI.vorschautextVorschlaege(n);
    const max = art === "betreff" ? 45 : 110;
    $("#modal-body").innerHTML =
      `<p class="muted" style="margin-top:0">Klicken zum Übernehmen.</p>` +
      liste.map((t, k) => `<button class="vorschlag" data-k="${k}"><span>${esc(t)}</span><span class="zaehler ${t.length > max ? "zu-lang" : ""}">${t.length}</span></button>`).join("") +
      `<div class="row-btns" style="margin-top:10px"><button class="btn" id="ki-nochmal">Neue Vorschläge</button></div>`;
    $("#modal-body").onclick = (e) => {
      if (e.target.id === "ki-nochmal") return kiVorschlaege(art, pfad);
      const v = e.target.closest(".vorschlag");
      if (!v) return;
      modalZu();
      feldAktualisieren(pfad, liste[Number(v.dataset.k)]);
      toast("Übernommen");
    };
  } catch (err) {
    $("#modal-body").innerHTML = `<p class="fehler">${esc(err.message)}</p>`;
  }
}

async function kiUmformulieren(pfad, art) {
  if (!kiNoetig()) return;
  const alt = holePfad(aktiv(), pfad) || "";
  if (!String(alt).trim()) return toast("Das Feld ist noch leer");
  modal(`Text: ${KI.UMFORMULIEREN[art]}`, laedt(), true);
  try {
    const neu = await KI.umformulieren(alt, art);
    $("#modal-body").innerHTML = `<div class="vergleich"><div><div class="muted">Bisher</div><div class="vg-text">${esc(alt)}</div></div><div><div class="muted">Neu</div><div class="vg-text neu">${esc(neu)}</div></div></div>
      <div class="row-btns" style="margin-top:12px"><button class="btn btn-primary" id="um-ok">Übernehmen</button><button class="btn" id="um-nein">Verwerfen</button></div>`;
    $("#um-ok").onclick = () => (modalZu(), feldAktualisieren(pfad, neu), toast("Übernommen – mit Rückgängig zurückholbar"));
    $("#um-nein").onclick = modalZu;
  } catch (err) {
    $("#modal-body").innerHTML = `<p class="fehler">${esc(err.message)}</p>`;
  }
}

function kiStichpunkte(i) {
  if (!kiNoetig()) return;
  const n = aktiv();
  const p = n.planNr ? plan().find((x) => x.nr === n.planNr) : null;
  const vorbelegt = p ? [p.thema, p.anlass, p.produkt && "Produkte: " + p.produkt, p.cta && "Ziel: " + p.cta, p.mechanik].filter(Boolean).join("\n") : "";
  modal(
    "Text aus Stichpunkten",
    `<div class="feld"><label>Worum geht es? Stichpunkte genügen.</label><textarea id="sp-text" rows="7" placeholder="z. B.&#10;Ostern 28.03.2027&#10;Bäckereien und Konditoreien&#10;bedruckte Verpackung bis 01.02. anfragen, Kleinmengen bis 22.02.&#10;neutrale Ware ab Lager 1–3 Werktage">${esc(vorbelegt)}</textarea><span class="hilfe">Nur Angaben, die stimmen – die KI erfindet keine Preise oder Fristen, sondern schreibt [bitte ergänzen].</span></div>
     <div class="feld"><label>Länge</label><select id="sp-laenge"><option value="kurz">Kurz</option><option value="mittel" selected>Mittel</option><option value="lang">Ausführlich</option></select></div>
     <button class="btn btn-primary" id="sp-go">✦ Schreiben</button><div id="sp-erg"></div>`,
    true
  );
  $("#sp-go").onclick = async () => {
    const sp = $("#sp-text").value.trim();
    if (!sp) return toast("Bitte Stichpunkte eingeben");
    $("#sp-erg").innerHTML = laedt();
    try {
      const r = await KI.textAusStichpunkten(n, sp, $("#sp-laenge").value);
      $("#sp-erg").innerHTML = `<div class="vg-text neu" style="margin-top:12px"><div class="dach">${esc(r.dachzeile)}</div><div class="ueb">${esc(r.ueberschrift)}</div><p style="white-space:pre-line">Liebe Kundinnen und Kunden,\n\n${esc(r.text)}</p></div>
        <div class="row-btns" style="margin-top:10px"><button class="btn btn-primary" id="sp-ok">Übernehmen</button><button class="btn" id="sp-nochmal">Nochmal schreiben</button></div>`;
      $("#sp-nochmal").onclick = () => $("#sp-go").click();
      $("#sp-ok").onclick = () => {
        merkeVorher();
        Object.assign(n.bausteine[i], { dachzeile: r.dachzeile, ueberschrift: r.ueberschrift, text: r.text });
        speichern();
        modalZu();
        renderEditor();
        renderVorschau();
        toast("Übernommen – mit Rückgängig zurückholbar");
      };
    } catch (err) {
      $("#sp-erg").innerHTML = `<p class="fehler">${esc(err.message)}</p>`;
    }
  };
}

$("#btn-ki-pruefen").onclick = async () => {
  if (!kiNoetig()) return;
  modal("KI-Korrektur", laedt("Gemini liest Korrektur …"), true);
  try {
    const r = await KI.pruefen(aktiv());
    $("#modal-body").innerHTML =
      (r.gesamt ? `<p style="margin-top:0"><strong>${esc(r.gesamt)}</strong></p>` : "") +
      (r.funde.length
        ? `<table class="funde"><tr><th>Stelle</th><th>Problem</th><th>Vorschlag</th></tr>${r.funde.map((f) => `<tr><td>„${esc(f.stelle)}“</td><td>${esc(f.problem)}</td><td class="neu">${esc(f.vorschlag)}</td></tr>`).join("")}</table><p class="hilfe">Die KI kann sich irren – bitte jeden Vorschlag selbst prüfen und im Editor ändern.</p>`
        : `<p>Keine Fehler gefunden.</p>`);
  } catch (err) {
    $("#modal-body").innerHTML = `<p class="fehler">${esc(err.message)}</p>`;
  }
};

// ============================================================ Vorschau
let vTimer;
const vorschauBald = () => {
  clearTimeout(vTimer);
  vTimer = setTimeout(renderVorschau, 150);
};
const VORSCHAU_CSS = `<style>[data-bid]{cursor:pointer}[data-bid]:hover{outline:2px dashed rgba(207,10,44,.55);outline-offset:-2px}</style>`;
let letzteVorschauId = null;
function renderVorschau() {
  const n = aktiv();
  const frame = $("#frame");
  const y = letzteVorschauId === n.id ? frame.contentWindow?.scrollY || 0 : 0;
  if (letzteVorschauId !== n.id) $(".buehne").scrollTop = 0;
  letzteVorschauId = n.id;
  frame.srcdoc = buildEmail(n, { vorschau: true }).replace("</head>", VORSCHAU_CSS + "</head>");
  frame.onload = () => {
    const doc = frame.contentDocument;
    frame.style.height = Math.max(600, doc.documentElement.scrollHeight) + "px";
    frame.contentWindow.scrollTo(0, y);
    doc.addEventListener("click", (ev) => {
      ev.preventDefault();
      const t = ev.target.closest("[data-bid]");
      if (t) oeffneBaustein(t.dataset.bid);
    });
  };
  $("#pf-betreff").textContent = n.betreff || "(kein Betreff)";
  $("#pf-pre").textContent = n.preheader || "";
  $("#pf-datum").textContent = n.versand ? datumText(n.versand) : "";
  renderChecks(runChecks(n));
}
function oeffneBaustein(bid) {
  offen.add(bid);
  const el = $(`#editor .bs[data-bid="${bid}"]`);
  if (!el) return;
  el.classList.add("offen");
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.classList.add("blink");
  setTimeout(() => el.classList.remove("blink"), 1200);
  setTimeout(() => el.querySelector(".bs-body textarea, .bs-body input:not([type=checkbox]):not([data-shoplink])")?.focus({ preventScroll: true }), 450);
}
function renderChecks(list) {
  const fehler = list.filter((c) => c.lvl !== "ok");
  const zeigen = fehler.length ? fehler : [{ lvl: "ok", msg: "Alles in Ordnung" }];
  $("#checks").innerHTML = zeigen.map((c) => `<span class="ck ${c.lvl}">${c.lvl === "ok" ? "✓" : c.lvl === "warn" ? "!" : "✕"} ${esc(c.msg)}</span>`).join("");
}
$$(".seg-btn").forEach(
  (b) =>
    (b.onclick = () => {
      $$(".seg-btn").forEach((x) => x.classList.toggle("active", x === b));
      $("#rahmen").classList.toggle("handy", b.dataset.mode === "handy");
      setTimeout(renderVorschau, 220);
    })
);
$("#btn-pruefen").onclick = async () => {
  const n = aktiv();
  $("#btn-pruefen").textContent = "Prüfe Bilder …";
  const bild = await pruefeBilder(n);
  $("#btn-pruefen").textContent = "Prüfen";
  const alle = [...runChecks(n), ...bild];
  $("#checks").innerHTML = alle.map((c) => `<span class="ck ${c.lvl}">${c.lvl === "ok" ? "✓" : c.lvl === "warn" ? "!" : "✕"} ${esc(c.msg)}</span>`).join("");
  const err = alle.filter((c) => c.lvl === "err").length;
  toast(err ? `${err} Fehler gefunden` : "Prüfung bestanden");
};

// ============================================================ Export
async function fehlerOk(n) {
  const fehler = runChecks(n).filter((c) => c.lvl === "err");
  return !fehler.length || (await frage(`Es gibt noch ${fehler.length} Fehler:\n\n• ${fehler.map((f) => f.msg).join("\n• ")}\n\nTrotzdem fortfahren?`, "Trotzdem"));
}
$(".export").onclick = async (e) => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  const n = aktiv();
  const was = b.dataset.copy;
  if (was === "html") {
    if (!(await fehlerOk(n))) return;
    standSichern("HTML kopiert");
    kopieren(buildEmail(n), "HTML kopiert – in SuperMailer in der Quelltext-Ansicht einfügen");
  }
  if (was === "text") kopieren(buildText(n), "Textversion kopiert");
  if (was === "ga") {
    const g = gaTags(n);
    modal(
      "Betreff & GA-Tags für SuperMailer",
      `<table class="ga">${[["Betreff", n.betreff], ["Vorschautext", n.preheader], ["Quelle", g.quelle], ["Medium", g.medium], ["Kampagne", g.kampagne]].map(([k, v]) => `<tr><td>${k}</td><td><code>${esc(v)}</code></td><td><button class="btn btn-klein" data-v="${esc(v)}">Kopieren</button></td></tr>`).join("")}</table>`
    );
    $("#modal-body").onclick = (ev) => {
      const k = ev.target.closest("[data-v]");
      if (k) kopieren(k.dataset.v, "Kopiert");
    };
  }
  if (was === "blog") return zeigeBlog();
  if (was === "paket") return exportPaket();
};

const blogCache = {};
async function blogErzeugen(n, mitKI) {
  if (mitKI && KI.istBereit()) {
    const b = await KI.blogBeitrag(n);
    blogCache[n.id] = b;
    return b;
  }
  return blogCache[n.id] || KI.blogOhneKI(n);
}
async function zeigeBlog() {
  const n = aktiv();
  modal("Blog-Beitrag für Shopware (News)", laedt(KI.istBereit() ? "Gemini schreibt den Blog-Beitrag …" : "Erstelle Entwurf …"), true);
  try {
    const b = await blogErzeugen(n, !blogCache[n.id]);
    const html = blogHtml(b);
    $("#modal-body").innerHTML = `
      ${KI.istBereit() ? "" : `<p class="hinweis">Entwurf ohne KI (direkt aus dem Newsletter). Mit Gemini-Schlüssel wird ein richtiger Blog-Beitrag geschrieben.</p>`}
      <div class="blog-vorschau"><div class="muted">Titel</div><h2>${esc(b.titel)}</h2><div class="muted">Teaser</div><p>${esc(b.teaser)}</p><div class="muted">Text</div>${(b.absaetze || []).map((t) => `<p>${esc(t)}</p>`).join("")}${(b.liste || []).length ? `<ul>${b.liste.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}<div class="muted">Meta-Beschreibung</div><p>${esc(b.meta_beschreibung || "")}</p></div>
      <div class="row-btns"><button class="btn btn-primary" data-k="html">HTML für Shopware kopieren</button><button class="btn" data-k="titel">Titel kopieren</button><button class="btn" data-k="teaser">Teaser kopieren</button>${KI.istBereit() ? `<button class="btn" data-k="neu">Neu schreiben</button>` : ""}</div>
      <p class="hilfe">In Shopware einen neuen News-Beitrag anlegen und den HTML-Code im Text-Element in der Quelltext-Ansicht einfügen. Ein passendes Bild aus dem Newsletter verwenden.</p>`;
    $("#modal-body").onclick = (e) => {
      const k = e.target.closest("[data-k]")?.dataset.k;
      if (k === "html") kopieren(html, "Blog-HTML kopiert");
      if (k === "titel") kopieren(b.titel, "Titel kopiert");
      if (k === "teaser") kopieren(b.teaser, "Teaser kopiert");
      if (k === "neu") {
        delete blogCache[n.id];
        zeigeBlog();
      }
    };
  } catch (err) {
    $("#modal-body").innerHTML = `<p class="fehler">${esc(err.message)}</p>`;
  }
}
const DATEI_INFO = {
  "newsletter.html": "Code für SuperMailer – per Doppelklick = Vorschau",
  "textversion.txt": "Text-E-Mail für SuperMailer",
  "info-betreff-ga-tags.txt": "Betreff, Vorschautext, GA-Tags, Ablauf",
  "chef-anmerkungen.docx": "Word für den Chef mit Anmerkungsspalte",
  "blog-beitrag.html": "Blog-Beitrag für Shopware",
};
async function exportPaket() {
  const n = aktiv();
  if (!(await fehlerOk(n))) return;
  modal("Export-Paket", laedt("Dateien werden erstellt …"));
  try {
    const blog = await blogErzeugen(n, !blogCache[n.id]).catch(() => KI.blogOhneKI(n));
    const dateien = await paketDateien(n, blog);
    modalZu();
    const ziel = await speichereOrdner(n, dateien);
    if (!ziel) return;
    standSichern("Export-Paket gespeichert");
    modal(
      "Export-Paket gespeichert",
      `<p style="margin-top:0">${kannSpeichern() ? `Im Ordner <code>${esc(ziel)}</code>:` : "Die Dateien wurden heruntergeladen:"}</p>
       <ul class="dateien">${dateien.map((d) => `<li><strong>${esc(d.name)}</strong> – ${esc(DATEI_INFO[d.name] || "")}</li>`).join("")}</ul>
       <p class="hilfe">Für den Chef: newsletter.html und chef-anmerkungen.docx per Mail schicken.</p>`
    );
  } catch (err) {
    modal("Export-Paket", `<p class="fehler">${esc(err.message || String(err))}</p>`);
  }
}

// ============================================================ Verlauf
function zeigeVerlauf() {
  const n = aktiv();
  const liste = verlauf()[n.id] || [];
  modal(
    "Frühere Stände",
    liste.length
      ? `<p class="muted" style="margin-top:0">Wird automatisch alle 5 Minuten beim Arbeiten und bei jedem Export gesichert. ${MAC ? "⌘" : "Strg+"}S sichert sofort.</p><div class="verlauf">${liste
          .map((v, k) => `<div class="vl-item"><div><strong>${new Date(v.zeit).toLocaleString("de-AT", { dateStyle: "medium", timeStyle: "short" })}</strong><div class="muted">${esc(v.grund)}</div></div><button class="btn btn-klein" data-k="${k}">Wiederherstellen</button></div>`)
          .join("")}</div><div class="row-btns" style="margin-top:12px"><button class="btn" id="vl-jetzt">Aktuellen Stand sichern</button></div>`
      : `<p style="margin-top:0">Noch keine früheren Stände.</p><button class="btn" id="vl-jetzt">Aktuellen Stand sichern</button>`
  );
  $("#modal-body").onclick = (e) => {
    if (e.target.id === "vl-jetzt") {
      standSichern("Von Hand gesichert");
      toast("Stand gesichert");
      return zeigeVerlauf();
    }
    const b = e.target.closest("[data-k]");
    if (!b) return;
    merkeVorher();
    standSichern("Vor dem Wiederherstellen");
    const alt = JSON.parse(liste[Number(b.dataset.k)].json);
    Object.keys(n).forEach((k) => delete n[k]);
    Object.assign(n, alt);
    speichern();
    modalZu();
    alles();
    toast("Früherer Stand wiederhergestellt");
  };
}

// ============================================================ Jahresplan
const planFilter = { stream: "", nur: "" };
const zuNl = (p) => db.newsletter.find((n) => n.planNr === p.nr);
const fertig = (n) => n && ["Freigegeben", "Versendet"].includes(n.status);
function renderPlan() {
  const P = plan();
  $("#plan-stream").innerHTML = `<option value="">Alle Zielgruppen</option>` + Object.entries(streams()).map(([k, v]) => `<option value="${k}" ${k === planFilter.stream ? "selected" : ""}>${k} – ${esc(v)}</option>`).join("");
  if (!P.length) {
    $("#plan-quelle").textContent = "Noch kein Jahresplan geladen";
    $("#plan-inhalt").innerHTML = `<div class="card leer"><h3>Jahresplan laden</h3><p>Klicken Sie auf <strong>„Excel importieren“</strong> und wählen Sie die Datei <em>EUROPACK_Newsletter_Jahresplan_2027.xlsx</em> vom Chef. Der Plan wird nur auf diesem Computer gespeichert.</p><button class="btn btn-primary" id="plan-import2">Excel importieren</button></div>`;
    $("#plan-import2").onclick = () => $("#plan-datei").click();
    return;
  }
  const heute = heuteIso();
  const zeilen = P.filter((p) => !planFilter.stream || p.stream === planFilter.stream).filter((p) => {
    if (planFilter.nur === "offen") return !fertig(zuNl(p));
    if (planFilter.nur === "kommend") return p.datum >= heute;
    return true;
  });
  const monate = {};
  zeilen.forEach((p) => (monate[p.datum.slice(0, 7)] ||= []).push(p));
  const MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const mName = (ym) => `${MONATE[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
  const frist = (iso, n) => {
    if (!iso) return "";
    const t = tageBis(iso);
    const cls = fertig(n) ? "" : t < 0 ? "ueberfaellig" : t <= 7 ? "bald" : "";
    return `<span class="frist ${cls}">${datumText(iso).slice(0, 10)}</span>`;
  };
  $("#plan-inhalt").innerHTML =
    Object.entries(monate)
      .map(
        ([ym, liste]) => `<h3 class="monat">${mName(ym)} <span class="muted">${liste.length} Newsletter</span></h3>
      <table class="plan"><thead><tr><th>Nr</th><th>Versand</th><th>Thema & Betreff-Idee</th><th>Zielgruppe</th><th>Briefing</th><th>Grafik</th><th>Status</th><th></th></tr></thead><tbody>
      ${liste
        .map((p) => {
          const n = zuNl(p);
          return `<tr class="${p.datum < heute ? "vorbei" : ""}"><td class="muted">${p.nr}</td><td class="nowrap"><strong>${datumText(p.datum)}</strong><div class="muted">KW ${p.kw} · Stufe ${esc(p.tier || "")}</div></td>
          <td><div class="p-thema">${esc(p.thema)}</div><div class="muted">${esc(p.betreff)}</div>${p.notiz ? `<div class="p-notiz">⚑ ${esc(p.notiz)}</div>` : ""}</td>
          <td><span class="stream" title="${esc(streams()[p.stream] || "")}">${esc(p.stream)}</span> ${esc(p.ziel)}</td>
          <td>${frist(p.briefing, n)}</td><td>${frist(p.grafik, n)}</td>
          <td>${n ? `<span class="status ${STATUS_KLASSE[n.status] || ""}">${esc(n.status)}</span>` : `<span class="status">Geplant</span>`}</td>
          <td>${n ? `<button class="btn btn-klein" data-oeffnen="${n.id}">Öffnen</button>` : `<button class="btn btn-klein btn-primary" data-anlegen="${p.nr}">Anlegen</button>`}</td></tr>`;
        })
        .join("")}</tbody></table>`
      )
      .join("") || `<p class="muted">Keine Einträge für diesen Filter.</p>`;
  const imp = lesen("ep_plan_info_v1", {});
  $("#plan-quelle").textContent = `${P.length} Newsletter · importiert aus „${imp.datei || "Excel"}“${imp.zeit ? " am " + new Date(imp.zeit).toLocaleDateString("de-AT") : ""}`;
}
$("#plan-stream").onchange = (e) => ((planFilter.stream = e.target.value), renderPlan());
$("#plan-nur").onchange = (e) => ((planFilter.nur = e.target.value), renderPlan());
$("#plan-inhalt").onclick = (e) => {
  const o = e.target.closest("[data-oeffnen]");
  if (o) {
    db.aktiv = o.dataset.oeffnen;
    speichern();
    alles();
    return zeigeTab("studio");
  }
  const a = e.target.closest("[data-anlegen]");
  if (a) planAnlegen(Number(a.dataset.anlegen));
};
function planAnlegen(nr) {
  const p = plan().find((x) => x.nr === nr);
  if (!p) return;
  const t = (p.thema + " " + p.anlass + " " + p.mechanik).toLowerCase();
  const mitTerminen = /frist|termin|feiertag|urlaub|ostern|advent|weihnacht|muttertag|black|cyber|vorlauf/.test(t);
  const kurz = p.thema.replace(/^Hinweis:\s*/i, "").split(/[:,–]/)[0].trim().slice(0, 60);
  const nl = ausVorlage("leer");
  const neu = (typ, w) => ({ ...neuerBaustein(typ), ...w });
  Object.assign(nl, {
    titel: kurz || `Newsletter ${p.nr}`,
    versand: p.datum,
    zielgruppe: p.ziel,
    thema: (p.stream + "_" + kurz).replace(/[^\p{L}\p{N}]+/gu, "_").slice(0, 40),
    betreff: p.betreff,
    preheader: "",
    planNr: p.nr,
    notiz: [p.anlass, p.produkt && "Produkte: " + p.produkt, p.mechanik, p.notiz].filter(Boolean).join(" · "),
    // Nur ein Gerüst – Texte, Fotos und Termine bewusst leer, damit nichts Falsches stehen bleibt
    bausteine: [
      neu("fotos3", {}),
      neu("einleitung", {}),
      ...(mitTerminen ? [neu("termine", {})] : []),
      neu("button", { text: p.cta || "Zum Onlineshop" }),
      neu("infobox", {}),
      neu("gruss", {}),
      neu("ps", {}),
    ],
  });
  db.newsletter.push(nl);
  db.aktiv = nl.id;
  offen = new Set([nl.bausteine[1].id]);
  speichern();
  alles();
  zeigeTab("studio");
  toast("Angelegt. Tipp: „Text aus Stichpunkten schreiben“ übernimmt die Angaben aus dem Plan.", true);
}
$("#plan-import").onclick = () => $("#plan-datei").click();
$("#plan-datei").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const wb = window.XLSX.read(await f.arrayBuffer(), { cellDates: true });
    const ws = wb.Sheets["Jahresplan_2027"] || wb.Sheets[wb.SheetNames[0]];
    const rows = window.XLSX.utils.sheet_to_json(ws, { defval: "" });
    const iso = (d) => (d instanceof Date ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : String(d || "").slice(0, 10));
    const neu = rows
      .filter((r) => r.Nr && r.Datum)
      .map((r) => ({ nr: Number(r.Nr), datum: iso(r.Datum), kw: r.KW, tier: r.Tier, stream: r.Stream, stufe: String(r.Stufe || ""), thema: String(r.Thema || ""), ziel: String(r.Zielsegment || ""), anlass: String(r["Saison-/Anlass-Anker"] || ""), produkt: String(r.Produktfokus || ""), betreff: String(r["Betreff-Vorschlag"] || ""), cta: String(r.CTA || ""), mechanik: String(r["Mechanik / Aktion"] || ""), test: String(r["Test (1 Variable)"] || ""), briefing: iso(r["Briefing bis"]), grafik: iso(r["Grafik bis"]), notiz: String(r["Gate / Notiz"] || "") }));
    if (!neu.length) throw new Error("In der Datei wurde kein Jahresplan gefunden (Spalten „Nr“ und „Datum“ fehlen).");
    if (plan().length && !(await frage(`${neu.length} Newsletter gefunden. Den bisherigen Plan ersetzen?\n(Bereits angelegte Newsletter bleiben erhalten.)`, "Ersetzen"))) return;
    localStorage.setItem(KEY_PLAN, JSON.stringify(neu));
    const sw = wb.Sheets["Streams"];
    if (sw) {
      const st = {};
      window.XLSX.utils.sheet_to_json(sw, { defval: "" }).forEach((r) => r.Code && String(r.Code).length <= 2 && (st[r.Code] = String(r.Stream || "")));
      localStorage.setItem(KEY_STREAMS, JSON.stringify(st));
    }
    localStorage.setItem("ep_plan_info_v1", JSON.stringify({ datei: f.name, zeit: Date.now() }));
    renderPlan();
    toast("Jahresplan importiert");
  } catch (err) {
    toast(err.message || "Die Datei konnte nicht gelesen werden.", true);
  }
};
function faelligHinweis() {
  const faellig = [];
  for (const p of plan()) {
    if (fertig(zuNl(p))) continue;
    for (const [art, iso] of [["Briefing", p.briefing], ["Grafik", p.grafik], ["Versand", p.datum]]) {
      if (!iso) continue;
      const t = tageBis(iso);
      if (t >= -3 && t <= 7) faellig.push({ art, iso, t, p });
    }
  }
  if (!faellig.length) return;
  faellig.sort((a, b) => a.t - b.t);
  const bar = $("#faellig-bar");
  bar.innerHTML = `<strong>Fällig:</strong> ${faellig
    .slice(0, 3)
    .map((f) => `${f.art} „${esc(f.p.thema.slice(0, 38))}${f.p.thema.length > 38 ? "…" : ""}“ ${f.t < 0 ? `<span class="rot">seit ${-f.t} Tag${f.t === -1 ? "" : "en"}</span>` : f.t === 0 ? `<span class="rot">heute</span>` : `bis ${datumText(f.iso)}`}`)
    .join(" · ")}${faellig.length > 3 ? ` · +${faellig.length - 3} weitere` : ""} <button class="btn-text" id="faellig-plan">Zum Jahresplan</button><button class="btn-text" id="faellig-zu">✕</button>`;
  bar.hidden = false;
  $("#faellig-plan").onclick = () => zeigeTab("plan");
  $("#faellig-zu").onclick = () => (bar.hidden = true);
}

// ============================================================ Bilder-Tab
function renderBilder() {
  const eig = eigeneBilder();
  const std = alleBilder().slice(eig.length);
  const karte = (b, eigen) => `<div class="bib-karte"><span class="bib-bild" style="background-image:url('${esc(b.url)}')"></span><div class="bib-info"><strong>${esc(b.titel)}</strong><span class="muted">${esc(b.gruppe || "")}</span><div class="row-btns"><button class="btn btn-klein" data-kopie="${esc(b.url)}">Adresse kopieren</button>${eigen ? `<button class="btn-text gefahr" data-weg="${esc(b.url)}">Entfernen</button>` : ""}</div></div></div>`;
  $("#bilder-inhalt").innerHTML = `<h3>Eigene Bilder <span class="muted">${eig.length}</span></h3><div class="bib-raster">${eig.map((b) => karte(b, true)).join("") || `<p class="muted">Noch keine. Bilder, die Sie per Shop-Link holen, landen automatisch hier.</p>`}</div>
    <h3>Geprüfte Standardbilder</h3><div class="bib-raster">${std.map((b) => karte(b, false)).join("")}</div>`;
}
$("#bilder-inhalt").onclick = (e) => {
  const k = e.target.closest("[data-kopie]");
  if (k) return kopieren(k.dataset.kopie, "Bild-Adresse kopiert");
  const w = e.target.closest("[data-weg]");
  if (w) {
    bildVergessen(w.dataset.weg);
    renderBilder();
  }
};
$("#bild-holen").onclick = async () => {
  const link = $("#bild-link").value.trim();
  if (!link) return toast("Bitte einen Shop-Link einfügen");
  $("#bild-holen").disabled = true;
  try {
    const p = await vonShopLink(link);
    bildMerken({ url: p.bild, titel: p.titel, link: p.link });
    $("#bild-link").value = "";
    renderBilder();
    toast(`Gespeichert: ${p.titel}`);
  } catch (err) {
    toast(err.message, true);
  }
  $("#bild-holen").disabled = false;
};
$("#bild-link").onkeydown = (e) => e.key === "Enter" && $("#bild-holen").click();

// ============================================================ Einstellungen
function renderEinstellungen() {
  const e = KI.einstellungen();
  $("#gem-key").value = e.schluessel || "";
  const liste = e.modelle || [];
  $("#gem-modell").innerHTML = liste.length ? liste.map((m) => `<option value="${esc(m.id)}" ${m.id === e.modell ? "selected" : ""}>${esc(m.name)} (${esc(m.id)})</option>`).join("") : `<option value="">– erst Schlüssel prüfen –</option>`;
  $("#gem-status").innerHTML = e.schluessel ? `<span class="ck ok">✓ KI-Hilfe ist eingerichtet</span>` : `<span class="ck warn">! Noch kein Schlüssel eingetragen</span>`;
}
$("#gem-zeigen").onclick = () => {
  const i = $("#gem-key");
  i.type = i.type === "password" ? "text" : "password";
};
$("#gem-pruefen").onclick = async () => {
  const schluessel = $("#gem-key").value.trim();
  if (!schluessel) return toast("Bitte den Schlüssel einfügen");
  $("#gem-status").innerHTML = laedt("Prüfe Schlüssel …");
  try {
    const modelle = await KI.modelleLaden(schluessel);
    if (!modelle.length) throw new Error("Für diesen Schlüssel sind keine passenden Modelle freigeschaltet.");
    const alt = KI.einstellungen();
    const modell = modelle.some((m) => m.id === alt.modell) ? alt.modell : modelle[0].id;
    KI.speichereEinstellungen({ schluessel, modell, modelle });
    renderEinstellungen();
    toast("Schlüssel gespeichert – KI-Hilfe ist bereit");
  } catch (err) {
    $("#gem-status").innerHTML = `<span class="ck err">✕ ${esc(err.message)}</span>`;
  }
};
$("#gem-modell").onchange = (ev) => KI.speichereEinstellungen({ ...KI.einstellungen(), modell: ev.target.value });
$("#gem-loeschen").onclick = async () => {
  if (!(await frage("Gemini-Schlüssel von diesem Computer entfernen?", "Entfernen"))) return;
  KI.speichereEinstellungen({});
  renderEinstellungen();
};

const sicherung = () => JSON.stringify({ art: "europack-newsletter-studio", version: 2, zeit: Date.now(), db, plan: lesen(KEY_PLAN, null), streams: lesen(KEY_STREAMS, null), bilder: eigeneBilder() });
function sicherungLaden(text) {
  const d = JSON.parse(text);
  const daten = d.db || d;
  if (!Array.isArray(daten.newsletter)) throw new Error("Das ist keine Sicherung des Newsletter Studios.");
  db = daten;
  if (d.plan) localStorage.setItem(KEY_PLAN, JSON.stringify(d.plan));
  if (d.streams) localStorage.setItem(KEY_STREAMS, JSON.stringify(d.streams));
  if (d.bilder) localStorage.setItem("ep_bilder_v1", JSON.stringify(d.bilder));
  speichern();
  alles();
}
$("#btn-backup").onclick = async () => {
  try {
    if (T?.dialog && T?.fs) {
      const pfad = await T.dialog.save({ title: "Sicherung speichern", defaultPath: `Newsletter-Studio-Sicherung-${heuteIso()}.json`, filters: [{ name: "Sicherung", extensions: ["json"] }] });
      if (!pfad) return;
      await T.fs.writeTextFile(pfad, sicherung());
      toast("Sicherung gespeichert");
    } else kopieren(sicherung(), "Sicherung kopiert");
  } catch (err) {
    toast("Sicherung fehlgeschlagen: " + (err.message || err), true);
  }
};
$("#btn-restore").onclick = async () => {
  try {
    let text;
    if (T?.dialog && T?.fs) {
      const pfad = await T.dialog.open({ title: "Sicherung öffnen", filters: [{ name: "Sicherung", extensions: ["json"] }] });
      if (!pfad) return;
      text = await T.fs.readTextFile(pfad);
    } else text = window.prompt("Sicherung hier einfügen:");
    if (!text) return;
    if (!(await frage("Alle aktuellen Newsletter durch die Sicherung ersetzen?", "Ersetzen"))) return;
    sicherungLaden(text);
    toast("Sicherung wiederhergestellt");
  } catch (err) {
    toast(err.message || "Sicherung konnte nicht gelesen werden", true);
  }
};

// ============================================================ Updates
async function updatePruefen(manuell) {
  if (!T?.updater) {
    if (manuell) $("#update-info").textContent = "Updates gibt es nur in der installierten App.";
    return;
  }
  try {
    if (manuell) $("#update-info").textContent = "Suche …";
    const upd = await T.updater.check();
    if (!upd) {
      if (manuell) $("#update-info").textContent = "Sie haben die neueste Version.";
      return;
    }
    const bar = $("#update-bar");
    bar.innerHTML = `<span>Neue Version <strong>${esc(upd.version)}</strong> verfügbar.</span><button class="btn" id="upd-go">Jetzt aktualisieren</button><button class="btn-text" style="color:#ccc" id="upd-later">Später</button>`;
    bar.hidden = false;
    $("#update-info").textContent = `Version ${upd.version} ist verfügbar.`;
    $("#upd-later").onclick = () => (bar.hidden = true);
    $("#upd-go").onclick = async () => {
      standSichern("Vor dem Update");
      let geladen = 0, gesamt = 0;
      bar.innerHTML = "<span>Update wird geladen …</span>";
      await upd.downloadAndInstall((ev) => {
        if (ev.event === "Started") gesamt = ev.data.contentLength || 0;
        if (ev.event === "Progress") {
          geladen += ev.data.chunkLength;
          if (gesamt) bar.innerHTML = `<span>Update wird geladen … ${Math.round((geladen / gesamt) * 100)} %</span>`;
        }
        if (ev.event === "Finished") bar.innerHTML = "<span>Update installiert – App startet neu …</span>";
      });
      await T.process.relaunch();
    };
  } catch (e) {
    if (manuell) $("#update-info").textContent = "Update-Prüfung nicht möglich (keine Internetverbindung?).";
  }
}
$("#btn-update").onclick = () => updatePruefen(true);

// ============================================================ Tastenkürzel
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return modalZu();
  const mod = MAC ? e.metaKey : e.ctrlKey;
  if (!mod) return;
  const imFeld = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key.toLowerCase() === "z" && !imFeld) {
    e.preventDefault();
    zurueck(e.shiftKey ? "redo" : "undo");
  }
  if (e.key.toLowerCase() === "s") {
    e.preventDefault();
    standSichern("Von Hand gesichert");
    toast("Stand gesichert");
  }
});

// ============================================================ Start
function alles() {
  renderListe();
  renderEditor();
  renderVorschau();
}
(async () => {
  try {
    $("#app-version").textContent = T?.app ? await T.app.getVersion() : "Vorschau (Browser)";
  } catch (e) {}
  setTimeout(() => updatePruefen(false), 2500);
})();
if (!inApp()) $("#bild-hinweis").hidden = false;
alles();
faelligHinweis();
