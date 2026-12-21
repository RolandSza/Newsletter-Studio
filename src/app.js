import { buildEmail as baueEmail, buildText as baueText, gaTags, esc } from "./email.js";
import { runChecks, pruefeBilder } from "./checks.js";
import { BAUSTEINE, GRUPPEN, VORLAGEN, neuerBaustein } from "./vorlagen.js";
import * as KI from "./gemini.js";
import { vonShopLink, alleBilder, bildMerken, bildVergessen, eigeneBilder, inApp } from "./produkt.js";
import { paketDateien, speichereOrdner, blogHtml, kannSpeichern } from "./export.js";
import { PLAN_2027, STREAMS } from "./plan2027.js";
import * as A from "./ablage.js";
import { ICON, bausteinIcon } from "./icons.js";
import * as D from "./design.js";
import { planeAbgleich } from "./abgleich.js";

const KEY = "ep_studio_v1";
const KEY_VERLAUF = "ep_verlauf_v1";
const KEY_PLAN = "ep_plan_v1";
const KEY_PROFIL = "ep_profil_v1";
const KEY_SYNC = "ep_sync_v1";
const KEY_LOESCH = "ep_loesch_v1";
const KEY_STANDARDS = "ep_standards_v1";
const STATUS = ["In Arbeit", "Zur Freigabe", "Freigegeben", "Versendet"];
const STATUS_KLASSE = { "In Arbeit": "s-arbeit", "Zur Freigabe": "s-freigabe", Freigegeben: "s-frei", Versendet: "s-versendet" };
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const T = window.__TAURI__;
const MAC = /Mac/i.test(navigator.platform);

D.anwenden();
// Symbole in statischen Knöpfen (index.html) einsetzen
document.querySelectorAll(".ic-slot").forEach((el) => (el.innerHTML = ICON[el.dataset.ic] || ""));

