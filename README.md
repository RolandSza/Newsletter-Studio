# Europack Newsletter Studio

App (Mac und Windows) zum Erstellen der Europack-Newsletter. Das Studio erzeugt den HTML-Code nach der freigegebenen Vorlage, der dann in SuperMailer (Quelltext-Ansicht) eingefügt wird. Kundendaten bleiben ausschließlich in SuperMailer.

## Was die App kann

- **Newsletter bauen** aus Bausteinen: 3 Produktfotos, großes Foto, Überschrift + Brief, Textabsatz, Termin-Tabelle, roter Button, Infobox, Gruß, PS – Header, Footer, Farben und Schriften sind fix (freigegebene Vorlage)
- **KI-Hilfe (Gemini):** Betreff- und Vorschautext-Vorschläge, Text aus Stichpunkten, Umformulieren, KI-Korrektur, Blog-Beitrag. Der Schlüssel wird nur lokal gespeichert.
- **Produkte per Shop-Link** übernehmen und **Bildbibliothek**
- **Bedienung:** Klick in die Vorschau öffnet den Baustein, Bausteine ziehen, Rückgängig/Wiederholen, Versionsverlauf
- **Prüfungen:** Wochentage, Betreff- und Vorschautext-Länge, Alt-Texte, Links, Bilder
- **Export-Paket:** newsletter.html, Textversion, Betreff/GA-Tags, Word-Dokument für den Chef, Blog-Beitrag
- **Jahresplan:** Excel-Datei importieren (wird nur lokal gespeichert, nicht im Repository), mit Status, Fristen und „Anlegen“
- **Automatische Updates**

Interne Unterlagen (Jahresplan, Kundendaten, Schlüssel) gehören nicht in dieses öffentliche Repository.

## Installation (einmalig)

1. Unter **Releases** laden: Mac → `…_universal.dmg`, Windows → `…_x64-setup.exe`.
2. Öffnen und die App in den Ordner **Programme** ziehen.
3. Mac: Beim ersten Start meldet macOS „nicht verifizierter Entwickler“: **Systemeinstellungen → Datenschutz & Sicherheit → „Dennoch öffnen“**. Das ist nur einmal nötig.
4. Windows: Installer starten. Erscheint „Der Computer wurde durch Windows geschützt“: **Weitere Informationen → Trotzdem ausführen**.

## Neue Version veröffentlichen

1. Versionsnummer in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` und `package.json` erhöhen.
2. Auf GitHub unter **Actions → „App bauen und veröffentlichen“ → Run workflow** starten (oder einen Tag wie `v0.2.0` hochladen).
3. Nach ca. 15 Minuten ist die neue Version unter Releases. Installierte Apps zeigen das Update beim nächsten Start.

Benötigte Secrets im Repository: `TAURI_SIGNING_PRIVATE_KEY` und `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (Update-Signatur).

## Aufbau

- `src/` – Oberfläche (HTML, CSS, JavaScript), `email.js` erzeugt den Newsletter
- `src-tauri/` – Mac-App-Rahmen (Tauri 2) mit Update-Funktion
- `tests/` – automatische Tests (`npm test`)

## Version 0.2.1
- KI deutlich schneller: stabiles Flash-Modell automatisch, kaum „Nachdenken“, Zeitlimit 45 s, Abbrechen
- KI-Ergebnisse in einer Seitenleiste neben dem Editor – weiterarbeiten während Gemini schreibt
- KI-Korrektur mit „Übernehmen“ pro Fund und „Zeigen“
- Newsletter in der Liste löschen (mit Rückgängig)
- Handy-Vorschau scrollbar
- Neue Bausteine: Produkt mit Text, Vorteile-Liste, Wichtiger Hinweis, Kundenstimme, Trennlinie
- Übersichtlichere Bausteine (Erklärung, ↑ ↓), Baustein-Auswahl mit Vorschau, Kurzanleitung, aufgeräumte Einstellungen

