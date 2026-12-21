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
