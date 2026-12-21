import { buildEmail, buildText, gaTags, esc } from "./email.js";
import { runChecks, pruefeBilder } from "./checks.js";
import { BAUSTEINE, VORLAGEN, neuerBaustein } from "./vorlagen.js";

const KEY = "ep_studio_v1";
const STATUS = ["In Arbeit", "Zur Freigabe", "Freigegeben", "Versendet"];
const STATUS_KLASSE = { "In Arbeit": "s-arbeit", "Zur Freigabe": "s-freigabe", Freigegeben: "s-frei", Versendet: "s-versendet" };
const $ = (s, el = document) => el.querySelector(s);

// ---------- Daten ----------
let db = laden();
let offen = new Set(); // aufgeklappte Bausteine

function laden() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.newsletter)) return d;
  } catch (e) {}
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
function ausVorlage(id) {
  const v = VORLAGEN.find((x) => x.id === id) || VORLAGEN[0];
  const nl = v.erstelle();
  return {
    id: "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    titel: nl.titel || "Neuer Newsletter",
    thema: nl.thema || "",
    versand: nl.versand || "",
    zielgruppe: nl.zielgruppe || "Alle Kunden",
    status: "In Arbeit",
    betreff: nl.betreff || "",
    preheader: nl.preheader || "",
    bausteine: nl.bausteine,
    geaendert: Date.now(),
  };
}
const aktiv = () => db.newsletter.find((n) => n.id === db.aktiv) || db.newsletter[0];

// ---------- Hilfen ----------
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), 2200);
}
async function kopieren(text, msg) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(msg);
}
function modal(titel, html) {
  $("#modal-titel").textContent = titel;
  $("#modal-body").innerHTML = html;
  $("#modal").hidden = false;
}
const modalZu = () => ($("#modal").hidden = true);
// Eigene Rückfrage statt confirm() (funktioniert in der Mac-App zuverlässig)
function frage(text, ja = "Ja", nein = "Abbrechen") {
  return new Promise((resolve) => {
    modal("Bitte bestätigen", `<p style="margin-top:0;white-space:pre-line">${esc(text)}</p><div class="row-btns"><button class="btn btn-primary" id="f-ja">${esc(ja)}</button><button class="btn" id="f-nein">${esc(nein)}</button></div>`);
    $("#f-ja").onclick = () => { modalZu(); resolve(true); };
    $("#f-nein").onclick = () => { modalZu(); resolve(false); };
  });
}
$("#modal-x").onclick = modalZu;
$("#modal").onclick = (e) => e.target.id === "modal" && modalZu();
document.addEventListener("keydown", (e) => e.key === "Escape" && modalZu());

function datumText(iso) {
  if (!iso) return "";
  const [j, m, d] = iso.split("-").map(Number);
  const dt = new Date(j, m - 1, d);
  return ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dt.getDay()] + ", " + String(d).padStart(2, "0") + "." + String(m).padStart(2, "0") + "." + j;
}

