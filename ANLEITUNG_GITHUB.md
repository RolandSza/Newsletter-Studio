# Von diesem Projekt zur Windows-App

Sie brauchen für diese Methode nur Ihren GitHub-Account und einen Windows-10/11-PC (64 Bit). Node.js wird auf Ihrem PC nicht benötigt: GitHub übernimmt den Bau. Für Ihre Kollegin genügt später die Installationsdatei.

**Wichtig:** Den Gemini-Schlüssel nirgendwo in GitHub eintragen, auch nicht als Datei oder in den Workflow. Die App fragt ihn erst nach der Installation ab.

## 1. ZIP entpacken und privates Projekt anlegen

1. Das gelieferte ZIP vollständig mit „Alle extrahieren“ entpacken. In den enthaltenen Ordner `europack-newsletter-desktop` gehen.
2. https://github.com/new öffnen und anmelden.
3. Als Repository-Namen zum Beispiel `europack-newsletter-atelier` eintragen.
4. **Private** auswählen. **Add a README file** einschalten, damit das neue Repository eine Startseite bekommt. Keine kostenpflichtigen Zusatzoptionen aktivieren.
5. **Create repository** anklicken.

## 2. Die Projektdateien hochladen

1. Auf der Repository-Seite **Add file → Upload files** wählen.
2. Aus dem entpackten Projektordner diese vier Ordner und vier Dateien hineinziehen:

```text
build/
src/
tests/
ui/
package.json
package-lock.json
README.md
ANLEITUNG_GITHUB.md
```

3. Den Projektordner selbst nicht als zusätzlichen äußeren Ordner hochladen. `package.json` muss direkt auf der Repository-Startseite liegen.
4. Unten **Commit changes** wählen. Falls ein Dialog erscheint, auf den Hauptzweig `main` speichern.
5. Prüfen: Auf der Startseite stehen `src`, `ui`, `build`, `tests` und `package.json` nebeneinander. Kein `node_modules`, kein Schlüssel, kein kompletter ZIP-Upload.

Die Datei `.gitignore` kann ebenfalls hochgeladen werden, wenn sie im Explorer sichtbar ist. Sie ist für den ersten GitHub-Build nicht erforderlich, schützt aber bei späterer lokaler Arbeit vor versehentlich hochgeladenen Abhängigkeiten und Geheimnissen.

## 3. Den Windows-Bau einrichten

Der Workflow ist im ZIP bereits unter `.github/workflows/windows.yml` enthalten. Damit beim Browser-Upload kein versteckter Ordner fehlt, legen Sie ihn am einfachsten direkt in GitHub an:

1. **Add file → Create new file** wählen.
2. Oben als Dateinamen genau Folgendes eingeben: `.github/workflows/windows.yml`
3. Den folgenden Inhalt vollständig kopieren:

```yaml
name: Windows-App erstellen
on:
  workflow_dispatch:
permissions:
  contents: read
jobs:
  build:
    runs-on: windows-latest
    timeout-minutes: 20
    env:
      CSC_IDENTITY_AUTO_DISCOVERY: 'false'
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
          cache: npm
      - name: Abhängigkeiten installieren
        run: npm ci
      - name: Funktionen prüfen
        run: npm test
      - name: Windows-Installer erstellen
        run: npm run dist:win
      - name: Installationsdatei bereitstellen
        uses: actions/upload-artifact@v4
        with:
          name: EUROPACK-Windows-App
          path: dist/*-Setup.exe
          if-no-files-found: error
          retention-days: 7
```

4. **Commit changes** anklicken und auf `main` speichern.
5. Wenn GitHub meldet, dass die Datei schon vorhanden ist, wurde der Ordner bereits hochgeladen. Dann keine zweite Datei anlegen, sondern direkt mit Schritt 4 fortfahren.

## 4. Die App von GitHub bauen lassen

1. Oben **Actions** anklicken. Bei einem Hinweis zur Aktivierung der Workflows diese für Ihr eigenes Projekt aktivieren.
2. Links **Windows-App erstellen** wählen.
3. Rechts **Run workflow** anklicken, `main` auswählen und nochmals **Run workflow** bestätigen. Der Knopf erscheint bei diesem manuell auslösbaren Workflow auf dem Hauptzweig.
4. Den neuen Durchlauf öffnen. Warten, bis er grün abgeschlossen ist. Der erste Build kann mehrere Minuten dauern.
5. Unten bei **Artifacts** auf **EUROPACK-Windows-App** klicken. Die heruntergeladene ZIP-Datei entpacken.