// ============================================================ Daten
const lesen = (k, d) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? d;
  } catch (e) {
    return d;
  }
};
const ich = () => lesen(KEY_PROFIL, {}).name || "";
const FUSS_STANDARD = { zeile: "", firma: "EP Verpackungs GmbH · Linzerstraße 30a · 4650 Edt bei Lambach · Österreich", webseite: true };
const standards = () => {
  const s = lesen(KEY_STANDARDS, {});
  return { webLink: "", bewertungLink: "https://maps.google.com/?cid=13828383513415045324", bewertungStandard: true, ...s, fuss: { ...FUSS_STANDARD, ...(s.fuss || {}) } };
};
// Fußzeile kommt immer aus den Einstellungen (für alle Newsletter gleich)
const mitFuss = (n) => ({ ...n, fuss: standards().fuss });
const buildEmail = (n, opt) => baueEmail(mitFuss(n), opt);
const buildText = (n) => baueText(mitFuss(n));
let db = laden();
let offen = new Set();
let zuletztOffen = null;
function laden() {
  const d = lesen(KEY, null);
  if (d && Array.isArray(d.newsletter)) return d;
  const start = ausVorlage("branche");
  start.beispiel = start.geaendert; // Beispiel – wird nicht auf den Server geladen, solange unverändert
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
      abgleichBald();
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
    kopf: { art: "standard", url: "", alt: "", link: "" },
    webversion: true,
    webLink: standards().webLink,
    bewertung: standards().bewertungStandard !== false,
    bewertungLink: standards().bewertungLink,
    erstelltVon: ich(),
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
  Object.assign(n, alt, { geaendert: Date.now() });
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
function toast(msg, lang, aktion) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${aktion ? `<button class="toast-btn">${esc(aktion.text)}</button>` : ""}`;
  t.classList.add("show");
  t.classList.toggle("mit-aktion", !!aktion);
  if (aktion) t.querySelector(".toast-btn").onclick = () => (t.classList.remove("show"), aktion.fn());
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), aktion ? 8000 : lang ? 4500 : 2300);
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

// Alte Einstellung (bis 0.2.0 wurde das neueste, oft langsame Vorschau-Modell fest gespeichert) → Automatisch
(() => {
  const e = KI.einstellungen();
  if (e.schluessel && !e.wahl) {
    delete e.modell;
    e.wahl = "auto";
    KI.speichereEinstellungen(e);
  }
  // Ab 0.4: Lite ist für kurze Aufgaben da, das volle Flash für lange Texte (mit automatischem Ersatz)
  if (e.schluessel && !e.v04) {
    if (e.wahl && /lite/i.test(e.wahl)) (e.wahlSchnell = e.wahl), (e.wahl = "auto");
    e.v04 = true;
    KI.speichereEinstellungen(e);
  }
  // Ab 0.4.1: Flash-Lite für alles (das volle Flash ist in der Gratis-Stufe zu knapp)
  if (e.schluessel && !e.v041) {
    e.wahl = "lite";
    e.wahlSchnell = "auto";
    e.v041 = true;
    KI.speichereEinstellungen(e);
  }
})();
KI.beiErsatz((m) => toast(`Das große KI-Modell ist für heute aufgebraucht – diesmal schreibt ${m}.`, true));
// Freigegebene Newsletter als Stil-Muster für die KI (sonst die freigegebenen Standardvorlagen)
KI.setzeBeispiele(() => {
  const ein = (n) => (n.bausteine || []).find((b) => b.typ === "einleitung" && b.text);
  const eigene = db.newsletter
    .filter((n) => ["Freigegeben", "Versendet"].includes(n.status) && ein(n))
    .sort((a, b) => (b.versand || "").localeCompare(a.versand || ""))
    .map((n) => ein(n));
  const standard = ["termine", "branche"].map((id) => ein(VORLAGEN.find((v) => v.id === id).erstelle())).filter(Boolean);
  return [...eigene, ...standard].slice(0, 2).map((b) => ({ ueberschrift: b.ueberschrift, text: b.text }));
});

// ============================================================ Gemeinsamer Ordner (Server)
// Jeder Newsletter ist eine Datei im Server-Ordner. Abgleich alle 15 Sekunden und nach jeder Änderung.
// Neueste Änderung gewinnt; die ältere Fassung landet sicherheitshalber im „Verlauf“.
const sperrenFremd = {}; // id → {wer, zeit} – andere Computer, die den Newsletter offen haben
const trotzdem = new Set();
let eigeneSperre = null;
let abgleichLaeuft = false, abgleichTimer, zuletztAbgeglichen = 0, serverOk = null;
function syncStatus(text, art) {
  const el = $("#sync-state");
  if (!el) return;
  el.textContent = text;
  el.className = "sync " + (art || "");
  el.hidden = !text;
}
function abgleichBald(ms = 1500) {
  if (!A.ordner()) return;
  clearTimeout(abgleichTimer);
  abgleichTimer = setTimeout(abgleich, ms);
}
const imEditorAmTippen = () => document.activeElement?.closest?.("#editor") && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
async function abgleich() {
  if (!A.ordner() || abgleichLaeuft) return;
  abgleichLaeuft = true;
  const synced = lesen(KEY_SYNC, {});
  try {
    // 1. Server lesen (nur geänderte Dateien) und planen
    const remote = await A.alleNewsletter();
    const plan = planeAbgleich({ lokal: db.newsletter, remote, synced, loesch: lesen(KEY_LOESCH, []), aktivId: db.aktiv, tippt: imEditorAmTippen() });
    plan.verlauf.forEach((v) => standSichern(v.grund, v.nl));
    // Objekte des aktiven Newsletters möglichst behalten (Rückgängig-Liste usw.)
    db.newsletter = plan.liste;
    if (plan.neuesAktiv !== db.aktiv) (db.aktiv = plan.neuesAktiv), offen.clear();
    // 2. Eigene Änderungen hochladen – synced erst nach erfolgreichem Schreiben
    for (const n of plan.hochladen) {
      const ziel = db.newsletter.find((x) => x.id === n.id);
      if (ich()) ziel.bearbeitetVon = ich();
      ziel.erstelltVon ||= ich();
      const stand = ziel.geaendert; // Stand beim Schreiben – spätere Eingaben gelten weiter als „ungespeichert“
      await A.speichereNewsletter(ziel);
      plan.synced[n.id] = stand;
    }
    for (const id of plan.grabsteine) await A.speichereNewsletter({ id, geloescht: true, geaendert: Date.now(), von: ich() });
    localStorage.setItem(KEY_LOESCH, "[]");
    // 3. Wer arbeitet gerade woran?
    const sp = await A.alleSperren();
    let sperrWechsel = false;
    for (const id of new Set([...Object.keys(sperrenFremd), ...Object.keys(sp)])) {
      if (!!sperrenFremd[id] !== !!sp[id]) sperrWechsel = true;
      if (sp[id]) sperrenFremd[id] = sp[id];
      else delete sperrenFremd[id];
    }
    if (eigeneSperre && Date.now() - eigeneSperre.zeit > 60000) await sperreFuer(eigeneSperre.id, true);
    await gemeinsameDaten();
    localStorage.setItem(KEY_SYNC, JSON.stringify(plan.synced));
    localStorage.setItem(KEY, JSON.stringify(db));
    zuletztAbgeglichen = Date.now();
    if (serverOk === false) toast("Server wieder erreichbar – alles abgeglichen");
    serverOk = true;
    syncStatus("Server verbunden", "ok");
    if (plan.listeGeaendert || sperrWechsel) renderListe();
    if ((plan.aktivGeaendert || sperrWechsel) && !imEditorAmTippen()) (renderEditor(), renderVorschau());
  } catch (err) {
    if (serverOk !== false) toast("Server nicht erreichbar – Ihre Änderungen bleiben hier gespeichert und werden später übertragen.", true);
    serverOk = false;
    syncStatus("Server nicht erreichbar", "fehler");
  }
  abgleichLaeuft = false;
}
// Sperre: „ich habe diesen Newsletter offen“ – andere sehen das und bearbeiten ihn nicht gleichzeitig
async function sperreFuer(id, erneuern) {
  if (!A.ordner() || !ich()) return;
  try {
    if (eigeneSperre && eigeneSperre.id !== id) {
      await A.sperreLoesen(eigeneSperre.id);
      eigeneSperre = null;
    }
    if (sperrenFremd[id] && !trotzdem.has(id)) return;
    if (!eigeneSperre || erneuern) {
      await A.sperreSetzen(id, ich());
      eigeneSperre = { id, zeit: Date.now() };
    }
  } catch (e) {}
}
window.addEventListener("beforeunload", () => {
  if (eigeneSperre) A.sperreLoesen(eigeneSperre.id).catch(() => {});
});
// Jahresplan und eigene Bilder für alle
async function planTeilen() {
  await A.schreibeGemeinsam("jahresplan", { zeit: Date.now(), von: ich(), plan: lesen(KEY_PLAN, null), streams: lesen(KEY_STREAMS, null), info: lesen("ep_plan_info_v1", {}) });
  localStorage.setItem("ep_plan_zeit_v1", String(Date.now()));
}
async function gemeinsameDaten() {
  const jp = await A.liesGemeinsam("jahresplan");
  const lokalZeit = Number(localStorage.getItem("ep_plan_zeit_v1") || 0);
  if (jp && jp.zeit > lokalZeit && jp.plan) {
    localStorage.setItem(KEY_PLAN, JSON.stringify(jp.plan));
    if (jp.streams) localStorage.setItem(KEY_STREAMS, JSON.stringify(jp.streams));
    localStorage.setItem("ep_plan_info_v1", JSON.stringify({ ...(jp.info || {}), von: jp.von }));
    localStorage.setItem("ep_plan_zeit_v1", String(jp.zeit));
    if ($("#view-plan").classList.contains("active")) renderPlan();
  } else if (!jp && lesen(KEY_PLAN, null)) await planTeilen();
  // Newsletter-Standards (Fußzeile, Links): neueste Fassung gilt für alle
  const rs = await A.liesGemeinsam("standards");
  const ls = lesen(KEY_STANDARDS, null);
  if (rs && (!ls || (rs.zeit || 0) > (ls.zeit || 0))) localStorage.setItem(KEY_STANDARDS, JSON.stringify(rs));
  else if (ls && ls.zeit && (!rs || ls.zeit > (rs.zeit || 0))) await A.schreibeGemeinsam("standards", ls);
  // eigene Vorlagen: zusammenführen (gelöschte bleiben als Grabstein)
  const rv = (await A.liesGemeinsam("vorlagen"))?.vorlagen || [];
  const lv = lesen(KEY_VORLAGEN, []);
  const vMap = new Map();
  [...rv, ...lv].forEach((v) => {
    const alt = vMap.get(v.id);
    if (!alt || (v.zeit || 0) > (alt.zeit || 0)) vMap.set(v.id, v);
  });
  const vAlle = [...vMap.values()];
  if (JSON.stringify(vAlle) !== JSON.stringify(lv)) localStorage.setItem(KEY_VORLAGEN, JSON.stringify(vAlle));
  if (JSON.stringify(vAlle) !== JSON.stringify(rv)) await A.schreibeGemeinsam("vorlagen", { zeit: Date.now(), vorlagen: vAlle });
  // eigene Bilder: zusammenführen
  const rb = (await A.liesGemeinsam("bilder"))?.bilder || [];
  const lokal = eigeneBilder();
  const alle = [...lokal];
  rb.forEach((b) => !alle.some((x) => x.url === b.url) && alle.push(b));
  if (alle.length !== lokal.length) localStorage.setItem("ep_bilder_v1", JSON.stringify(alle));
  if (alle.length !== rb.length) await A.schreibeGemeinsam("bilder", { zeit: Date.now(), bilder: alle });
}
setInterval(() => A.ordner() && abgleich(), 15000);
window.addEventListener("focus", () => abgleichBald(300));

// ============================================================ Kurzanleitung
const KEY_INTRO = "ep_intro_v1";
function einfuehrung(immer) {
  if (!immer && localStorage.getItem(KEY_INTRO)) return;
  modal(
    "Willkommen im Newsletter Studio",
    `<div class="intro">
      <div class="intro-schritt"><b>1</b><div><strong>Newsletter wählen oder anlegen</strong><span>Links in der Liste – oder im Tab „Jahresplan“ auf „Anlegen“ klicken.</span></div></div>
      <div class="intro-schritt"><b>2</b><div><strong>Texte und Bilder eintragen</strong><span>In der Mitte. Ein Klick auf einen Bereich in der Vorschau öffnet die passende Stelle. Bilder holen Sie per Shop-Link.</span></div></div>
      <div class="intro-schritt"><b>3</b><div><strong>Mit KI-Hilfe schneller schreiben</strong><span>Vorschläge für Betreff und Vorschautext, Text aus Stichpunkten, KI-Korrektur. Die Ergebnisse erscheinen rechts – Sie können dabei weiterarbeiten.</span></div></div>
      <div class="intro-schritt"><b>4</b><div><strong>Prüfen und exportieren</strong><span>Unten rechts: „Prüfen“, dann „Export-Paket“ oder „HTML kopieren“ für SuperMailer.</span></div></div>
      <div class="feld" style="margin-top:6px"><label>Wie heißen Sie?</label><input id="intro-name" value="${esc(ich())}" placeholder="Vorname genügt"><span class="hilfe">Damit Kolleginnen und Kollegen sehen, wer woran arbeitet.</span></div>
      <p class="hilfe">Alles wird automatisch gespeichert. Fehler lassen sich mit „Rückgängig“ (Pfeil oben) zurücknehmen. Diese Anleitung finden Sie jederzeit unter Einstellungen.</p>
      <div class="row-btns"><button class="btn btn-primary" id="intro-ok">Los geht’s</button>${A.kannOrdner() && !A.ordner() ? `<button class="btn" id="intro-ordner">Gemeinsamen Ordner einrichten</button>` : ""}${KI.istBereit() ? "" : `<button class="btn" id="intro-ki">KI-Hilfe einrichten</button>`}</div>
    </div>`
  );
  localStorage.setItem(KEY_INTRO, "1");
  const nameMerken = () => {
    const name = $("#intro-name").value.trim().slice(0, 30);
    if (name) localStorage.setItem(KEY_PROFIL, JSON.stringify({ name }));
    $("#wer-bin-ich").innerHTML = ich() ? ICON.person + esc(ich()) : "";
  };
  $("#intro-ok").onclick = () => (nameMerken(), modalZu(), renderListe());
  if ($("#intro-ki")) $("#intro-ki").onclick = () => (nameMerken(), modalZu(), zeigeTab("einstellungen"));
  if ($("#intro-ordner")) $("#intro-ordner").onclick = () => (nameMerken(), modalZu(), zeigeTab("einstellungen"), setTimeout(() => $("#ordner-waehlen").scrollIntoView({ block: "center" }), 100));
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
let listeFilter = "alle";
let archivOffen = false;
function renderListe() {
  const q = ($("#suche").value || "").toLowerCase();
  const geteilt = !!A.ordner() && !!ich();
  $("#liste-filter").hidden = !geteilt;
  $$("#liste-filter button").forEach((b) => b.classList.toggle("active", b.dataset.f === listeFilter));
  const items = db.newsletter
    .filter((n) => !q || (n.titel + " " + n.betreff + " " + n.zielgruppe).toLowerCase().includes(q))
    .filter((n) => !geteilt || listeFilter === "alle" || n.erstelltVon === ich() || n.bearbeitetVon === ich() || !n.erstelltVon)
    .sort((a, b) => (a.versand || "9").localeCompare(b.versand || "9"));
  const karte = (n) => `<div class="nl-item ${n.id === db.aktiv ? "active" : ""}" data-id="${n.id}">
        <div class="nl-titel"><span>${esc(n.titel)}</span><button class="nl-weg" data-weg="${n.id}" title="Newsletter löschen">${ICON.x}</button></div>
        <div class="nl-meta"><span>${n.versand ? datumText(n.versand) : "ohne Datum"}</span><span class="status ${STATUS_KLASSE[n.status] || ""}">${esc(n.status)}</span></div>
        ${geteilt && (n.bearbeitetVon || n.erstelltVon) ? `<div class="nl-wer">${sperrenFremd[n.id] ? `<span class="rot"><i class="punkt"></i>${esc(sperrenFremd[n.id].wer)} arbeitet gerade daran</span>` : `zuletzt: ${esc(n.bearbeitetVon || n.erstelltVon)}`}</div>` : ""}
      </div>`;
  // Versendete Newsletter wandern ins Archiv (nach Monat gruppiert)
  const aktuell = items.filter((n) => n.status !== "Versendet" || n.id === db.aktiv && !archivOffen);
  const archiv = items.filter((n) => !aktuell.includes(n)).sort((a, b) => (b.versand || "").localeCompare(a.versand || ""));
  const MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  const monat = (iso) => (iso ? `${MONATE[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : "Ohne Datum");
  let archivHtml = "";
  if (archiv.length) {
    let letzter = "";
    archivHtml = `<button class="archiv-kopf ${archivOffen ? "offen" : ""}" data-archiv>${ICON.pfeil}Archiv – versendet <span>${archiv.length}</span></button>`;
    if (archivOffen)
      archivHtml += `<div class="archiv">${archiv
        .map((n) => {
          const m = monat(n.versand);
          const kopf = m !== letzter ? `<div class="monat-kopf">${m}</div>` : "";
          letzter = m;
          return kopf + karte(n);
        })
        .join("")}</div>`;
  }
  $("#nl-liste").innerHTML = (aktuell.map(karte).join("") || `<p class="muted leer-hinweis">${q ? "Nichts gefunden." : "Noch keine offenen Newsletter."}</p>`) + archivHtml;
}
$("#nl-liste").onclick = (e) => {
  if (e.target.closest("[data-archiv]")) return (archivOffen = !archivOffen), renderListe();
  const weg = e.target.closest("[data-weg]");
  if (weg) return nlLoeschen(weg.dataset.weg);
  const it = e.target.closest(".nl-item");
  if (!it) return;
  db.aktiv = it.dataset.id;
  offen.clear();
  speichern();
  alles();
};
$("#suche").oninput = renderListe;
$("#liste-filter").onclick = (e) => {
  const b = e.target.closest("[data-f]");
  if (!b) return;
  listeFilter = b.dataset.f;
  renderListe();
};
// Löschen mit Rückfrage – und 8 Sekunden lang „Rückgängig“
async function nlLoeschen(id) {
  const n = db.newsletter.find((x) => x.id === id);
  if (!n) return;
  if (!(await frage(`Newsletter „${n.titel}“ löschen?`, "Löschen"))) return;
  const pos = db.newsletter.indexOf(n);
  const warAktiv = db.aktiv === id;
  standSichern("Vor dem Löschen", n);
  db.newsletter.splice(pos, 1);
  localStorage.setItem(KEY_LOESCH, JSON.stringify([...lesen(KEY_LOESCH, []).filter((x) => x !== id), id]));
  if (!db.newsletter.length) db.newsletter.push(ausVorlage("leer"));
  if (warAktiv) {
    db.aktiv = db.newsletter[Math.min(pos, db.newsletter.length - 1)].id;
    offen.clear();
  }
  speichern();
  alles();
  toast(`„${n.titel}“ gelöscht`, false, {
    text: "Rückgängig",
    fn: () => {
      db.newsletter.splice(pos, 0, n);
      n.geaendert = Date.now();
      localStorage.setItem(KEY_LOESCH, JSON.stringify(lesen(KEY_LOESCH, []).filter((x) => x !== n.id)));
      if (warAktiv) db.aktiv = n.id;
      speichern();
      alles();
      toast("Wiederhergestellt");
    },
  });
}
// Eigene Vorlagen (aus guten Newslettern gespeichert, über den gemeinsamen Ordner für alle)
const KEY_VORLAGEN = "ep_vorlagen_v1";
const eigeneVorlagen = () => lesen(KEY_VORLAGEN, []).filter((v) => !v.geloescht);
function alsVorlageSpeichern() {
  const n = aktiv();
  modal(
    "Als Vorlage speichern",
    `<p class="muted" style="margin-top:0">Aufbau, Texte und Bilder dieses Newsletters werden zur Vorlage. Beim nächsten „Neuer Newsletter“ steht sie zur Auswahl – ${A.ordner() ? "für alle im Team" : "auf diesem Computer"}.</p>
     <div class="feld"><label>Name der Vorlage</label><input id="vl-name" value="${esc(n.titel)}" maxlength="50"></div>
     <div class="feld"><label>Wofür? (kurz)</label><input id="vl-besch" placeholder="z. B. Saison-Newsletter für Bäckereien mit Fristen" maxlength="90"></div>
     <div class="row-btns"><button class="btn btn-primary" id="vl-ok">Speichern</button></div>`
  );
  $("#vl-name").select();
  $("#vl-ok").onclick = () => {
    const kopie = JSON.parse(JSON.stringify(n));
    ["id", "status", "planNr", "versand", "erstelltVon", "bearbeitetVon", "exportiert", "beispiel", "geaendert"].forEach((k) => delete kopie[k]);
    const liste = lesen(KEY_VORLAGEN, []);
    liste.push({ id: neueId("v"), name: $("#vl-name").value.trim() || n.titel, beschreibung: $("#vl-besch").value.trim(), von: ich(), zeit: Date.now(), nl: kopie });
    localStorage.setItem(KEY_VORLAGEN, JSON.stringify(liste));
    modalZu();
    toast("Vorlage gespeichert");
    abgleichBald(300);
  };
}
function ausEigenerVorlage(v) {
  const nl = JSON.parse(JSON.stringify(v.nl));
  nl.bausteine.forEach((b) => (b.id = neueId("b")));
  return { ...nl, id: neueId("n"), status: "In Arbeit", versand: "", erstelltVon: ich(), geaendert: Date.now() };
}
$("#btn-neu").onclick = () => {
  const eigene = eigeneVorlagen();
  modal(
    "Neuer Newsletter",
    `<p class="muted" style="margin-top:0">Womit möchten Sie starten? Alles lässt sich danach frei ändern. Newsletter aus dem Jahresplan legen Sie am besten im Tab „Jahresplan“ an.</p>
     ${eigene.length ? `<h4 class="gruppe">Eigene Vorlagen</h4><div class="vorlagen">${eigene.map((v) => `<div class="vorlage eigen" data-ev="${v.id}"><strong>${esc(v.name)}</strong><span>${esc(v.beschreibung || "")}${v.von ? ` · von ${esc(v.von)}` : ""}</span><button class="vorlage-weg" data-evweg="${v.id}" title="Vorlage löschen">${ICON.x}</button></div>`).join("")}</div><h4 class="gruppe">Standard</h4>` : ""}
     <div class="vorlagen">${VORLAGEN.map((v) => `<button class="vorlage" data-v="${v.id}"><strong>${esc(v.name)}</strong><span>${esc(v.beschreibung)}</span></button>`).join("")}</div>`,
    eigene.length > 0
  );
  $("#modal-body").onclick = async (e) => {
    const weg = e.target.closest("[data-evweg]");
    if (weg) {
      e.stopPropagation();
      const v = eigeneVorlagen().find((x) => x.id === weg.dataset.evweg);
      if (!v || !(await frage(`Vorlage „${v.name}“ löschen?`, "Löschen"))) return $("#btn-neu").click();
      localStorage.setItem(KEY_VORLAGEN, JSON.stringify(lesen(KEY_VORLAGEN, []).map((x) => (x.id === v.id ? { id: v.id, geloescht: true, zeit: Date.now() } : x))));
      abgleichBald(300);
      return $("#btn-neu").click();
    }
    const ev = e.target.closest("[data-ev]");
    const b = e.target.closest(".vorlage[data-v]");
    if (!ev && !b) return;
    const nl = ev ? ausEigenerVorlage(eigeneVorlagen().find((x) => x.id === ev.dataset.ev)) : ausVorlage(b.dataset.v);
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
  const ki = opt.ki ? `<button class="ki-btn" data-ki="${opt.ki}" data-pfad="${pfad}" title="KI-Hilfe">${ICON.ki}${esc(opt.kiText || "KI")}</button>` : "";
  const ctl =
    typ === "textarea"
      ? `<textarea data-p="${pfad}" rows="${opt.rows || 4}" placeholder="${esc(opt.ph || "")}">${esc(wert)}</textarea>`
      : typ === "select"
      ? `<select data-p="${pfad}">${opt.optionen.map((o) => `<option ${o === wert ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : `<input type="${typ}" data-p="${pfad}" value="${esc(wert)}" placeholder="${esc(opt.ph || "")}">`;
  const info = opt.info ? ` <span class="info" tabindex="0" data-tip="${esc(opt.info)}">?</span>` : "";
  return `<div class="feld"><label><span>${label}${info}</span><span class="label-rechts">${zaehler}${ki}</span></label>${ctl}${opt.hilfe ? `<span class="hilfe">${opt.hilfe}</span>` : ""}</div>`;
}
const check = (label, pfad, wert) => `<label class="check"><input type="checkbox" data-p="${pfad}" ${wert ? "checked" : ""}> ${label}</label>`;
const umformMenu = (pfad) =>
  `<div class="ki-leiste"><span class="ki-label">${ICON.ki}KI</span>${Object.entries(KI.UMFORMULIEREN)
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
    b.typ === "ps" ? b.text :
    b.typ === "produkt" ? b.titel :
    b.typ === "vorteile" ? (b.punkte || []).filter(Boolean).join(" · ") :
    b.typ === "hinweis" ? b.titel || b.text :
    b.typ === "zitat" ? b.name || b.text :
    b.typ === "spalten3" ? (b.items || []).map((i) => i.titel).filter(Boolean).join(" · ") :
    b.typ === "farbflaeche" ? b.titel : "";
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
      ${feld(`${nr ? `Foto ${nr} – ` : ""}Bild-Adresse`, P + "url", it.url, { ph: "https://www.europack-world.com/…", info: "Die Internet-Adresse des Bildes. Am einfachsten: oben den Shop-Link einfügen und „Holen“ klicken – oder „Bibliothek“." })}
      <div class="zwei">${feld(gross ? "Alt-Text" : "Beschriftung", gross ? P + "alt" : P + "titel", gross ? it.alt : it.titel, gross ? { info: "Kurze Beschreibung des Bildes. Wird angezeigt, wenn Bilder blockiert sind, und vorgelesen für Blinde." } : {})}${gross ? feld("Link beim Klick", P + "link", it.link) : feld("Alt-Text", P + "alt", it.alt, { info: "Kurze Beschreibung des Bildes. Wird angezeigt, wenn Bilder blockiert sind, und vorgelesen für Blinde." })}</div>
      ${gross ? "" : feld("Link beim Klick", P + "link", it.link)}
    </div>
  </div>`;
}

function bausteinBody(b, i) {
  const P = `b.${i}.`;
  switch (b.typ) {
    case "einleitung":
      return (
        `<div class="ki-box"><button class="btn btn-ki" data-act="ki-stichpunkte" data-i="${i}">${ICON.ki}Text aus Stichpunkten schreiben</button><span class="hilfe">Gemini schreibt Dachzeile, Überschrift und Brief im Europack-Ton.</span></div>` +
        feld("Dachzeile (klein, rot)", P + "dachzeile", b.dachzeile, { ph: "z. B. Ostern 2027", info: "Die kleine rote Zeile über der Überschrift. 2–4 Wörter, sagt worum es geht." }) +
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
            (z, k) => `<div class="zeile"><input data-p="${P}zeilen.${k}.datum" value="${esc(z.datum)}" placeholder="Mo, 01.02.2027"><input data-p="${P}zeilen.${k}.text" value="${esc(z.text)}" placeholder="Beschreibung"><button class="btn-text gefahr" data-act="zeile-weg" data-i="${i}" data-k="${k}" title="Zeile entfernen">${ICON.x}</button></div>`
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
      return fotoItem(b, P, 0, true) + feld("Bildunterschrift (optional)", P + "unterschrift", b.unterschrift, { ph: "z. B. Unsere neuen Geschenkboxen für den Advent" });
    case "fotos3":
      return (b.items || []).map((it, k) => fotoItem(it, `${P}items.${k}.`, k + 1, false)).join("") + check("Feiner Rahmen (für Fotos mit weißem Hintergrund)", P + "rahmen", b.rahmen);
    case "spalten3":
      return (b.items || [])
        .map(
          (it, k) => `<div class="spalte-item">
            <div class="spalte-kopf">Spalte ${k + 1}</div>
            <div class="foto-item">
              <div class="foto-thumb" style="background-image:url('${esc(it.url)}')"></div>
              <div>
                <div class="shoplink"><input data-shoplink="${P}items.${k}." placeholder="Shop-Link (Produkt oder Kategorie) …"><button class="btn btn-klein btn-primary" data-act="shop-holen" data-pfad="${P}items.${k}." data-typ="spalte">Holen</button><button class="btn btn-klein" data-act="bibliothek" data-pfad="${P}items.${k}.">Bibliothek</button></div>
                ${feld("Titel (fett)", `${P}items.${k}.titel`, it.titel, { ph: "z. B. Tragetaschen" })}
              </div>
            </div>
            ${feld("Kurzer Text", `${P}items.${k}.text`, it.text, { typ: "textarea", rows: 2, ph: "1–2 Sätze" })}
            <div class="zwei">${feld("Link-Text", `${P}items.${k}.linktext`, it.linktext, { ph: "Mehr erfahren" })}${feld("Link", `${P}items.${k}.link`, it.link, { ph: "https://www.europack-world.com/…" })}</div>
            <details class="mehr"><summary>Bild-Einstellungen</summary>${feld("Bild-Adresse", `${P}items.${k}.url`, it.url)}${feld("Alt-Text", `${P}items.${k}.alt`, it.alt)}</details>
          </div>`
        )
        .join("");
    case "farbflaeche":
      return (
        `<div class="feld"><label>Farbe</label><div class="seg">${[["beige", "Beige (ruhig)"], ["rot", "Europack-Rot (auffällig)"]].map(([w, t]) => `<button class="seg-btn ${b.farbe === w ? "active" : ""}" data-setze="${P}farbe" data-wert="${w}">${t}</button>`).join("")}</div></div>` +
        feld("Überschrift", P + "titel", b.titel, { ph: "z. B. Unsere Themenwelten" }) +
        feld("Text", P + "text", b.text, { typ: "textarea", rows: 3 }) +
        umformMenu(P + "text") +
        `<div class="zwei">${feld("Button-Text", P + "buttonText", b.buttonText)}${feld("Link", P + "link", b.link, { ph: "https://www.europack-world.com/…" })}</div>` +
        `<span class="hilfe">Button leer lassen = ohne Button.</span>`
      );
    case "produkt":
      return (
        `<div class="feld"><label>Bild</label><div class="seg">${[["links", "Links"], ["rechts", "Rechts"]].map(([w, t]) => `<button class="seg-btn ${(b.seite || "links") === w ? "active" : ""}" data-setze="${P}seite" data-wert="${w}">${t}</button>`).join("")}</div><span class="hilfe">Tipp: Bei mehreren Produkten abwechselnd links und rechts – am Handy steht das Bild immer oben.</span></div>` +
        `<div class="foto-item">
          <div class="foto-thumb" style="background-image:url('${esc(b.url)}')"></div>
          <div>
            <div class="shoplink">
              <input data-shoplink="${P}" placeholder="Shop-Link zum Produkt einfügen …">
              <button class="btn btn-klein btn-primary" data-act="shop-holen" data-pfad="${P}" data-typ="produkt">Holen</button>
              <button class="btn btn-klein" data-act="bibliothek" data-pfad="${P}">Bibliothek</button>
            </div>
            <span class="hilfe">„Holen“ übernimmt Foto, Name und Link automatisch.</span>
          </div>
        </div>` +
        feld("Produktname", P + "titel", b.titel, { ph: "z. B. Kuchenbox mit Sichtfenster" }) +
        feld("Kurzer Text", P + "text", b.text, { typ: "textarea", rows: 3, ph: "Wofür eignet es sich? Was ist besonders?" }) +
        umformMenu(P + "text") +
        `<div class="zwei">${feld("Link-Text", P + "linktext", b.linktext, { ph: "Zum Produkt" })}${feld("Link", P + "link", b.link, { ph: "https://www.europack-world.com/…" })}</div>` +
        `<details class="mehr"><summary>Bild-Einstellungen</summary>${feld("Bild-Adresse", P + "url", b.url)}${feld("Alt-Text (für Blinde und wenn Bilder blockiert sind)", P + "alt", b.alt)}${check("Feiner Rahmen (für Fotos mit weißem Hintergrund)", P + "rahmen", b.rahmen)}</details>`
      );
    case "vorteile":
      return (
        feld("Titel darüber (optional)", P + "titel", b.titel, { ph: "z. B. Darum Europack" }) +
        `<label class="mini-label">Punkte (leere Zeilen werden nicht angezeigt)</label>` +
        [0, 1, 2, 3].map((k) => `<div class="zeile zeile-1"><span class="haken">✓</span><input data-p="${P}punkte.${k}" value="${esc((b.punkte || [])[k] || "")}" placeholder="${k < 3 ? "Kurzer Vorteil …" : "optional"}"></div>`).join("") +
        `<span class="hilfe">Kurz halten – höchstens eine Zeile pro Punkt. Nur was stimmt.</span>`
      );
    case "hinweis":
      return feld("Titel (rot)", P + "titel", b.titel, { ph: "z. B. Nur noch bis 22.02.2027" }) + feld("Text", P + "text", b.text, { typ: "textarea", rows: 3 }) + umformMenu(P + "text");
    case "zitat":
      return (
        feld("Was hat der Kunde gesagt?", P + "text", b.text, { typ: "textarea", rows: 3, ph: "Ohne Anführungszeichen – die kommen automatisch." }) +
        feld("Name / Firma", P + "name", b.name, { ph: "z. B. Bäckerei Muster, Wels" }) +
        `<span class="hilfe">Nur echte Bewertungen verwenden, z. B. von der Bewertungsseite im Shop (europack-world.com/Bewertungen), und vorher fragen, ob der Name genannt werden darf.</span>`
      );
    case "trenner":
      return `<p class="hilfe" style="margin:0">Eine feine Linie. Keine Einstellungen nötig.</p>`;
  }
  return "";
}

function renderEditor() {
  const n = aktiv();
  if (!n) return;
  n.kopf ||= { art: "standard", url: "", alt: "", link: "" };
  const planInfo = n.planNr ? plan().find((p) => p.nr === n.planNr) : null;
  const bs = n.bausteine
    .map(
      (b, i) => `<div class="bs ${offen.has(b.id) ? "offen" : ""} ${b.aktiv === false ? "aus" : ""}" data-bid="${b.id}" data-i="${i}">
      <div class="bs-kopf" data-act="toggle" data-i="${i}">
        <span class="griff" draggable="true" data-drag="${i}" title="Ziehen zum Verschieben">${ICON.griff}</span>
        <span class="bs-symbol">${bausteinIcon(b.typ)}</span>
        <span class="bs-name">${esc(BAUSTEINE[b.typ]?.name || b.typ)}<span class="bs-vorschau">${kurzInfo(b)}</span></span>
        <label class="schalter" title="${b.aktiv !== false ? "Wird angezeigt – klicken zum Ausblenden" : "Ausgeblendet – klicken zum Anzeigen"}" data-stop><input type="checkbox" data-p="b.${i}.aktiv" ${b.aktiv !== false ? "checked" : ""}><span></span></label>
        <span class="pfeil">${ICON.pfeil}</span>
      </div>
      <div class="bs-body">
        <p class="bs-was">${esc(BAUSTEINE[b.typ]?.was || "")}</p>
        ${bausteinBody(b, i)}
        <div class="bs-fuss">
          <button class="btn-text" data-act="hoch" data-i="${i}" ${i === 0 ? "disabled" : ""}>${ICON.hoch}Nach oben</button>
          <button class="btn-text" data-act="runter" data-i="${i}" ${i === n.bausteine.length - 1 ? "disabled" : ""}>${ICON.runter}Nach unten</button>
          <button class="btn-text" data-act="kopie" data-i="${i}">${ICON.kopie}Kopie</button>
          <button class="btn-text gefahr" data-act="weg" data-i="${i}">${ICON.muell}Entfernen</button>
        </div>
      </div>
    </div>`
    )
    .join("");

  $("#editor").innerHTML = `
    <div class="ed-kopf">
      <input data-p="titel" value="${esc(n.titel)}" title="Name des Newsletters">
      <div class="werkzeuge">
        <button class="ic-btn" id="btn-undo" data-act="undo" title="Rückgängig (${MAC ? "⌘" : "Strg+"}Z)">${ICON.undo}</button>
        <button class="ic-btn" id="btn-redo" data-act="redo" title="Wiederholen">${ICON.redo}</button>
        <span class="trennstrich"></span>
        <button class="ic-btn" data-act="verlauf" title="Frühere Stände">${ICON.uhr}</button>
        <button class="ic-btn" data-act="nl-kopie" title="Newsletter duplizieren">${ICON.kopie}</button>
        <button class="ic-btn" data-act="vorlage" title="Als Vorlage speichern">${ICON.vorlage}</button>
        <button class="ic-btn gefahr" data-act="nl-weg" title="Newsletter löschen">${ICON.muell}</button>
      </div>
    </div>
    <div id="fortschritt"></div>
    ${sperrenFremd[n.id] && !trotzdem.has(n.id) ? `<div class="sperr-hinweis"><strong>${esc(sperrenFremd[n.id].wer)}</strong> hat diesen Newsletter gerade auf einem anderen Computer offen. Damit nichts überschrieben wird, ist er hier nur zum Ansehen.<div class="row-btns" style="margin-top:8px"><button class="btn btn-klein" data-act="trotzdem">Trotzdem bearbeiten</button></div></div>` : ""}
    ${planInfo ? `<div class="plan-hinweis"><strong>Aus dem Jahresplan (Nr. ${planInfo.nr}):</strong> ${esc(planInfo.thema)}${planInfo.mechanik ? ` · ${esc(planInfo.mechanik)}` : ""}${planInfo.notiz ? `<br><span class="muted">${esc(planInfo.notiz)}</span>` : ""}</div>` : ""}
    <div class="sektion">
      <h3>1 · Grunddaten</h3>
      <div class="zwei">${feld("Versanddatum", "versand", n.versand, { typ: "date", info: "Der Tag, an dem der Newsletter in SuperMailer verschickt wird. Wird für die Prüfung der Wochentage und für die GA-Tags verwendet." })}${feld("Status", "status", n.status, { typ: "select", optionen: STATUS, info: "In Arbeit → Zur Freigabe (Chef schaut drüber) → Freigegeben → Versendet. Hilft, den Überblick zu behalten." })}</div>
      <div class="zwei">${feld("Empfänger (Liste in SuperMailer)", "zielgruppe", n.zielgruppe, { ph: "z. B. Alle Kunden", info: "Nur zur Erinnerung, an welche Empfängerliste in SuperMailer der Newsletter geht. Kundendaten selbst kommen nie in diese App." })}${feld("Kurzname für die Auswertung", "thema", n.thema, { ph: "z. B. Ostern_Baecker", info: "Ohne Leerzeichen. Daraus entsteht der GA-Tag „Kampagne“, damit man in Google Analytics sieht, wie viele über diesen Newsletter in den Shop kamen." })}</div>
      <span class="hilfe">Der Kurzname landet in den GA-Tags, damit man später in Google Analytics sieht, was dieser Newsletter gebracht hat.</span>
    </div>
    <div class="sektion">
      <h3>2 · So erscheint er im Postfach</h3>
      ${feld("Betreff", "betreff", n.betreff, { max: 45, ki: "betreff", kiText: "Vorschläge", info: "Die fette Zeile im Postfach. Entscheidet, ob die Mail geöffnet wird. Am Handy werden nur ca. 45 Zeichen angezeigt.", hilfe: "Kurz, damit er am Handy ganz sichtbar ist. Höchstens ein Emoji am Ende." })}
      ${feld("Vorschautext", "preheader", n.preheader, { typ: "textarea", rows: 2, max: 110, min: 80, ki: "preheader", kiText: "Vorschläge", info: "Die graue Zeile unter dem Betreff im Postfach (auch „Preheader“). Ergänzt den Betreff – nicht wiederholen. Im Newsletter selbst ist er unsichtbar.", hilfe: "Steht im Postfach neben dem Betreff. Ideal 80–110 Zeichen." })}
    </div>
    <div class="sektion">
      <h3>3 · Kopf & Extras</h3>
      <div class="feld"><label>Kopfbereich</label><div class="seg">${[["standard", "Standard"], ["banner", "Mit Banner (Events)"]].map(([w, t]) => `<button class="seg-btn ${(n.kopf?.art || "standard") === w ? "active" : ""}" data-setze="kopf.art" data-wert="${w}">${t}</button>`).join("")}</div>
        <span class="hilfe">Standard für fast alle Newsletter. Das Banner ist für besondere Anlässe (Messe, Jubiläum, große Aktion) – es erscheint groß oben in der Karte, das Logo bleibt darüber.</span></div>
      ${n.kopf?.art === "banner" ? `<div class="foto-item">
          <div class="foto-thumb" style="background-image:url('${esc(n.kopf.url || "")}')"></div>
          <div>
            <div class="shoplink"><button class="btn btn-klein" data-act="bibliothek" data-pfad="kopf." data-gross="1">Aus Bibliothek</button></div>
            ${feld("Banner-Bild (Adresse)", "kopf.url", n.kopf.url, { ph: "https://…", info: "Am besten 1200 × 500 Pixel (wird 600 × 250 angezeigt). Wichtige Texte nicht nur ins Bild schreiben – sie fehlen, wenn Bilder blockiert sind." })}
          </div>
        </div>
        <div class="zwei">${feld("Alt-Text", "kopf.alt", n.kopf.alt, { ph: "z. B. Europack auf der Messe 2027" })}${feld("Link beim Klick (optional)", "kopf.link", n.kopf.link)}</div>` : ""}
      ${check("Oben „Im Browser ansehen“ anzeigen (falls die Mail falsch dargestellt wird)", "webversion", n.webversion)}
      ${n.webversion ? feld("Link zur Web-Version", "webLink", n.webLink, { ph: "Platzhalter aus SuperMailer oder Link", info: "Hier den Platzhalter für die Online-/Web-Version aus SuperMailer eintragen (dort unter Platzhalter/Links) – oder den Link zum Blog-Beitrag dieses Newsletters. Den Standard dafür legen Sie unter Einstellungen fest." }) : ""}
      ${check("Unten Bewertungs-Kasten „Zufrieden mit Europack?“ mit Google-Button anzeigen", "bewertung", n.bewertung)}
      <div class="hilfe" style="margin-top:6px">Die Fußzeile (Adresse, Zusatzzeile) gilt für alle Newsletter – <a href="#" data-act="zur-fusszeile">unter Einstellungen bearbeiten</a>.</div>
    </div>
    <div class="sektion">
      <h3>4 · Inhalt <span class="h3-tipp">Baustein anklicken zum Bearbeiten – oder direkt in der Vorschau</span></h3>
      <div id="bs-liste">${bs}</div>
      <button class="btn btn-block btn-plus" data-act="plus">${ICON.plus}Baustein hinzufügen</button>
    </div>`;
  undoKnoepfe();
  $("#editor").classList.toggle("gesperrt", !!sperrenFremd[n.id] && !trotzdem.has(n.id));
  renderFortschritt();
  bilderTesten();
  sperreFuer(n.id);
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
  if (p === "webversion") {
    if (wert && !n.webLink) n.webLink = standards().webLink;
    setTimeout(renderEditor, 0);
  }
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
  const setze = e.target.closest("[data-setze]");
  if (setze) {
    const n = aktiv();
    merkeVorher();
    setzePfad(n, setze.dataset.setze, setze.dataset.wert);
    n.geaendert = Date.now();
    speichern();
    renderEditor();
    renderVorschau();
    return;
  }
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
      offen.has(id) ? offen.delete(id) : (offen.add(id), (zuletztOffen = id));
      el.closest(".bs").classList.toggle("offen");
      return;
    }
    case "undo": return zurueck("undo");
    case "redo": return zurueck("redo");
    case "verlauf": return zeigeVerlauf();
    case "plus": return bausteinAuswahl();
    case "trotzdem": trotzdem.add(n.id); return renderEditor();
    case "vorlage": return alsVorlageSpeichern();
    case "zur-fusszeile": e.preventDefault(); zeigeTab("einstellungen"); return setTimeout(() => $("#fuss-zeile").scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    case "ki-stichpunkte": return kiStichpunkte(i);
    case "shop-holen": return shopHolen(el);
    case "bibliothek": return bibliothekWaehlen(el.dataset.pfad, !!el.dataset.gross);
  }
  if (act === "nl-weg") return nlLoeschen(n.id);
  if (["hoch", "runter", "kopie", "weg", "zeile-neu", "zeile-weg", "nl-kopie"].indexOf(act) < 0) return;
  merkeVorher();
  if (act === "kopie") {
    const c = JSON.parse(JSON.stringify(bs[i]));
    c.id = neueId("b");
    bs.splice(i + 1, 0, c);
  }
  if (act === "weg") {
    const name = BAUSTEINE[bs[i].typ]?.name || "Baustein";
    bs.splice(i, 1);
    setTimeout(() => toast(`„${name}“ entfernt`, false, { text: "Rückgängig", fn: () => zurueck("undo") }), 0);
  }
  if (act === "hoch" && i > 0) [bs[i - 1], bs[i]] = [bs[i], bs[i - 1]];
  if (act === "runter" && i < bs.length - 1) [bs[i + 1], bs[i]] = [bs[i], bs[i + 1]];
  if (act === "zeile-neu") bs[i].zeilen.push({ datum: "", text: "" });
  if (act === "zeile-weg") bs[i].zeilen.splice(Number(el.dataset.k), 1);
  if (act === "nl-kopie") {
    const c = JSON.parse(JSON.stringify(n));
    c.id = neueId("n");
    c.titel += " (Kopie)";
    c.status = "In Arbeit";
    c.erstelltVon = ich();
    delete c.planNr;
    db.newsletter.push(c);
    db.aktiv = c.id;
    toast("Kopie angelegt");
  }
  n.geaendert = Date.now();
  speichern();
  alles();
});

// ---------- Baustein hinzufügen ----------
const MINI = {
  spalten3: `<span class="m-reihe"><span class="m-spalte"><i class="m-bild"></i><i class="m-zeile kurz"></i></span><span class="m-spalte"><i class="m-bild"></i><i class="m-zeile kurz"></i></span><span class="m-spalte"><i class="m-bild"></i><i class="m-zeile kurz"></i></span></span>`,
  farbflaeche: `<span class="m-flaeche"><i class="m-titel kurz"></i><i class="m-zeile"></i><i class="m-knopf hell"></i></span>`,
  foto: `<i class="m-bild gross"></i>`,
  fotos3: `<span class="m-reihe"><i class="m-bild"></i><i class="m-bild"></i><i class="m-bild"></i></span>`,
  produkt: `<span class="m-reihe"><i class="m-bild"></i><span class="m-spalte"><i class="m-titel"></i><i class="m-zeile"></i><i class="m-zeile kurz rot"></i></span></span>`,
  einleitung: `<i class="m-zeile kurz rot"></i><i class="m-titel"></i><i class="m-zeile"></i><i class="m-zeile"></i>`,
  text: `<i class="m-zeile"></i><i class="m-zeile"></i><i class="m-zeile kurz"></i>`,
  vorteile: `<span class="m-li"><b>✓</b><i class="m-zeile"></i></span><span class="m-li"><b>✓</b><i class="m-zeile"></i></span><span class="m-li"><b>✓</b><i class="m-zeile kurz"></i></span>`,
  termine: `<span class="m-tab"><i class="m-zeile kurz rot"></i><i class="m-zeile"></i></span><span class="m-tab"><i class="m-zeile kurz"></i><i class="m-zeile"></i></span>`,
  hinweis: `<span class="m-kasten rand"><i class="m-zeile kurz rot"></i><i class="m-zeile"></i></span>`,
  button: `<i class="m-knopf"></i>`,
  zitat: `<span class="m-zitat"><i class="m-zeile"></i><i class="m-zeile kurz"></i></span>`,
  trenner: `<i class="m-linie"></i>`,
  infobox: `<span class="m-kasten"><i class="m-zeile kurz"></i><i class="m-zeile"></i></span>`,
  gruss: `<i class="m-zeile kurz"></i><i class="m-titel kurz"></i>`,
  ps: `<i class="m-linie"></i><i class="m-zeile"></i>`,
};
function bausteinAuswahl() {
  const n = aktiv();
  const ref = n.bausteine.find((b) => b.id === zuletztOffen && offen.has(b.id));
  const wo = ref ? `nach „${BAUSTEINE[ref.typ]?.name}“` : "vor dem Gruß";
  modal(
    "Baustein hinzufügen",
    `<p class="muted" style="margin-top:0">Wird ${esc(wo)} eingefügt. Verschieben geht danach mit ↑ ↓ oder durch Ziehen.</p>` +
      GRUPPEN.map(
        (g) => `<h4 class="gruppe">${g}</h4><div class="auswahl-raster">${Object.entries(BAUSTEINE)
          .filter(([, v]) => v.gruppe === g)
          .map(([k, v]) => `<button class="auswahl-karte" data-typ="${k}"><span class="mini">${MINI[k] || ""}</span><strong>${esc(v.name)}</strong><span>${esc(v.hilfe)}</span></button>`)
          .join("")}</div>`
      ).join(""),
    true
  );
  $("#modal-body").onclick = (e) => {
    const k = e.target.closest(".auswahl-karte");
    if (!k) return;
    merkeVorher();
    const bs = n.bausteine;
    const b = neuerBaustein(k.dataset.typ);
    let pos = ref ? bs.indexOf(ref) + 1 : bs.findIndex((x) => x.typ === "gruss");
    if (pos < 0) pos = bs.length;
    bs.splice(pos, 0, b);
    offen.add(b.id);
    zuletztOffen = b.id;
    n.geaendert = Date.now();
    speichern();
    modalZu();
    alles();
    setTimeout(() => oeffneBaustein(b.id), 50);
  };
}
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
    if (btn.dataset.typ === "spalte") {
      ziel.titel = ziel.titel || kurzName(p.titel);
      ziel.alt = p.titel;
    } else if (btn.dataset.typ === "produkt") {
      ziel.titel = String(p.titel).slice(0, 70);
      ziel.alt = p.titel;
    } else if (btn.dataset.gross) ziel.alt = ziel.alt || p.titel;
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
    if (ziel.typ === "produkt") {
      ziel.titel = ziel.titel || b.titel;
      ziel.alt = b.titel;
    } else if (gross) ziel.alt = b.titel;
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

// ============================================================ KI (Seitenleiste)
// Ergebnisse erscheinen neben dem Editor – man kann lesen und gleichzeitig ausbessern.
// Es läuft immer nur eine Anfrage; eine neue bricht die alte ab, alte Antworten werden verworfen.
let kiJob = null;
let kiZaehler = 0;
function kiPanel(titel) {
  const p = $("#ki-panel");
  $("#ki-titel").textContent = titel;
  // Werkzeugleiste oben und Export-Leiste unten bleiben frei
  p.style.top = $(".vorschau-bar").offsetHeight + "px";
  p.style.bottom = $(".export").offsetHeight + "px";
  p.hidden = false;
  return $("#ki-body");
}
function kiAbbrechen() {
  if (kiJob) {
    kiJob.ctl.abort();
    clearInterval(kiJob.uhr);
    kiJob = null;
  }
}
function kiZu() {
  kiAbbrechen();
  $("#ki-panel").hidden = true;
}
$("#ki-x").onclick = kiZu;

// Startet eine KI-Anfrage mit Sekundenanzeige und Abbrechen-Knopf
async function kiLauf(titel, text, arbeit, zeigen, nochmal) {
  kiAbbrechen();
  const body = kiPanel(titel);
  const ctl = new AbortController();
  const id = ++kiZaehler;
  const t0 = Date.now();
  body.innerHTML = `<div class="ki-laedt"><span class="spinner"></span><div><div>${esc(text)}</div><div class="muted"><span id="ki-sek">0</span> Sekunden</div></div><button class="btn btn-klein" id="ki-stop">Abbrechen</button></div>`;
  const uhr = setInterval(() => {
    const el = $("#ki-sek");
    if (el && kiJob?.id === id) el.textContent = Math.round((Date.now() - t0) / 1000);
  }, 500);
  kiJob = { id, ctl, uhr };
  $("#ki-stop").onclick = () => {
    kiAbbrechen();
    body.innerHTML = `<p class="muted">Abgebrochen.</p>${nochmal ? `<button class="btn" id="ki-nochmal">Nochmal versuchen</button>` : ""}`;
    if (nochmal) $("#ki-nochmal").onclick = nochmal;
  };
  try {
    const r = await arbeit(ctl.signal);
    if (kiJob?.id !== id) return;
    clearInterval(uhr);
    kiJob = null;
    zeigen(r, body, Math.round((Date.now() - t0) / 1000));
  } catch (err) {
    if (kiJob?.id !== id || KI.istAbbruch(err)) return;
    clearInterval(uhr);
    kiJob = null;
    body.innerHTML = `<p class="fehler">${esc(err.message)}</p>${nochmal ? `<button class="btn" id="ki-nochmal">Nochmal versuchen</button>` : ""}`;
    if (nochmal) $("#ki-nochmal").onclick = nochmal;
  }
}
const dauer = (s) => `<span class="ki-dauer">fertig in ${s} s</span>`;

// Wert in einen bestimmten Newsletter schreiben (auch wenn inzwischen ein anderer offen ist)
function setzeWert(nlId, pfad, wert) {
  const n = db.newsletter.find((x) => x.id === nlId);
  if (!n) return false;
  if (n.id !== aktiv().id) {
    db.aktiv = n.id;
    offen.clear();
  }
  merkeVorher();
  setzePfad(n, pfad, wert);
  n.geaendert = Date.now();
  const m = pfad.match(/^b\.(\d+)\./);
  if (m && n.bausteine[Number(m[1])]) offen.add(n.bausteine[Number(m[1])].id);
  speichern();
  alles();
  return true;
}
// Feld im Editor zeigen und markieren
function zeigeFeld(pfad, markiere) {
  const m = pfad.match(/^b\.(\d+)\./);
  const n = aktiv();
  if (m && n.bausteine[Number(m[1])]) {
    const id = n.bausteine[Number(m[1])].id;
    if (!offen.has(id)) {
      offen.add(id);
      $(`#editor .bs[data-bid="${id}"]`)?.classList.add("offen");
    }
  }
  const el = $(`#editor [data-p="${pfad}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => {
    el.focus({ preventScroll: true });
    const i = markiere ? String(el.value).indexOf(markiere) : -1;
    if (i >= 0 && el.setSelectionRange) el.setSelectionRange(i, i + markiere.length);
  }, 350);
}

function kiVorschlaege(art, pfad) {
  if (!kiNoetig()) return;
  const n = aktiv();
  const nlId = n.id;
  const max = art === "betreff" ? 45 : 110;
  const nochmal = () => kiVorschlaege(art, pfad);
  kiLauf(
    art === "betreff" ? "Betreff-Vorschläge" : "Vorschautext-Vorschläge",
    "Gemini schreibt Vorschläge …",
    (signal) => (art === "betreff" ? KI.betreffVorschlaege(n, signal) : KI.vorschautextVorschlaege(n, signal)),
    (liste, body, s) => {
      body.innerHTML =
        `<p class="muted ki-zeile">Klicken übernimmt den Vorschlag. ${dauer(s)}</p>` +
        liste.map((t, k) => `<button class="vorschlag" data-k="${k}"><span>${esc(t)}</span><span class="zaehler ${t.length > max ? "zu-lang" : ""}">${t.length}</span></button>`).join("") +
        `<button class="btn" id="ki-neu">Neue Vorschläge</button>`;
      body.onclick = (e) => {
        if (e.target.id === "ki-neu") return nochmal();
        const v = e.target.closest(".vorschlag");
        if (!v) return;
        setzeWert(nlId, pfad, liste[Number(v.dataset.k)]);
        $$(".vorschlag", body).forEach((x) => x.classList.toggle("gewaehlt", x === v));
        toast("Übernommen – mit „Rückgängig“ zurückholbar");
      };
    },
    nochmal
  );
}

function kiUmformulieren(pfad, art) {
  if (!kiNoetig()) return;
  const n = aktiv();
  const nlId = n.id;
  const alt = holePfad(n, pfad) || "";
  if (!String(alt).trim()) return toast("Das Feld ist noch leer");
  const nochmal = () => kiUmformulieren(pfad, art);
  kiLauf(
    `Text: ${KI.UMFORMULIEREN[art]}`,
    "Gemini formuliert um …",
    (signal) => KI.umformulieren(alt, art, signal),
    (neu, body, s) => {
      body.innerHTML = `<p class="muted ki-zeile">Vergleichen und übernehmen. ${dauer(s)}</p>
        <div class="muted klein">Bisher</div><div class="vg-text">${esc(alt)}</div>
        <div class="muted klein" style="margin-top:10px">Neu</div><div class="vg-text neu">${esc(neu)}</div>
        <div class="row-btns" style="margin-top:12px"><button class="btn btn-primary" id="um-ok">Übernehmen</button><button class="btn" id="um-nochmal">Nochmal</button></div>`;
      body.onclick = (e) => {
        if (e.target.id === "um-ok") {
          setzeWert(nlId, pfad, neu);
          body.innerHTML = `<p class="ki-ok">✓ Übernommen – mit „Rückgängig“ zurückholbar.</p>`;
        }
        if (e.target.id === "um-nochmal") nochmal();
      };
    },
    nochmal
  );
}

function kiStichpunkte(i) {
  if (!kiNoetig()) return;
  const n = aktiv();
  const nlId = n.id;
  const bid = n.bausteine[i]?.id;
  const p = n.planNr ? plan().find((x) => x.nr === n.planNr) : null;
  const vorbelegt = p ? [p.thema, p.anlass, p.produkt && "Produkte: " + p.produkt, p.cta && "Ziel: " + p.cta, p.mechanik].filter(Boolean).join("\n") : "";
  kiAbbrechen();
  const body = kiPanel("Text aus Stichpunkten");
  body.innerHTML = `<div class="feld"><label>Worum geht es? Stichpunkte genügen.</label><textarea id="sp-text" rows="7" placeholder="z. B.&#10;Ostern 28.03.2027&#10;Bäckereien und Konditoreien&#10;bedruckte Verpackung bis 01.02. anfragen">${esc(vorbelegt)}</textarea><span class="hilfe">Nur Angaben, die stimmen – die KI erfindet keine Preise oder Fristen, sondern schreibt [bitte ergänzen].</span></div>
     <div class="feld"><label>Länge</label><select id="sp-laenge"><option value="kurz">Kurz</option><option value="mittel" selected>Mittel</option><option value="lang">Ausführlich</option></select></div>
     <button class="btn btn-primary" id="sp-go">${ICON.ki}Schreiben</button>`;
  body.onclick = null;
  $("#sp-go").onclick = () => {
    const sp = $("#sp-text").value.trim();
    if (!sp) return toast("Bitte Stichpunkte eingeben");
    const laenge = $("#sp-laenge").value;
    kiLauf(
      "Text aus Stichpunkten",
      "Gemini schreibt den Text …",
      (signal) => KI.textAusStichpunkten(n, sp, laenge, signal),
      (r, body2, s) => {
        body2.innerHTML = `<p class="muted ki-zeile">${dauer(s)}</p><div class="vg-text neu"><div class="dach">${esc(r.dachzeile)}</div><div class="ueb">${esc(r.ueberschrift)}</div><p style="white-space:pre-line;margin:0">Liebe Kundinnen und Kunden,\n\n${esc(r.text)}</p></div>
          <div class="row-btns" style="margin-top:10px"><button class="btn btn-primary" id="sp-ok">Übernehmen</button><button class="btn" id="sp-zurueck">Stichpunkte ändern</button></div>`;
        body2.onclick = (e) => {
          if (e.target.id === "sp-zurueck") return kiStichpunkte(i);
          if (e.target.id !== "sp-ok") return;
          const nl = db.newsletter.find((x) => x.id === nlId);
          const idx = nl?.bausteine.findIndex((b) => b.id === bid);
          if (!nl || idx < 0) return toast("Der Baustein existiert nicht mehr");
          if (nl.id !== aktiv().id) db.aktiv = nl.id;
          merkeVorher();
          Object.assign(nl.bausteine[idx], { dachzeile: r.dachzeile, ueberschrift: r.ueberschrift, text: r.text });
          offen.add(bid);
          speichern();
          alles();
          body2.innerHTML = `<p class="ki-ok">✓ Übernommen – mit „Rückgängig“ zurückholbar.</p>`;
        };
      },
      () => kiStichpunkte(i)
    );
  };
}

function kiKorrektur() {
  if (!kiNoetig()) return;
  const n = aktiv();
  const nlId = n.id;
  kiLauf(
    "KI-Korrektur",
    "Gemini liest Korrektur …",
    (signal) => KI.pruefen(n, signal),
    (r, body, s) => {
      const f = r.funde;
      body.innerHTML =
        `<p class="ki-zeile">${r.gesamt ? `<strong>${esc(r.gesamt)}</strong> ` : ""}${dauer(s)}</p>` +
        (f.length
          ? `<div class="row-btns" style="margin-bottom:10px">${f.filter((x) => x.passt).length > 1 ? `<button class="btn btn-primary btn-klein" id="kk-alle">Alle ${f.filter((x) => x.passt).length} übernehmen</button>` : ""}</div>` +
            f
              .map(
                (x, k) => `<div class="fund" data-k="${k}">
                  <div class="fund-kopf"><span class="fund-feld">${esc(x.feldname)}</span><span class="muted">${esc(x.problem)}</span></div>
                  <div class="fund-text"><span class="alt">${esc(x.alt)}</span> → <span class="neu">${esc(x.neu) || "<em>(entfernen)</em>"}</span></div>
                  <div class="row-btns">${x.passt ? `<button class="btn btn-klein btn-primary" data-a="ok">Übernehmen</button>` : `<span class="muted klein">Stelle nicht eindeutig – bitte selbst ändern</span>`}<button class="btn btn-klein" data-a="zeigen">Zeigen</button><button class="btn-text btn-klein" data-a="ignorieren">Ignorieren</button></div>
                </div>`
              )
              .join("") +
            `<p class="hilfe">Die KI kann sich irren – „Übernehmen“ lässt sich mit „Rückgängig“ zurücknehmen.</p>`
          : `<p class="ki-ok">✓ Keine Fehler gefunden.</p>`) +
        `<button class="btn" id="kk-neu" style="margin-top:8px">Nochmal prüfen</button>`;
      const uebernehmen = (k) => {
        const x = f[k];
        const nl = db.newsletter.find((y) => y.id === nlId);
        const wert = String(holePfad(nl, x.pfad) ?? "");
        if (!wert.includes(x.alt)) return false;
        setzeWert(nlId, x.pfad, wert.replace(x.alt, x.neu));
        const el = $(`.fund[data-k="${k}"]`, body);
        el.classList.add("erledigt");
        el.querySelector(".row-btns").innerHTML = `<span class="ki-ok klein">✓ übernommen</span>`;
        return true;
      };
      body.onclick = (e) => {
        if (e.target.id === "kk-neu") return kiKorrektur();
        if (e.target.id === "kk-alle") {
          let z = 0;
          f.forEach((x, k) => !$(`.fund[data-k="${k}"]`, body).classList.contains("erledigt") && x.passt && uebernehmen(k) && z++);
          e.target.remove();
          return toast(`${z} Korrekturen übernommen – mit „Rückgängig“ zurückholbar`);
        }
        const btn = e.target.closest("[data-a]");
        if (!btn) return;
        const k = Number(btn.closest(".fund").dataset.k);
        if (btn.dataset.a === "ok") {
          if (!uebernehmen(k)) toast("Die Stelle wurde inzwischen geändert");
        }
        if (btn.dataset.a === "zeigen") zeigeFeld(f[k].pfad, f[k].alt);
        if (btn.dataset.a === "ignorieren") btn.closest(".fund").remove();
      };
    },
    kiKorrektur
  );
}
$("#btn-ki-pruefen").onclick = kiKorrektur;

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
  const handy = $("#rahmen").classList.contains("handy");
  frame.onload = () => {
    const doc = frame.contentDocument;
    // Computer: Vorschau so hoch wie die Mail (Seite scrollt). Handy: festes Handy, Mail scrollt darin.
    frame.style.height = handy ? "" : Math.max(600, doc.documentElement.scrollHeight) + "px";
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
  renderFortschritt();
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
$$(".vorschau-bar .seg-btn").forEach(
  (b) =>
    (b.onclick = () => {
      $$(".vorschau-bar .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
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

// ============================================================ Fortschritt & „Was fehlt noch?“
function offeneSchritte(n) {
  const todo = [];
  const T2 = (schritt, text, ziel) => todo.push({ schritt, text, ziel });
  if (!n.versand) T2(0, "Versanddatum eintragen", "versand");
  if (!n.titel || n.titel === "Neuer Newsletter") T2(0, "Newsletter benennen (ganz oben)", "titel");
  if (!n.betreff) T2(1, "Betreff schreiben – „Vorschläge“ hilft", "betreff");
  else if (n.betreff.length > 45) T2(1, `Betreff kürzen (${n.betreff.length} von 45 Zeichen)`, "betreff");
  const pre = (n.preheader || "").length;
  if (!pre) T2(1, "Vorschautext schreiben – „Vorschläge“ hilft", "preheader");
  else if (pre < 80 || pre > 110) T2(1, `Vorschautext auf 80–110 Zeichen bringen (jetzt ${pre})`, "preheader");
  const bs = n.bausteine || [];
  const ei = bs.findIndex((b) => b.typ === "einleitung" && b.aktiv !== false);
  if (ei < 0) T2(2, "Baustein „Überschrift + Brief“ hinzufügen", "plus");
  else {
    if (!bs[ei].ueberschrift || bs[ei].ueberschrift === "Überschrift") T2(2, "Überschrift schreiben", `b.${ei}.ueberschrift`);
    if (!String(bs[ei].text || "").trim()) T2(2, "Brieftext schreiben – oder „Text aus Stichpunkten“", `b.${ei}.text`);
  }
  bs.forEach((b, i) => {
    if (b.aktiv === false) return;
    const name = BAUSTEINE[b.typ]?.name || "";
    if (b.typ === "fotos3") (b.items || []).forEach((it, k) => !it.url && T2(2, `${name}: Foto ${k + 1} fehlt`, `b.${i}.items.${k}.url`));
    if (b.typ === "foto" && !b.url) T2(2, `${name}: Bild fehlt`, `b.${i}.url`);
    if (b.typ === "spalten3") (b.items || []).forEach((it, k) => !it.url && T2(2, `${name}: Bild in Spalte ${k + 1} fehlt`, `b.${i}.items.${k}.titel`));
    if (b.typ === "produkt" && !b.url) T2(2, `${name}: Shop-Link einfügen und „Holen“`, `b.${i}.titel`);
    if (b.typ === "button" && (!b.text || !b.link)) T2(2, "Button braucht Text und Link", `b.${i}.text`);
    for (const [k, v] of Object.entries(b)) if (typeof v === "string" && /\[bitte ergänzen\]/i.test(v)) T2(2, `„[bitte ergänzen]“ ersetzen (${name})`, `b.${i}.${k}`);
  });
  if (n.kopf?.art === "banner" && !n.kopf.url) T2(2, "Banner-Bild eintragen (oder Kopf auf Standard)", "kopf.url");
  if (n.webversion && !n.webLink) T2(1, "Link zur Web-Version eintragen (oder Häkchen entfernen)", "webLink");
  const fehler = runChecks(n).filter((c) => c.lvl === "err");
  if (!todo.length && fehler.length) T2(3, fehler[0].msg, "pruefen");
  return todo;
}
const SCHRITTE = ["Daten", "Postfach", "Inhalt", "Prüfen", "Fertig"];
function renderFortschritt() {
  const el = $("#fortschritt");
  const n = aktiv();
  if (!el || !n) return;
  const todo = offeneSchritte(n);
  const erledigt = (i) => (i < 4 ? !todo.some((t) => t.schritt === i) && (i < 3 || !todo.length) : !!n.exportiert || ["Freigegeben", "Versendet"].includes(n.status));
  const aktuell = SCHRITTE.findIndex((_, i) => !erledigt(i));
  el.innerHTML =
    `<div class="schritte-leiste">${SCHRITTE.map((t, i) => `<span class="schritt ${erledigt(i) ? "fertig" : i === aktuell ? "jetzt" : ""}"><b>${erledigt(i) ? "✓" : i + 1}</b>${t}</span>`).join("")}</div>` +
    (todo.length
      ? `<div class="fehlt"><div class="fehlt-kopf">Was fehlt noch?</div>${todo
          .slice(0, 3)
          .map((t) => `<button class="fehlt-punkt" data-gehe="${esc(t.ziel)}">→ ${esc(t.text)}</button>`)
          .join("")}${todo.length > 3 ? `<span class="muted klein">und ${todo.length - 3} weitere</span>` : ""}</div>`
      : `<div class="fehlt bereit"><span>✓ Alles ausgefüllt. Jetzt prüfen und exportieren.</span><button class="btn btn-primary btn-klein" data-gehe="fertig">Fertig &amp; exportieren ›</button></div>`);
}
$("#editor").addEventListener("click", (e) => {
  const g = e.target.closest("[data-gehe]");
  if (!g) return;
  const z = g.dataset.gehe;
  if (z === "plus") return bausteinAuswahl();
  if (z === "pruefen") return $("#btn-pruefen").click();
  if (z === "fertig") return fertigAssistent();
  zeigeFeld(z);
});
// Bilder, die nicht laden, sofort sichtbar machen
function bilderTesten() {
  $$("#editor .foto-thumb").forEach((th) => {
    const m = th.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/);
    th.classList.remove("kaputt");
    if (!m || !m[1]) return;
    const img = new Image();
    img.onerror = () => th.classList.add("kaputt");
    img.src = m[1];
  });
}
window.addEventListener("offline", () => toast("Keine Internetverbindung – KI und „Holen“ funktionieren gerade nicht. Alles andere geht weiter.", true));
window.addEventListener("online", () => toast("Wieder online"));

// ============================================================ Fertig-Assistent
async function fertigAssistent() {
  const n = aktiv();
  modal(
    `Fertig? – ${n.titel}`,
    `<div class="assist">
      <section><h4><b>1</b> Automatische Prüfung</h4><div id="as-pruef">${laedt("Prüfe Texte, Wochentage, Links und Bilder …")}</div></section>
      <section><h4><b>2</b> Kurz selbst kontrollieren</h4>
        <label class="check"><input type="checkbox"> Betreff und Vorschautext gelesen – passen sie zusammen?</label>
        <label class="check"><input type="checkbox"> Daten, Fristen und Mengen stimmen (lieber zweimal schauen)</label>
        <label class="check"><input type="checkbox"> Handy-Vorschau angesehen</label>
        <label class="check"><input type="checkbox"> Vom Chef freigegeben (dafür das Export-Paket schicken)</label>
      </section>
      <section><h4><b>3</b> Exportieren</h4>
        <div class="assist-knoepfe">
          <button class="btn btn-primary" data-x="paket"><strong>Export-Paket speichern</strong><span>Alle Dateien in einem Ordner – zum Schicken an den Chef und als Archiv</span></button>
          <button class="btn" data-x="html"><strong>HTML kopieren</strong><span>Für SuperMailer (Quelltext-Ansicht)</span></button>
          <button class="btn" data-x="text"><strong>Textversion kopieren</strong><span>Für die Text-E-Mail in SuperMailer</span></button>
          <button class="btn" data-x="ga"><strong>Betreff &amp; GA-Tags</strong><span>Zum Einfügen in SuperMailer</span></button>
        </div>
        <details class="mehr" open><summary>So geht’s in SuperMailer</summary><ol class="anleitung">
          <li>„HTML kopieren“ → in SuperMailer die <strong>Quelltext-Ansicht</strong> öffnen → alles ersetzen. Nie im visuellen Editor ändern.</li>
          <li>„Textversion kopieren“ → bei der Text-E-Mail einfügen.</li>
          <li>Betreff, Vorschautext und GA-Tags (Quelle, Medium, Kampagne) eintragen.</li>
          <li>Testmail an sich selbst schicken: am Computer und am Handy ansehen, Links anklicken.</li>
          <li>Empfängerliste wählen (${esc(n.zielgruppe || "Alle Kunden")}) und zum geplanten Termin${n.versand ? ` (${datumText(n.versand)})` : ""} versenden.</li>
          <li>Danach hier den Status auf „Versendet“ setzen und den Blog-Beitrag in Shopware anlegen („Blog“).</li>
        </ol></details>
        <div class="row-btns" style="margin-top:10px;flex-wrap:wrap"><span class="muted" style="align-self:center">Status setzen:</span>${STATUS.map((st) => `<button class="chip ${n.status === st ? "an" : ""}" data-st="${esc(st)}">${esc(st)}</button>`).join("")}</div>
      </section>
    </div>`,
    true
  );
  $("#modal-body").onclick = async (e) => {
    const x = e.target.closest("[data-x]")?.dataset.x;
    const st = e.target.closest("[data-st]")?.dataset.st;
    const gehe = e.target.closest("[data-zu]")?.dataset.zu;
    if (gehe) return modalZu(), zeigeFeld(gehe);
    if (st) {
      merkeVorher();
      n.status = st;
      n.geaendert = Date.now();
      speichern();
      renderListe();
      renderEditor();
      $$("[data-st]").forEach((b) => b.classList.toggle("an", b.dataset.st === st));
      return toast(`Status: ${st}`);
    }
    if (!x) return;
    n.exportiert = Date.now();
    n.geaendert = Date.now();
    speichern();
    if (x === "paket") return exportPaket();
    if (x === "html") {
      standSichern("HTML kopiert");
      return kopieren(buildEmail(n), "HTML kopiert – in SuperMailer in der Quelltext-Ansicht einfügen");
    }
    if (x === "text") return kopieren(buildText(n), "Textversion kopiert");
    if (x === "ga") return $('.export [data-copy="ga"]').click();
  };
  const ergebnis = [...runChecks(n), ...(await pruefeBilder(n))];
  if (!$("#as-pruef")) return;
  const fehler = ergebnis.filter((c) => c.lvl === "err"), warn = ergebnis.filter((c) => c.lvl === "warn");
  $("#as-pruef").innerHTML =
    (fehler.length ? `<p class="fehler">✕ ${fehler.length} Fehler – bitte vor dem Versand beheben:</p>` : `<p class="ki-ok">✓ Keine Fehler gefunden.</p>`) +
    [...fehler, ...warn].map((c) => `<div class="ck ${c.lvl}" style="display:block;margin-bottom:4px">${c.lvl === "err" ? "✕" : "!"} ${esc(c.msg)}</div>`).join("") +
    (offeneSchritte(n).length ? `<p class="hilfe">Noch offen: ${offeneSchritte(n).slice(0, 3).map((t) => `<a href="#" data-zu="${esc(t.ziel)}">${esc(t.text)}</a>`).join(" · ")}</p>` : "");
}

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
  if (was === "fertig") return fertigAssistent();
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
    const dateien = await paketDateien(mitFuss(n), blog);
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
    Object.assign(n, alt, { geaendert: Date.now() });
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
    if (A.ordner()) planTeilen().catch(() => {});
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
    .join(" · ")}${faellig.length > 3 ? ` · +${faellig.length - 3} weitere` : ""} <button class="btn-text" id="faellig-plan">Zum Jahresplan</button><button class="btn-text" id="faellig-zu" title="Ausblenden">${ICON.x}</button>`;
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
function renderZusammenarbeit() {
  $("#profil-name").value = ich();
  const o = A.ordner();
  $("#ordner-pfad").textContent = o || "– noch keiner (nur dieser Computer) –";
  $("#ordner-weg").hidden = !o;
  $("#ordner-waehlen").textContent = o ? "Anderen Ordner wählen …" : "Ordner wählen …";
  if (!A.kannOrdner()) $("#ordner-status").innerHTML = `<p class="hinweis">Der gemeinsame Ordner funktioniert nur in der installierten App.</p>`;
  else if (o) $("#ordner-status").innerHTML = serverOk === false ? `<span class="ck err">✕ Server gerade nicht erreichbar</span>` : `<span class="ck ok">✓ Verbunden${zuletztAbgeglichen ? " – zuletzt abgeglichen " + new Date(zuletztAbgeglichen).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }) : ""}</span>`;
  else $("#ordner-status").innerHTML = "";
  const s = lesen("ep_sicherung_v1", null);
  $("#sicherung-info").textContent = s ? `Letzte automatische Sicherung: ${new Date(s.zeit).toLocaleString("de-AT", { dateStyle: "medium", timeStyle: "short" })}` : "";
  $("#wer-bin-ich").innerHTML = ich() ? ICON.person + esc(ich()) : "";
}
$("#profil-name").onchange = (e) => {
  const name = e.target.value.trim().slice(0, 30);
  localStorage.setItem(KEY_PROFIL, JSON.stringify({ name }));
  renderZusammenarbeit();
  renderListe();
  toast(name ? `Angemeldet als ${name}` : "Name entfernt");
};
async function ordnerVerbinden(pfad) {
  $("#ordner-status").innerHTML = laedt("Verbinde mit dem Ordner …");
  try {
    await A.ordnerEinrichten(pfad);
    const vorhanden = await A.alleNewsletter(pfad);
    A.setzeOrdner(pfad);
    // Unverändertes Beispiel weglassen, wenn auf dem Server schon Newsletter liegen
    if (vorhanden.length) {
      db.newsletter = db.newsletter.filter((n) => !(n.beispiel && n.beispiel === n.geaendert));
      if (!db.newsletter.some((n) => n.id === db.aktiv)) db.aktiv = vorhanden[0].id;
    }
    // Beim ersten Verbinden: eigene Newsletter hochladen (alles als „geändert“ markieren, was es dort noch nicht gibt)
    const synced = lesen(KEY_SYNC, {});
    db.newsletter.forEach((n) => {
      if (!vorhanden.some((r) => r.id === n.id)) synced[n.id] = 0;
    });
    localStorage.setItem(KEY_SYNC, JSON.stringify(synced));
    await abgleich();
    renderZusammenarbeit();
    alles();
    toast(`Verbunden – ${vorhanden.length} Newsletter auf dem Server gefunden`, true);
  } catch (err) {
    $("#ordner-status").innerHTML = `<span class="ck err">✕ Ordner nicht nutzbar: ${esc(err.message || String(err))}</span>`;
  }
}
$("#ordner-waehlen").onclick = async () => {
  if (!A.kannOrdner()) return toast("Nur in der installierten App möglich");
  if (!ich()) {
    $("#profil-name").focus();
    return toast("Bitte zuerst oben Ihren Namen eintragen");
  }
  const pfad = await A.ordnerWaehlen();
  if (pfad) ordnerVerbinden(pfad);
};
$("#ordner-weg").onclick = async () => {
  if (!(await frage("Vom gemeinsamen Ordner trennen?\nDie Newsletter bleiben auf diesem Computer und auf dem Server erhalten.", "Trennen"))) return;
  if (eigeneSperre) await A.sperreLoesen(eigeneSperre.id).catch(() => {});
  eigeneSperre = null;
  A.setzeOrdner("");
  syncStatus("");
  renderZusammenarbeit();
  alles();
};

// ---------- Darstellung ----------
function renderDesign() {
  const d = D.laden();
  $("#design-raster").innerHTML = D.DESIGNS.map(
    (x) => `<button class="design-karte ${d.theme === x.id ? "an" : ""}" data-design="${x.id}">
      <span class="design-vorschau" style="background:${x.f[0]}"><span class="dv-liste" style="background:${x.f[0]}"><i style="background:${x.f[2]}"></i><i style="background:${x.f[2]};width:70%"></i><i style="background:${x.f[3]};opacity:1;width:50%"></i></span><span class="dv-haupt"><span class="dv-karte" style="background:${x.f[1]}"><i style="background:${x.f[2]}"></i><i style="background:${x.f[2]};width:60%"></i></span><i class="dv-knopf" style="background:${x.f[3]}"></i></span></span>
      <strong>${esc(x.name)}</strong><span>${esc(x.text)}</span></button>`
  ).join("");
  $("#design-optionen").innerHTML = D.OPTIONEN.map(
    (o) => `<span>${esc(o.name)}</span><div class="seg">${o.werte.map(([w, t, farbe]) => `<button class="seg-btn ${d[o.key] === w ? "active" : ""}" data-opt="${o.key}" data-wert="${w}">${farbe ? `<i class="farbpunkt" style="background:${farbe}"></i>` : ""}${esc(t)}</button>`).join("")}</div>`
  ).join("");
}
$("#design-raster").onclick = (e) => {
  const k = e.target.closest("[data-design]");
  if (!k) return;
  D.speichern({ ...D.laden(), theme: k.dataset.design });
  renderDesign();
};
$("#design-optionen").onclick = (e) => {
  const b = e.target.closest("[data-opt]");
  if (!b) return;
  D.speichern({ ...D.laden(), [b.dataset.opt]: b.dataset.wert });
  renderDesign();
};
$("#design-reset").onclick = () => {
  D.speichern({ ...D.STANDARD });
  renderDesign();
  toast("Darstellung zurückgesetzt");
};

function renderStandards() {
  const st = standards();
  $("#std-web").value = st.webLink;
  $("#std-bewertung").value = st.bewertungLink;
  $("#std-bewertung-an").checked = st.bewertungStandard !== false;
  $("#fuss-zeile").value = st.fuss.zeile;
  $("#fuss-firma").value = st.fuss.firma;
  $("#fuss-web").checked = st.fuss.webseite !== false;
}
["std-web", "std-bewertung", "std-bewertung-an", "fuss-zeile", "fuss-firma", "fuss-web"].forEach(
  (id) =>
    ($("#" + id).onchange = () => {
      localStorage.setItem(
        KEY_STANDARDS,
        JSON.stringify({
          zeit: Date.now(),
          webLink: $("#std-web").value.trim(),
          bewertungLink: $("#std-bewertung").value.trim() || "https://maps.google.com/?cid=13828383513415045324",
          bewertungStandard: $("#std-bewertung-an").checked,
          fuss: { zeile: $("#fuss-zeile").value.trim(), firma: $("#fuss-firma").value.trim(), webseite: $("#fuss-web").checked },
        })
      );
      renderVorschau();
      abgleichBald(500);
      // Newsletter, die noch keinen Link haben, bekommen den neuen Standard
      const st = standards();
      db.newsletter.forEach((n) => {
        if (n.webversion && !n.webLink && st.webLink) (n.webLink = st.webLink), (n.geaendert = Date.now());
      });
      speichern();
      toast("Gespeichert");
    })
);

function renderEinstellungen() {
  renderStandards();
  renderDesign();
  renderZusammenarbeit();
  const e = KI.einstellungen();
  $("#gem-key").value = e.schluessel || "";
  renderModellAuswahl();
  $("#gem-status").innerHTML = e.schluessel
    ? `<span class="ck ok">✓ KI-Hilfe ist eingerichtet – lange Texte: ${esc(KI.aktuellesModell(e, "gut"))}, kurze: ${esc(KI.aktuellesModell(e, "schnell"))}</span>`
    : `<span class="ck warn">! Noch kein Schlüssel eingetragen</span>`;
  $("#ki-schritte").classList.toggle("erledigt", !!e.schluessel);
}
function renderModellAuswahl() {
  const e = KI.einstellungen();
  const liste = e.modelle || [];
  const opt = (wahl, emp) =>
    `<option value="auto" ${!wahl || wahl === "auto" ? "selected" : ""}>Automatisch (empfohlen${emp ? ": " + esc(emp.name) : ""})</option>` +
    liste.map((m) => `<option value="${esc(m.id)}" ${m.id === wahl ? "selected" : ""}>${esc(m.name)}${/preview|exp/i.test(m.id) ? " – Vorschau, oft langsam" : ""}</option>`).join("");
  const voll = KI.empfohlen(liste);
  const gutWahl = !e.wahl ? "lite" : e.wahl;
  $("#gem-modell").innerHTML =
    `<option value="lite" ${gutWahl === "lite" ? "selected" : ""}>Wie bei kurzen Aufgaben (empfohlen)</option>` +
    `<option value="auto" ${gutWahl === "auto" ? "selected" : ""}>Volles Flash automatisch${voll ? " – " + esc(voll.name) : ""} (nur ca. 20 am Tag)</option>` +
    liste.map((m) => `<option value="${esc(m.id)}" ${m.id === gutWahl ? "selected" : ""}>${esc(m.name)}${/preview|exp/i.test(m.id) ? " – Vorschau, oft langsam" : ""}</option>`).join("");
  $("#gem-modell-schnell").innerHTML = opt(e.wahlSchnell, KI.empfohlenSchnell(liste));
}
$("#gem-modell-schnell").onchange = (ev) => {
  KI.speichereEinstellungen({ ...KI.einstellungen(), wahlSchnell: ev.target.value });
  renderEinstellungen();
  toast("Gespeichert");
};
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
    const wahl = alt.wahl === "auto" || (alt.wahl && modelle.some((m) => m.id === alt.wahl)) ? alt.wahl : "lite";
    const wahlSchnell = alt.wahlSchnell && modelle.some((m) => m.id === alt.wahlSchnell) ? alt.wahlSchnell : "auto";
    KI.speichereEinstellungen({ ...alt, schluessel, wahl, wahlSchnell, modelle, v04: true, v041: true });
    renderEinstellungen();
    toast("Schlüssel gespeichert – suche jetzt die schnellste Verbindung …");
    $("#gem-test").click();
  } catch (err) {
    $("#gem-status").innerHTML = `<span class="ck err">✕ ${esc(err.message)}</span>`;
  }
};
$("#gem-modell").onchange = (ev) => {
  KI.speichereEinstellungen({ ...KI.einstellungen(), wahl: ev.target.value });
  renderEinstellungen();
  toast("Gespeichert");
};
$("#gem-test").onclick = async () => {
  if (!kiNoetig()) return;
  const btn = $("#gem-test");
  btn.disabled = true;
  const zeile = (x) => `<tr><td>${esc(x.stufe)}</td><td>${esc(x.modell)}</td><td>${x.weg === "direkt" ? "direkt" : "über Modul"}</td><td class="${x.ok ? "ok" : "nein"}">${x.ok ? `✓ ${x.sek.toFixed(1)} s` : `✕ ${esc(x.info)}`}</td></tr>`;
  const tabelle = (l) => `<table class="diag"><tr><th>Wofür</th><th>Modell</th><th>Weg</th><th>Ergebnis</th></tr>${l.map(zeile).join("")}</table>`;
  $("#gem-status").innerHTML = laedt("Teste Modelle und Verbindungswege … (bis zu 1 Minute)");
  try {
    const { ergebnisse, beste } = await KI.diagnose((l) => ($("#gem-status").innerHTML = laedt("Teste … " + l.length + " erledigt") + tabelle(l)));
    $("#gem-status").innerHTML =
      tabelle(ergebnisse) +
      (beste
        ? `<p class="ck ok" style="display:inline-block;margin-top:8px">✓ KI ist bereit${ergebnisse.some((x) => x.kontingent) ? " – das große Modell ist für heute aufgebraucht, bis morgen springt Flash-Lite ein" : ""}</p>`
        : `<p class="fehler">Keine Verbindung hat funktioniert. Bitte prüfen, ob aistudio.google.com im Browser funktioniert – sonst blockiert evtl. die Firmen-Firewall Google.</p>`);
    renderModellAuswahl();
  } catch (err) {
    $("#gem-status").innerHTML = `<span class="ck err">✕ ${esc(err.message)}</span>`;
  }
  btn.disabled = false;
};
$("#btn-intro").onclick = () => einfuehrung(true);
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
  daten.newsletter.forEach((n) => (n.geaendert = Date.now()));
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
  if (e.key === "Escape") return $("#modal").hidden ? kiZu() : modalZu();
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
$("#wer-bin-ich").innerHTML = ich() ? ICON.person + esc(ich()) : "";
alles();
faelligHinweis();
if (A.ordner()) setTimeout(abgleich, 800);
// Tägliche Sicherung in Dokumente/Newsletter-Studio-Sicherungen (eine Datei pro Wochentag)
async function taeglichSichern() {
  const s = lesen("ep_sicherung_v1", null);
  if (s && s.tag === heuteIso()) return;
  try {
    const ordner = await A.taeglicheSicherung(sicherung());
    if (ordner) localStorage.setItem("ep_sicherung_v1", JSON.stringify({ tag: heuteIso(), zeit: Date.now(), ordner }));
  } catch (e) {}
}
setTimeout(taeglichSichern, 5000);
setInterval(taeglichSichern, 60 * 60 * 1000);
// Einmalig nach dem Update: im Hintergrund die schnellste Gemini-Verbindung suchen
if (KI.istBereit() && !KI.einstellungen().diagnose) {
  setTimeout(async () => {
    try {
      const { beste } = await KI.diagnose();
      KI.speichereEinstellungen({ ...KI.einstellungen(), diagnose: Date.now() });
      if (beste) toast(`KI optimiert: antwortet in ${beste.sek.toFixed(1)} s`);
    } catch (e) {}
  }, 3000);
}
setTimeout(() => einfuehrung(false), 400);
