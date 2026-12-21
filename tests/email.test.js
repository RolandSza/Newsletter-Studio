import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEmail, buildText, gaTags } from "../src/email.js";
import { pruefeWochentage, runChecks } from "../src/checks.js";
import { VORLAGEN } from "../src/vorlagen.js";

const KOPF = 'src="https://www.europack-world.com/media/b5/7f/8c/1797262969/finale%20logo.png?ts=1797262983" width="88" height="60"';

for (const v of VORLAGEN) {
  test(`Vorlage „${v.name}“ erzeugt gültigen Newsletter`, () => {
    const nl = v.erstelle();
    const html = buildEmail(nl);
    assert.ok(html.includes('charset=utf-8'));
    assert.ok(html.includes(KOPF), "Logo im Header");
    assert.ok(html.includes(">IDEEN<") && html.includes(">GUT<") && html.includes(">VERPACKT<"), "Slogan");
    assert.ok(html.includes("mailto:office@europack.at?subject=Newsletter%20abmelden"), "Abmeldelink");
    assert.ok(html.includes("Informationen/Impressum/") && html.includes("Informationen/Datenschutz/"));
    assert.ok(!/img\{display:block/.test(html), "kein globales img display:block");
    assert.equal((html.match(/<table/g) || []).length, (html.match(/<\/table>/g) || []).length);
    assert.equal((html.match(/<tr>/g) || []).length, (html.match(/<\/tr>/g) || []).length);
    assert.ok(buildText(nl).includes("Newsletter abbestellen"));
  });
}

test("Wochentage werden geprüft", () => {
  assert.deepEqual(pruefeWochentage("Mo, 01.02.2027"), []);
  assert.equal(pruefeWochentage("Di, 01.02.2027").length, 1);
  assert.deepEqual(pruefeWochentage("Di, 22.12.2026 bis 12 Uhr"), []);
  assert.equal(pruefeWochentage("Mo, 31.02.2027").length, 1);
});

test("Freigegebene Vorlagen haben keine Fehler", () => {
  for (const v of VORLAGEN.filter((x) => x.id !== "leer")) {
    const err = runChecks(v.erstelle()).filter((c) => c.lvl === "err");
    assert.deepEqual(err, [], v.name);
  }
});

test("GA-Tags", () => {
  assert.deepEqual(gaTags({ versand: "2027-01-20", thema: "Ostern Bäcker" }), { quelle: "newsletter", medium: "email", kampagne: "2027-01-20_Ostern_Baecker" });
});

// ---------- ab 0.5: Kopf, Extras, neue Bausteine ----------
import { neuerBaustein as nb } from "../src/vorlagen.js";
test("Extras: Web-Version oben, Banner, Google-Bewertung erscheinen nur, wenn eingeschaltet", () => {
  const basis = { titel: "T", versand: "2027-03-10", betreff: "B", preheader: "P", bausteine: [{ ...nb("einleitung"), ueberschrift: "Ü", text: "x" }] };
  const ohne = buildEmail(basis);
  assert.ok(!ohne.includes("Im Browser ansehen") && !ohne.includes("<!-- Banner -->") && !ohne.includes("Zufrieden mit Europack"));
  const mit = buildEmail({ ...basis, webversion: true, webLink: "https://beispiel.at/web", bewertung: true, kopf: { art: "banner", url: "https://beispiel.at/b.jpg", alt: "Messe" } });
  assert.ok(mit.includes("Im Browser ansehen") && mit.includes("https://beispiel.at/web") && mit.includes("Newsletter März 2027"));
  assert.ok(mit.includes("<!-- Banner -->") && mit.includes('alt="Messe"'));
  assert.ok(mit.includes("Zufrieden mit Europack?") && mit.includes("Jetzt auf Google bewerten") && mit.includes("maps.google.com/?cid=") && mit.includes("v:roundrect"));
  const txt = buildText({ ...basis, webversion: true, webLink: "https://beispiel.at/web", bewertung: true });
  assert.ok(txt.includes("Im Browser ansehen: https://beispiel.at/web") && txt.includes("Bewerten Sie Europack auf Google"));
});
test("Neue Bausteine: 3 Spalten, Farbfläche, Produkt rechts", () => {
  const sp = { ...nb("spalten3"), items: [{ url: "https://a/1.jpg", titel: "A", text: "eins", link: "https://a", linktext: "Mehr" }, { titel: "B", text: "zwei" }, { titel: "C" }] };
  const ff = { ...nb("farbflaeche"), farbe: "rot", titel: "Highlight", text: "Text" };
  const pr = { ...nb("produkt"), url: "https://a/p.jpg", titel: "Box", text: "t", link: "https://a/p", seite: "rechts" };
  const html = buildEmail({ titel: "T", bausteine: [sp, ff, pr] });
  assert.ok(html.includes("<!-- 3 Spalten -->") && html.includes(".c3s{display:block"));
  assert.ok(html.includes("<!-- Farbfläche -->") && html.includes("#cf0a2c") && html.includes("Jetzt entdecken") && html.includes("v:rect"));
  assert.ok(html.includes('dir="rtl"'));
  assert.equal(runChecks({ titel: "T", bausteine: [sp, ff, ff] }).some((c) => /Farbfläche/.test(c.msg)), true);
});

test("Fußzeile aus den Einstellungen: Zusatzzeile optional, Firma änderbar, Pflicht-Links bleiben", () => {
  const basis = { titel: "T", bausteine: [{ ...nb("einleitung"), ueberschrift: "Ü", text: "x" }] };
  const ohneZeile = buildEmail({ ...basis, fuss: { zeile: "", firma: "Europack GmbH · Musterstraße 1", webseite: false } });
  assert.ok(!ohneZeile.includes("seit 1999") && ohneZeile.includes("Europack GmbH · Musterstraße 1") && !ohneZeile.includes(">www.europack-world.com<"));
  assert.ok(ohneZeile.includes("Impressum") && ohneZeile.includes("Datenschutz") && ohneZeile.includes("Newsletter abbestellen"));
  const mitZeile = buildEmail({ ...basis, fuss: { zeile: "Lieferung in die EU", firma: "X" } });
  assert.ok(mitZeile.includes("Lieferung in die EU") && mitZeile.includes(">www.europack-world.com<"));
  const txt = buildText({ ...basis, fuss: { zeile: "", firma: "X", webseite: true } });
  assert.ok(!txt.includes("seit 1999") && txt.includes("www.europack-world.com"));
});
