// Automatische Tests für den Abgleich zwischen mehreren Computern
import test from "node:test";
import assert from "node:assert/strict";
import { planeAbgleich } from "../src/abgleich.js";

const nl = (id, geaendert, extra = {}) => ({ id, titel: id, geaendert, ...extra });

test("neuer Newsletter vom Server wird übernommen", () => {
  const r = planeAbgleich({ lokal: [nl("a", 10)], remote: [nl("a", 10), nl("b", 20)], synced: { a: 10 }, aktivId: "a" });
  assert.deepEqual(r.liste.map((n) => n.id), ["a", "b"]);
  assert.equal(r.synced.b, 20);
  assert.equal(r.hochladen.length, 0);
});

test("eigene Änderung wird hochgeladen, Server-Fassung nicht überschrieben", () => {
  const r = planeAbgleich({ lokal: [nl("a", 30, { titel: "neu" })], remote: [nl("a", 10)], synced: { a: 10 }, aktivId: "a" });
  assert.equal(r.hochladen.length, 1);
  assert.equal(r.liste[0].titel, "neu");
});

test("neuere Server-Fassung ersetzt die lokale", () => {
  const r = planeAbgleich({ lokal: [nl("a", 10)], remote: [nl("a", 20, { titel: "vom Kollegen" })], synced: { a: 10 }, aktivId: "x" });
  assert.equal(r.liste[0].titel, "vom Kollegen");
  assert.equal(r.verlauf.length, 0, "lokal war unverändert – nichts zu sichern");
});

test("gleichzeitig bearbeitet: Neueres gewinnt, Älteres landet im Verlauf", () => {
  const r = planeAbgleich({ lokal: [nl("a", 15, { titel: "meins" })], remote: [nl("a", 20, { titel: "ihres" })], synced: { a: 10 }, aktivId: "x" });
  assert.equal(r.liste[0].titel, "ihres");
  assert.equal(r.verlauf.length, 1);
  assert.equal(r.verlauf[0].nl.titel, "meins");
  assert.equal(r.hochladen.length, 0);
});

test("gleichzeitig bearbeitet, meins ist neuer: meins wird hochgeladen", () => {
  const r = planeAbgleich({ lokal: [nl("a", 25, { titel: "meins" })], remote: [nl("a", 20, { titel: "ihres" })], synced: { a: 10 }, aktivId: "x" });
  assert.equal(r.liste[0].titel, "meins");
  assert.equal(r.hochladen.length, 1);
});

test("wer gerade tippt, bekommt den aktiven Newsletter nicht ausgetauscht", () => {
  const r = planeAbgleich({ lokal: [nl("a", 10, { titel: "tippe" })], remote: [nl("a", 20, { titel: "server" })], synced: { a: 10 }, aktivId: "a", tippt: true });
  assert.equal(r.liste[0].titel, "tippe");
  assert.equal(r.synced.a, 10, "wird beim nächsten Abgleich nachgeholt");
  assert.equal(r.hochladen.length, 0, "ältere lokale Fassung überschreibt den Server nicht");
});

test("auf anderem Computer gelöscht: verschwindet hier, wird im Verlauf gesichert", () => {
  const r = planeAbgleich({ lokal: [nl("a", 10), nl("b", 10)], remote: [{ id: "a", geloescht: true, geaendert: 20 }], synced: { a: 10 }, aktivId: "a" });
  assert.deepEqual(r.liste.map((n) => n.id), ["b"]);
  assert.equal(r.verlauf[0].grund, "Auf anderem Computer gelöscht");
  assert.equal(r.neuesAktiv, "b");
  assert.equal(r.aktivGeaendert, true);
});

test("Löschen verliert gegen eine spätere Änderung", () => {
  const r = planeAbgleich({ lokal: [nl("a", 30)], remote: [{ id: "a", geloescht: true, geaendert: 20 }], synced: { a: 10 }, aktivId: "a" });
  assert.equal(r.liste.length, 1);
});

test("hier gelöscht: Server-Fassung kommt nicht zurück, Grabstein wird geschrieben", () => {
  const r = planeAbgleich({ lokal: [], remote: [nl("a", 10)], synced: { a: 10 }, loesch: ["a"], aktivId: null });
  assert.equal(r.liste.length, 0);
  assert.deepEqual(r.grabsteine, ["a"]);
});

test("offline gearbeitet: alle Änderungen werden später hochgeladen", () => {
  const lokal = [nl("a", 40), nl("b", 41), nl("c", 5)];
  const r = planeAbgleich({ lokal, remote: [nl("a", 10), nl("c", 5)], synced: { a: 10, c: 5 }, aktivId: "a" });
  assert.deepEqual(r.hochladen.map((n) => n.id).sort(), ["a", "b"]);
});

test("unverändertes Beispiel wird nie hochgeladen", () => {
  const r = planeAbgleich({ lokal: [nl("x", 5, { beispiel: 5 })], remote: [], synced: {}, aktivId: "x" });
  assert.equal(r.hochladen.length, 0);
});

test("kaputte Einträge vom Server werden ignoriert", () => {
  const r = planeAbgleich({ lokal: [nl("a", 10)], remote: [null, {}, nl("a", 10)], synced: { a: 10 }, aktivId: "a" });
  assert.equal(r.liste.length, 1);
});