## Bauen: nur Windows oder alles
GitHub → Actions → „App bauen und veröffentlichen“ → Run workflow → Auswahl:
- **Nur Windows**: schnell, zum Testen. Die Mac-App bleibt auf ihrer Version.
- **Mac und Windows**: fertige Version für alle – dafür immer eine neue Versionsnummer verwenden.

## Version 0.3.0
- Zusammenarbeit über einen gemeinsamen Ordner auf dem Firmen-Server: Newsletter, Jahresplan und eigene Bilder für alle; Anmelden mit Namen; „Meine / Alle“; Hinweis „… arbeitet gerade daran“ (nur Ansehen, „Trotzdem bearbeiten“ möglich); offline weiterarbeiten, Abgleich später
- Tägliche automatische Sicherung in Dokumente/Newsletter-Studio-Sicherungen
- Schrittleiste und „Was fehlt noch?“ mit Sprung zur Stelle, ?-Erklärungen, Meldung bei Bildern, die nicht laden, und ohne Internet
- „Fertig & exportieren“: Prüfung, Checkliste, Export, SuperMailer-Anleitung, Status setzen
- KI: Diagnose testet auch das zweitneueste Flash, Fehler 400 → ohne Denk-Einstellung; weniger erfundene Fakten bei „Text aus Stichpunkten“

## Version 0.4.0
- Neues dunkles Design: ruhiger, augenschonend, eigene Linien-Symbole statt Emojis, sanfte Animationen (abschaltbar über die Systemeinstellung „Bewegung reduzieren“)
- Abgleich sparsamer: liest nur Dateien, die sich geändert haben; Abgleich-Logik mit automatischen Tests (tests/abgleich.test.js)
- Archiv für versendete Newsletter (nach Monat) und eigene Vorlagen („Als Vorlage speichern“, für alle im Team)
- KI: volles Flash für lange Texte/Korrektur/Blog, Flash-Lite für kurze Aufgaben, automatischer Ersatz, wenn das Tageskontingent aufgebraucht ist; freigegebene Newsletter dienen als Stil-Muster

## Version 0.4.1
- Einstellungen → Darstellung: 6 Designs (Graphit, Dunkel warm, Schiefer, Hell, Europack, Hoher Kontrast) und einzeln anpassbar: Akzentfarbe, Knöpfe, Ecken, Schriftgröße, Abstände, Überschriften, Animationen
- KI: Flash-Lite für alle Aufgaben voreingestellt; klappt ein gewähltes größeres Modell nicht, springt Flash-Lite ein; abgeschnittene Antworten werden einmal mit mehr Platz wiederholt

## Version 0.5.0
- Kopfbereich wählbar: Standard oder „Mit Banner“ für Events (großes Bild oben in der Karte, Logo bleibt)
- Oben „Im Browser ansehen“ (Link zur Web-Version, Standard unter Einstellungen) und unten „Bewerten Sie Europack auf Google“ – pro Newsletter ein-/ausschaltbar
- Neue Bausteine: 3 Spalten (Bild, Titel, Text, Link) und Farbfläche (Beige oder Europack-Rot mit Button)
- Produkt mit Text: Bild links oder rechts (am Handy immer oben); Großes Foto mit Bildunterschrift
- Feinschliff: Handy-Darstellung der neuen Bausteine, Outlook-Buttons, zusätzliche Prüfungen

## Version 0.5.1
- Fußzeile unter Einstellungen → Newsletter-Standards bearbeitbar (Firmenzeile, optionale Zusatzzeile, Webseite an/aus) – gilt für alle Newsletter und wird über den gemeinsamen Ordner geteilt; doppelte Zeile „seit 1999 · Lieferung …“ standardmäßig entfernt
- Neuer Bewertungs-Kasten: goldene Sterne, „Zufrieden mit Europack?“, dunkler runder Button „Jetzt auf Google bewerten“ (auch in Outlook); pro Newsletter und als Standard ein-/ausschaltbar

## Version 1.0.0 – erste fertige Version für Mac und Windows
- Fenstergröße passt auch auf 13-Zoll-MacBooks, kompakteres Layout bei kleinen Bildschirmen
- Bausteine ziehen funktioniert zuverlässig (Datei-Drop des Fensters abgeschaltet)