// ---------- Liste ----------
function renderListe() {
  const q = ($("#suche").value || "").toLowerCase();
  const items = db.newsletter
    .filter((n) => !q || (n.titel + " " + n.betreff + " " + n.zielgruppe).toLowerCase().includes(q))
    .sort((a, b) => (a.versand || "9") .localeCompare(b.versand || "9"));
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
    `<p class="muted" style="margin-top:0">Womit möchten Sie starten? Alles lässt sich danach frei ändern.</p>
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

// ---------- Editor ----------
function feld(label, pfad, wert, opt = {}) {
  const typ = opt.typ || "text";
  const zaehler = opt.max ? `<span class="zaehler ${String(wert || "").length > opt.max ? "zu-lang" : ""}" data-z="${pfad}">${String(wert || "").length} / ${opt.max}</span>` : "";
  const ctl =
    typ === "textarea"
      ? `<textarea data-p="${pfad}" rows="${opt.rows || 4}" placeholder="${esc(opt.ph || "")}">${esc(wert)}</textarea>`
      : typ === "select"
      ? `<select data-p="${pfad}">${opt.optionen.map((o) => `<option ${o === wert ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : `<input type="${typ}" data-p="${pfad}" value="${esc(wert)}" placeholder="${esc(opt.ph || "")}">`;
  return `<div class="feld"><label>${label}${zaehler}</label>${ctl}${opt.hilfe ? `<span class="hilfe">${opt.hilfe}</span>` : ""}</div>`;
}
const check = (label, pfad, wert) => `<label class="check"><input type="checkbox" data-p="${pfad}" ${wert ? "checked" : ""}> ${label}</label>`;

function kurzInfo(b) {
  const t =
    b.typ === "einleitung" ? b.ueberschrift :
    b.typ === "text" ? b.zwischentitel || b.text :
    b.typ === "button" ? b.text :
    b.typ === "infobox" ? b.titel :
    b.typ === "termine" ? (b.zeilen || []).map((z) => z.datum).filter(Boolean).join(" · ") :
    b.typ === "fotos3" ? (b.items || []).map((i) => i.titel).filter(Boolean).join(" · ") :
    b.typ === "ps" ? b.text : "";
  return t ? esc(String(t).slice(0, 38)) + (String(t).length > 38 ? "…" : "") : "";
}

function bausteinBody(b, i) {
  const P = `b.${i}.`;
  switch (b.typ) {
    case "einleitung":
      return (
        feld("Dachzeile (klein, rot)", P + "dachzeile", b.dachzeile, { ph: "z. B. Ostern 2027" }) +
        `<div class="zwei">${feld("Überschrift", P + "ueberschrift", b.ueberschrift)}${feld("Emoji am Ende (optional)", P + "emoji", b.emoji, { ph: "z. B. 🎄" })}</div>` +
        check("Anrede „Liebe Kundinnen und Kunden,“", P + "anrede", b.anrede !== false) +
        feld("Text", P + "text", b.text, { typ: "textarea", rows: 6, hilfe: "Leerzeile = neuer Absatz. **Wort** = fett." })
      );
    case "text":
      return feld("Fetter Zwischentitel (optional)", P + "zwischentitel", b.zwischentitel) + feld("Text", P + "text", b.text, { typ: "textarea", rows: 5, hilfe: "Leerzeile = neuer Absatz. **Wort** = fett." });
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
        `<div class="zwei">${feld("Button-Text", P + "text", b.text)}${feld("Link", P + "link", b.link, { typ: "url", ph: "https://www.europack-world.com/…" })}</div>`
      );
    case "infobox":
      return feld("Frage / Titel (fett)", P + "titel", b.titel) + feld("Text", P + "text", b.text, { typ: "textarea", rows: 2 }) + check("Telefon und E-Mail anzeigen", P + "kontakt", b.kontakt);
    case "gruss":
      return feld("Dankessatz davor (optional)", P + "dank", b.dank, { typ: "textarea", rows: 3, hilfe: "„Herzliche Grüße aus Edt bei Lambach – Ihr Europack-Team“ steht immer darunter." });
    case "ps":
      return feld("PS-Text", P + "text", b.text, { typ: "textarea", rows: 2 }) + `<div class="zwei">${feld("Verlinktes Wort", P + "linkwort", b.linkwort)}${feld("Link", P + "link", b.link, { ph: "https://…" })}</div>`;
    case "foto":
      return fotoFelder(b, P, 552);
    case "fotos3":
      return (
        (b.items || []).map((it, k) => `<div class="foto-item"><div class="foto-thumb" style="background-image:url('${esc(it.url)}')"></div><div>${feld(`Foto ${k + 1} – Bild-Adresse`, `${P}items.${k}.url`, it.url, { ph: "https://www.europack-world.com/…" })}<div class="zwei">${feld("Beschriftung", `${P}items.${k}.titel`, it.titel)}${feld("Alt-Text", `${P}items.${k}.alt`, it.alt)}</div>${feld("Link beim Klick", `${P}items.${k}.link`, it.link)}</div></div>`).join("") +
        check("Feiner Rahmen (für Fotos mit weißem Hintergrund)", P + "rahmen", b.rahmen)
      );
  }
  return "";
}
function fotoFelder(b, P) {
  return `<div class="foto-item"><div class="foto-thumb" style="background-image:url('${esc(b.url)}')"></div><div>${feld("Bild-Adresse", P + "url", b.url, { ph: "https://www.europack-world.com/media/…" })}${feld("Alt-Text", P + "alt", b.alt)}${feld("Link beim Klick", P + "link", b.link)}</div></div>`;
}

function renderEditor() {
  const n = aktiv();
  if (!n) return;
  const bs = n.bausteine
    .map(
      (b, i) => `<div class="bs ${offen.has(b.id) ? "offen" : ""} ${b.aktiv === false ? "aus" : ""}" data-bid="${b.id}">
      <div class="bs-kopf" data-act="toggle" data-i="${i}">
        <span class="pfeil">▸</span>
        <span class="bs-name">${esc(BAUSTEINE[b.typ]?.name || b.typ)}<span class="bs-vorschau">${kurzInfo(b)}</span></span>
        <label class="schalter" title="Anzeigen / ausblenden" data-stop><input type="checkbox" data-p="b.${i}.aktiv" ${b.aktiv !== false ? "checked" : ""}><span></span></label>
        <button class="btn-text" data-act="hoch" data-i="${i}" title="Nach oben" ${i === 0 ? "disabled" : ""}>↑</button>
        <button class="btn-text" data-act="runter" data-i="${i}" title="Nach unten" ${i === n.bausteine.length - 1 ? "disabled" : ""}>↓</button>
        <button class="btn-text" data-act="kopie" data-i="${i}" title="Duplizieren">⧉</button>
        <button class="btn-text gefahr" data-act="weg" data-i="${i}" title="Entfernen">✕</button>
      </div>
      <div class="bs-body">${bausteinBody(b, i)}</div>
    </div>`
    )
    .join("");

  $("#editor").innerHTML = `
    <div class="ed-kopf"><input data-p="titel" value="${esc(n.titel)}" title="Name des Newsletters"><button class="btn-text" data-act="nl-kopie" title="Newsletter duplizieren">⧉</button><button class="btn-text gefahr" data-act="nl-weg" title="Newsletter löschen">🗑</button></div>
    <div class="sektion">
      <h3>Grunddaten</h3>
      <div class="zwei">${feld("Versanddatum", "versand", n.versand, { typ: "date" })}${feld("Status", "status", n.status, { typ: "select", optionen: STATUS })}</div>
      <div class="zwei">${feld("Zielgruppe / Liste", "zielgruppe", n.zielgruppe, { ph: "z. B. Alle Kunden" })}${feld("Thema (für GA-Kampagne)", "thema", n.thema, { ph: "z. B. Ostern_Baecker" })}</div>
    </div>
    <div class="sektion">
      <h3>Postfach</h3>
      ${feld("Betreff", "betreff", n.betreff, { max: 45, hilfe: "Kurz, damit er am Handy ganz sichtbar ist. Höchstens ein Emoji am Ende." })}
      ${feld("Vorschautext", "preheader", n.preheader, { typ: "textarea", rows: 2, max: 110, hilfe: "Steht im Postfach neben dem Betreff. Ideal 80–110 Zeichen." })}
    </div>
    <div class="sektion">
      <h3>Inhalt</h3>
      ${bs}
      <button class="btn btn-block" data-act="plus">+ Baustein hinzufügen</button>
      <div class="plus-menu" id="plus-menu" hidden>${Object.entries(BAUSTEINE).map(([k, v]) => `<button class="plus-item" data-act="neu" data-typ="${k}"><strong>${esc(v.name)}</strong><span>${esc(v.hilfe)}</span></button>`).join("")}</div>
    </div>`;
}

function setzePfad(obj, pfad, wert) {
  const teile = pfad.split(".");
  let o = obj;
  for (let k = 0; k < teile.length - 1; k++) {
    const t = teile[k] === "b" ? "bausteine" : teile[k];
    o = o[t];
  }
  o[teile[teile.length - 1]] = wert;
}

$("#editor").addEventListener("input", (e) => {
  const p = e.target.dataset.p;
  if (!p) return;
  const n = aktiv();
  const wert = e.target.type === "checkbox" ? e.target.checked : e.target.value;
  setzePfad(n, p, wert);
  n.geaendert = Date.now();
  const z = $(`[data-z="${p}"]`);
  if (z) {
    const max = Number(z.textContent.split("/")[1]);
    z.textContent = `${String(wert).length} / ${max}`;
    z.classList.toggle("zu-lang", String(wert).length > max);
  }
  if (p.endsWith(".url")) {
    const th = e.target.closest(".foto-item")?.querySelector(".foto-thumb");
    if (th) th.style.backgroundImage = `url('${wert}')`;
  }
  if (p.endsWith(".aktiv")) e.target.closest(".bs").classList.toggle("aus", !wert);
  if (p === "titel" || p === "status" || p === "versand") renderListe();
  speichern();
  vorschauBald();
});

$("#editor").addEventListener("click", async (e) => {
  if (e.target.closest("[data-stop]")) return;
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const n = aktiv();
  const i = Number(el.dataset.i);
  const act = el.dataset.act;
  const bs = n.bausteine;
  if (act === "toggle") {
    if (e.target.closest("button")) return;
    const id = bs[i].id;
    offen.has(id) ? offen.delete(id) : offen.add(id);
    el.closest(".bs").classList.toggle("offen");
    return;
  }
  if (act === "hoch" && i > 0) [bs[i - 1], bs[i]] = [bs[i], bs[i - 1]];
  if (act === "runter" && i < bs.length - 1) [bs[i + 1], bs[i]] = [bs[i], bs[i + 1]];
  if (act === "kopie") {
    const c = JSON.parse(JSON.stringify(bs[i]));
    c.id = "b" + Math.random().toString(36).slice(2, 9);
    bs.splice(i + 1, 0, c);
  }
  if (act === "weg") {
    if (!(await frage(`Baustein „${BAUSTEINE[bs[i].typ]?.name}“ entfernen?`, "Entfernen"))) return;
    bs.splice(i, 1);
  }
  if (act === "plus") {
    $("#plus-menu").hidden = !$("#plus-menu").hidden;
    return;
  }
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
    c.id = "n" + Date.now().toString(36);
    c.titel += " (Kopie)";
    c.status = "In Arbeit";
    db.newsletter.push(c);
    db.aktiv = c.id;
    toast("Kopie angelegt");
  }
  if (act === "nl-weg") {
    if (!(await frage(`Newsletter „${n.titel}“ wirklich löschen?`, "Löschen"))) return;
    db.newsletter = db.newsletter.filter((x) => x.id !== n.id);
    if (!db.newsletter.length) db.newsletter.push(ausVorlage("leer"));
    db.aktiv = db.newsletter[0].id;
    toast("Gelöscht");
  }
  n.geaendert = Date.now();
  speichern();
  alles();
});

// ---------- Vorschau ----------
let vTimer;
const vorschauBald = () => {
  clearTimeout(vTimer);
  vTimer = setTimeout(renderVorschau, 150);
};
function renderVorschau() {
  const n = aktiv();
  const frame = $("#frame");
  const y = frame.contentWindow?.scrollY || 0;
  frame.srcdoc = buildEmail(n);
  frame.onload = () => {
    const doc = frame.contentDocument;
    frame.style.height = Math.max(600, doc.documentElement.scrollHeight) + "px";
    frame.contentWindow.scrollTo(0, y);
    doc.querySelectorAll("a").forEach((a) => a.addEventListener("click", (ev) => ev.preventDefault()));
  };
  $("#pf-betreff").textContent = n.betreff || "(kein Betreff)";
  $("#pf-pre").textContent = n.preheader || "";
  $("#pf-datum").textContent = n.versand ? datumText(n.versand) : "";
  renderChecks(runChecks(n));
}
function renderChecks(list) {
  const fehler = list.filter((c) => c.lvl !== "ok");
  const zeigen = fehler.length ? fehler : [{ lvl: "ok", msg: "Alles in Ordnung" }];
  $("#checks").innerHTML = zeigen.map((c) => `<span class="ck ${c.lvl}">${c.lvl === "ok" ? "✓" : c.lvl === "warn" ? "!" : "✕"} ${esc(c.msg)}</span>`).join("");
}
document.querySelectorAll(".seg-btn").forEach(
  (b) =>
    (b.onclick = () => {
      document.querySelectorAll(".seg-btn").forEach((x) => x.classList.toggle("active", x === b));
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

// ---------- Export ----------
document.querySelector(".export").onclick = async (e) => {
  const b = e.target.closest("[data-copy]");
  if (!b) return;
  const n = aktiv();
  const was = b.dataset.copy;
  if (was === "html") {
    const fehler = runChecks(n).filter((c) => c.lvl === "err");
    if (fehler.length && !(await frage(`Es gibt noch ${fehler.length} Fehler:\n\n• ${fehler.map((f) => f.msg).join("\n• ")}\n\nTrotzdem kopieren?`, "Trotzdem kopieren"))) return;
    kopieren(buildEmail(n), "HTML kopiert – in SuperMailer in der Quelltext-Ansicht einfügen");
  }
  if (was === "text") kopieren(buildText(n), "Textversion kopiert");
  if (was === "betreff") kopieren(n.betreff || "", "Betreff kopiert");
  if (was === "ga") {
    const g = gaTags(n);
    modal(
      "GA-Tags für SuperMailer",
      `<table class="ga">${[["Quelle", g.quelle], ["Medium", g.medium], ["Kampagne", g.kampagne]].map(([k, v]) => `<tr><td>${k}</td><td><code>${esc(v)}</code></td><td><button class="btn btn-klein" data-v="${esc(v)}">Kopieren</button></td></tr>`).join("")}</table>`
    );
    $("#modal-body").onclick = (ev) => {
      const k = ev.target.closest("[data-v]");
      if (k) kopieren(k.dataset.v, "Kopiert");
    };
  }
};

// ---------- Tabs & Einstellungen ----------
document.querySelectorAll(".tab").forEach(
  (t) =>
    (t.onclick = () => {
      document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === t));
      document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + t.dataset.view));
    })
);
$("#btn-backup").onclick = () => kopieren(JSON.stringify(db), "Sicherung kopiert – z. B. in eine Notiz oder Datei einfügen");
$("#btn-restore").onclick = () => {
  modal("Sicherung einfügen", `<p class="muted" style="margin-top:0">Fügen Sie hier eine kopierte Sicherung ein. Die aktuellen Daten werden ersetzt.</p><textarea class="sicherung" id="sich"></textarea><p><button class="btn btn-primary" id="sich-ok">Wiederherstellen</button></p>`);
  $("#sich-ok").onclick = () => {
    try {
      const d = JSON.parse($("#sich").value);
      if (!Array.isArray(d.newsletter)) throw 0;
      db = d;
      speichern();
      modalZu();
      alles();
      toast("Sicherung wiederhergestellt");
    } catch (e) {
      toast("Das ist keine gültige Sicherung.");
    }
  };
};

// ---------- Updates (nur in der Mac-App) ----------
const T = window.__TAURI__;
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
(async () => {
  try {
    $("#app-version").textContent = T?.app ? await T.app.getVersion() : "Vorschau (Browser)";
  } catch (e) {}
  setTimeout(() => updatePruefen(false), 2500);
})();

// ---------- Start ----------
function alles() {
  renderListe();
  renderEditor();
  renderVorschau();
}
alles();