Darin liegt die Datei:

```text
EUROPACK-Newsletter-Atelier-1.0.0-Setup.exe
```

**Nicht „Code → Download ZIP“ verwenden, um die fertige App zu holen.** Dort erhalten Sie nur wieder den Quellcode. Die EXE befindet sich im Artefakt des erfolgreichen Actions-Durchlaufs.

Artefakte sind in dieser Konfiguration sieben Tage verfügbar. Die EXE nach dem Herunterladen auf Ihrem PC aufbewahren. Später können Sie den Workflow bei Bedarf erneut auslösen. Keine GitHub Pages einrichten und kein Deployment aktivieren.

## 5. Installieren und den ersten Newsletter erstellen

1. Die EXE auf Ihrem Windows-PC öffnen und die Installation für Ihren Benutzer durchführen. Das Desktop-Symbol kann im Installer angelegt werden.
2. Die App über **EUROPACK Newsletter Atelier** starten. Ein CMD-Fenster oder Browser wird nicht gebraucht.
3. Links unten **Gemini einrichten** wählen, Schlüssel aus AI Studio einfügen und **Schlüssel prüfen** anklicken. Modell mit kostenlosem Kontingent auswählen. Dafür keine Abrechnung aktivieren.
4. Im Bereich **Inhalt → Texthilfe öffnen** Stichpunkte eintragen, einen Vorschlag erstellen und vor der Übernahme prüfen. Sie können jederzeit auch ganz ohne KI schreiben.
5. **Produkte → Gestaltung → Export** durchgehen, HTML in SuperMailer übernehmen und eine Testmail senden.

**Ihre Kollegin:** Geben Sie ihr die fertige `Setup.exe`, nicht den Quellcode. Sie muss keinen GitHub-Account und kein Node.js installieren. Die autorisierte Nutzung eines Gemini-Schlüssels und seines Projekts vorher intern klären. Der Schlüssel wird nach jedem App-Neustart erneut eingegeben.

## Wenn etwas nicht klappt

| Problem | Was Sie prüfen können |
| --- | --- |
| „Run workflow“ fehlt | Liegt `.github/workflows/windows.yml` auf `main`? Ist `workflow_dispatch` enthalten? Seite neu laden. |
| Fehler bei `npm ci` | Liegen `package.json` und `package-lock.json` direkt im Repository-Hauptverzeichnis? Beide aus demselben Paket verwenden. |
| Roter GitHub-Durchlauf | Fehlgeschlagenen Schritt öffnen. Den Fehlertext ohne Schlüssel oder Zugangsdaten weitergeben. Nicht blind weitere kostenpflichtige Builds starten. |
| Kein Artefakt | Es erscheint erst nach erfolgreichem Build. Bei älteren Durchläufen kann die Aufbewahrungsfrist abgelaufen sein. |
| Windows warnt vor unbekanntem Herausgeber | Die App ist nicht mit einem Herausgeberzertifikat signiert. Bei einem Firmen-PC die IT prüfen lassen. Keine Sicherheitssoftware deaktivieren. |
| Modellliste vorhanden, Generierung scheitert | Die Liste bestätigt Zugriff, aber kein kostenloses Generierungskontingent. In AI Studio prüfen. |
| HTTP 503 | Google ist vorübergehend nicht verfügbar. Die App versucht es einmal erneut, danach später noch einmal manuell starten. |
| HTTP 429 | Kontingent oder Rate-Limit erreicht. Später erneut versuchen und Projektkontingent ansehen. |
| Entwurf behalten | Vor „Neu“, „Öffnen“ oder „Beispiel laden“ als eigene Entwurfsdatei speichern. Der automatische Stand ist kein Archiv. |

## Was bisher geprüft ist

Der Quellcode und die Kernfunktionen werden automatisiert getestet; die Oberfläche wurde mit simulierten Desktop-Funktionen geprüft. Der erste echte Windows-Installer entsteht erst mit Ihrem GitHub-Build. Windows-Installation, echter Gemini-Aufruf und SuperMailer-Testversand sind deshalb die abschließenden Prüfungen auf Ihrem PC.
