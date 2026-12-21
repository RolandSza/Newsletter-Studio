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
