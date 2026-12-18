# Prüfstand – Desktop 1.0.0

Prüfdatum: 18. Dezember 2026.

## Erfolgreich geprüft

- 11 automatisierte Kernprüfungen mit Node.js: HTML-Escaping, sichere Linkformate, Entwurfsformat und Grenzen, Geheimnisschutz, 503-Wiederholung, keine Wiederholung bei 429/401/403, Modellpaginierung, fehlerhafte KI-Antworten, parallele Generierungen, Netzfehler sowie Schutz der nativen Schnittstelle vor fremden Fenstern und Vorschau-Frames.
- Oberfläche in Chromium bei 1500 × 980 und 1060 × 720: Start, Beispiel laden, Schrittwechsel, Produkt anlegen/bearbeiten, beide Layouts, Akzentwechsel, Desktop-/Mobilvorschau, Exportfreigabe, kopieren/speichern mit simulierten Desktop-Funktionen, Schlüsselverbindung mit simulierter Antwort, Texterstellung/Übernahme/Rückgängig, lokale Sicherungsaufrufe. Keine JavaScript- oder CSP-Fehler im Prüflauf.
- Syntaxprüfung für Hauptprozess, Preload und Renderer.
- Paketierung mit electron-builder als Linux-Anwendungsverzeichnis erfolgreich. Dies prüft Konfiguration, Dateiauswahl und ASAR-Erstellung, ersetzt keinen Windows-Build.
- npm-Audit: keine hohen/kritischen Befunde nach Aktualisierung der Build-Abhängigkeiten; zehn moderate Befunde verbleiben im Build-Werkzeugbaum (ältere Glob-Abhängigkeiten und deren übergeordnete Pakete). Diese Build-Pakete werden nicht in die fertige App aufgenommen. Kein pauschales `npm audit fix --force` ausführen.

## Noch auf dem Zielsystem prüfen

- GitHub Actions: echter Windows-x64-NSIS-Build.
- Windows: Installation, eigenes Fenster, Desktop-Verknüpfung, native Dateiaktionen und Zwischenablage, Beenden/Neustart und Wiederherstellung des Entwurfs.
- Gemini: echter Schlüssel, kostenloses Kontingent für das ausgewählte Modell, erfolgreicher Textvorschlag. Die automatisierten Tests verwenden ausschließlich synthetische Schlüssel und simulierte API-Antworten.
- SuperMailer: HTML-Import, Testversand, Bilder, Outlook/Handy, Preisangaben, alle Links und Abmeldung.

Ein nativer Electron-Start in dieser eingeschränkten Linux-Prüfumgebung konnte wegen nicht erlaubter System-Sockets nicht durchgeführt werden. Die Oberflächenprüfung verwendet deshalb die echte HTML/CSS/JavaScript-Oberfläche mit simulierten Desktop-Aufrufen. An der ausgelieferten App wurde die Sandbox dafür nicht deaktiviert.
