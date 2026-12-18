# EUROPACK Newsletter Atelier

Eine neu entwickelte Windows-Desktop-App für Newsletter, die anschließend mit SuperMailer verschickt werden. Eigene Programmoberfläche, kein Browserfenster und kein dauerhaft offenes CMD-Fenster. Das Projekt ist kein Shopware-Plugin.

## Das ist enthalten

- Vier übersichtliche Schritte: Inhalt → Produkte → Gestaltung → Export.
- Sofortige Vorschau für Desktop und Mobilansicht, mit skalierter Darstellung des 640-Pixel-Newsletters.
- Magazin- und Kompaktvorlage, EUROPACK-Rot oder Graphit, optionale Banner- und Logobilder.
- Bis zu acht Produkte, Reihenfolge ändern, eigene Bilder, Preise und Links.
- Gemini-Texthilfe mit Stichpunkten, Tonwahl und Vorschau vor der Übernahme. Eine Übernahme kann rückgängig gemacht werden.
- HTML-Code kopieren, HTML-Datei und Textversion speichern. Kein Versand und keine Empfängerverwaltung in dieser App.
- Lokaler letzter Entwurf wird automatisch wiederhergestellt. Weitere Entwürfe als `.epnewsletter`-Dateien speichern und öffnen.
- Gemini-Schlüssel nur im Arbeitsspeicher bis zum Beenden; nach jedem Neustart erneut verbinden. Kein Schlüssel in Entwürfen, Repository oder Installer.
- Bei HTTP 502/503/504 ein erneuter Versuch nach 1,5 Sekunden, danach verständliche Fehlermeldung. Keine endlosen Versuche, keine automatische Modellumschaltung, keine automatische Aktivierung der Abrechnung.

## Zuerst lesen

Die komplette Anleitung steht in **ANLEITUNG_GITHUB.md**. Das ZIP enthält Quellcode, noch keine unter Windows erstellte EXE. GitHub Actions baut den Installer aus diesem Projekt.

Es ist für Windows 10/11, 64 Bit (x64) vorgesehen. Eine Windows-ARM-Version ist nicht Teil dieses Pakets. Für Gemini und das Laden externer Bilder wird Internet benötigt. Die übrige Bearbeitung und der Export funktionieren ohne Gemini.

## Entwicklung auf dem eigenen PC (optional)

Node.js 24 LTS installieren. Im Projektordner:

```text
npm ci
npm test
npm start
```

Installer unter Windows lokal erstellen:

```text
npm run dist:win
```

Der Installer liegt dann in `dist`. Anwender des fertigen Installers brauchen weder Node.js noch GitHub noch diese Befehle.

## Dateien und Daten

Die automatische Sicherung liegt unter dem Electron-Benutzerverzeichnis (Windows üblicherweise `%APPDATA%\europack-newsletter-atelier\letzter-entwurf.json`). Sie enthält den Entwurf als lesbaren Text, keinen API-Schlüssel. „Neu“, „Beispiel laden“ oder „Öffnen“ ersetzt diesen letzten automatischen Stand. Wichtige Newsletter vorher mit **Entwurf speichern** als eigene Datei sichern. Diese automatische Sicherung ist kein Versionsarchiv.

Nur ein Programmfenster wird gleichzeitig gestartet. Die App hat keinen Webserver und öffnet keinen lokalen Netzwerkport. Die Oberfläche hat keinen direkten Node.js-Zugriff. Dateiaktionen erfolgen ausschließlich über fest definierte Desktop-Funktionen und native Dateidialoge. Webseiten werden nicht im App-Fenster geöffnet. Externe Bilder laden von den eingegebenen öffentlichen Bildadressen.

Gemini bekommt nur bei „Textvorschlag erstellen“ Stichpunkte, Tonwahl, vorhandene Texte sowie Produktnamen, Beschreibungen und Preise. „Schlüssel prüfen“ fragt die Modellliste ab. Keine Empfängerlisten oder vertraulichen Kundendaten in Stichpunkte eintragen; die Datenbedingungen des verwendeten Gemini-API-Tarifs beachten. Verfügbare Modelle sind nicht automatisch kostenlos. Das Kontingent im eigenen AI-Studio-Projekt prüfen.

