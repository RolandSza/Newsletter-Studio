// Reine Abgleich-Logik (ohne Dateizugriff) – dadurch automatisch testbar (tests/abgleich.test.js).
//
// Regeln:
//  - Neueste Änderung (geaendert) gewinnt.
//  - Wurde ein Newsletter hier UND auf dem Server geändert, wird die verlierende Fassung im Verlauf gesichert.
//  - Wer gerade im aktiven Newsletter tippt, bekommt ihn nicht unter den Fingern ausgetauscht (kommt beim nächsten Mal).
//  - Gelöschte Newsletter werden als „Grabstein“ ({geloescht:true}) gespeichert, damit alle Computer sie entfernen.
//  - Unveränderte Beispiel-Newsletter werden nie hochgeladen.

const kopie = (x) => JSON.parse(JSON.stringify(x));

export function planeAbgleich({ lokal, remote, synced, loesch = [], aktivId, tippt = false }) {
  const liste = kopie(lokal);
  const sync = { ...synced };
  const verlauf = []; // { nl, grund }
  let listeGeaendert = false;
  let aktivGeaendert = false;
  let neuesAktiv = aktivId;

  for (const r of remote) {
    if (!r || !r.id) continue;
    const i = liste.findIndex((n) => n.id === r.id);
    const l = liste[i];
    if (r.geloescht) {
      if (l && (l.geaendert || 0) <= r.geaendert) {
        verlauf.push({ nl: kopie(l), grund: "Auf anderem Computer gelöscht" });
        liste.splice(i, 1);
        listeGeaendert = true;
        if (neuesAktiv === r.id) neuesAktiv = null;
      }
      sync[r.id] = r.geaendert;
      continue;
    }
    if (!l) {
      if (loesch.includes(r.id)) continue; // hier gerade gelöscht – Grabstein folgt
      liste.push(kopie(r));
      sync[r.id] = r.geaendert;
      listeGeaendert = true;
      continue;
    }
    if ((r.geaendert || 0) > (l.geaendert || 0)) {
      if (r.id === aktivId && tippt) continue;
      if ((l.geaendert || 0) > (sync[r.id] || 0)) verlauf.push({ nl: kopie(l), grund: "Vor dem Abgleich (auch auf anderem Computer geändert)" });
      liste[i] = kopie(r);
      sync[r.id] = r.geaendert;
      listeGeaendert = true;
      if (r.id === aktivId) aktivGeaendert = true;
    }
  }

  const remoteIds = new Map(remote.filter((r) => r && r.id).map((r) => [r.id, r]));
  const hochladen = liste.filter((n) => {
    if (n.beispiel && n.beispiel === n.geaendert) return false;
    const r = remoteIds.get(n.id);
    if (r && !r.geloescht && (r.geaendert || 0) >= (n.geaendert || 0)) return false; // Server ist gleich oder neuer
    return (n.geaendert || 0) > (sync[n.id] || 0);
  });
  // synced für hochgeladene Newsletter setzt die App erst, wenn das Schreiben geklappt hat.

  if (neuesAktiv === null || !liste.some((n) => n.id === neuesAktiv)) {
    neuesAktiv = liste[0]?.id || null;
    if (neuesAktiv !== aktivId) aktivGeaendert = true;
  }

  return { liste, synced: sync, hochladen, grabsteine: [...loesch], verlauf, listeGeaendert, aktivGeaendert, neuesAktiv };
}