## SuperMailer

1. Im Atelier Inhalt und Links ergänzen; Exportcheck abschließen.
2. **HTML-Code kopieren** wählen und in SuperMailer im HTML-Quelltext einfügen, oder die HTML-Datei importieren.
3. Betreff und Vorschautext bei Bedarf separat aus dem Atelier übernehmen. Ein HTML-Import setzt den Betreff nicht automatisch.
4. `[UnsubscribeLink]` im SuperMailer-Projekt als Abmeldelink einrichten. Alternativ einen eigenen gültigen Abmeldelink im Atelier eintragen.
5. Testmail an echte E-Mail-Programme auf Desktop und Mobilgerät schicken. Bilder, Preise, Produktlinks und funktionierende Abmeldung prüfen. Die Live-Vorschau ist eine Browservorschau, keine Outlook-Simulation. Klassisches Outlook kann Rundungen oder Abstände anders darstellen.

Der Standardfooter enthält EP Verpackungs GmbH, Anschrift, Kontakt sowie Links zu Impressum und Datenschutz. Vor dem Versand auf Richtigkeit prüfen. Die Vorlage ist keine rechtliche Prüfung.

## Prüfungen und Grenzen der Auslieferung

Automatisierte Node-Tests prüfen Escaping, Linkfilter, Entwurfsformat, Gemini-Antworten, Geheimnisschutz und Fehlerbehandlung. Eine zusätzliche Oberflächenprüfung deckt Navigation, Produkte, Gestaltung, Vorschau, Exportaktionen und Texthilfe mit simulierten Desktop-/Gemini-Antworten ab. Die echte Gemini-Generierung wurde hier ohne Ihren Schlüssel nicht aufgerufen. Einen ersten echten Newsletter bitte selbst testen.

Der GitHub-Workflow führt Tests aus und erstellt einen Windows-NSIS-Installer. Er veröffentlicht keine GitHub-Release und führt keinen automatischen Upload zu einem App-Store durch. Windows-Build und Installation müssen nach dem ersten GitHub-Durchlauf auf Ihrem Windows-PC geprüft werden.

Der Installer ist nicht mit einem kostenpflichtigen Herausgeberzertifikat signiert. Windows oder die Unternehmens-IT kann die Installation deshalb beanstanden oder blockieren. Schutzmaßnahmen nicht pauschal deaktivieren. Bei einer Sperre die IT um Prüfung bitten. Diese Version hat keine automatischen Updates; neue Versionen werden erneut gebaut und installiert. Electron sollte bei späteren Wartungen aktualisiert und erneut getestet werden.

## Kosten

Die App benötigt kein kostenpflichtiges Hosting. Ein privates GitHub-Repository ist möglich; GitHub Actions verwendet dessen verfügbares kostenloses Kontingent. Der Build wird nur manuell ausgelöst. Artefakte werden sieben Tage aufbewahrt. Kostenlose Kontingente und Verbrauch in GitHub kontrollieren; keine kostenpflichtige Nutzung oder Budgeterhöhung ist erforderlich. Gemini wird separat nach dem eigenen API-Tarif behandelt. Das Gemini-App-Abo schaltet keinen API-Tarif in diesem Projekt frei.

## Technische Quellen

- Electron Sicherheit: https://www.electronjs.org/docs/latest/tutorial/security/
- Electron Context Isolation: https://www.electronjs.org/docs/latest/tutorial/context-isolation/
- Installer / electron-builder: https://www.electron.build/docs/nsis/
- GitHub manuelle Workflows: https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow
- GitHub Artefakte herunterladen: https://docs.github.com/de/actions/how-tos/manage-workflow-runs/download-workflow-artifacts
- Gemini Fehler: https://ai.google.dev/gemini-api/docs/troubleshooting
