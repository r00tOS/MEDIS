# 🚑 MEDIS

[![Try Me Out](https://img.shields.io/badge/Try%20Me%20Out-MEDIS%20im%20Browser-0d6efd?style=for-the-badge)](https://r00tos.github.io/MEDIS/)

![Lageführung mit Trupps, RTMs und Patienten](documentation/screenshots/lagefuehrung.png)

## Projektbeschreibung

MEDIS ist eine webbasierte Anwendung zur Überwachung und Dokumentation von Einsatzkräften bei Veranstaltungen oder Einsätzen.

> Einsatzbereiche:  
> Sanitätsdienste, Feuerwehr, Sicherheitsdienste, Event-Management

---

## 🚀 Nutzung / Installation

Am schnellsten geht es online: [MEDIS im Browser öffnen](https://r00tos.github.io/MEDIS/). Die Einsatzdaten bleiben dabei im eigenen Browser (LocalStorage).

Die Software läuft auch ohne Internet: Repository herunterladen und im Ordner einen lokalen Webserver starten, zum Beispiel mit `npx http-server -a 127.0.0.1` oder `python3 -m http.server --bind 127.0.0.1`. Danach die angezeigte Adresse im Browser öffnen (empfohlen: Chrome oder Edge).

Zum Ausprobieren genügt es, die Datei `index.html` direkt zu öffnen. Für echte Einsatzdaten ist das nicht empfohlen, siehe [Datenschutz und Sicherheit](#-datenschutz-und-sicherheit).

Eine Internetverbindung brauchen nur die Karte und das Wetter.

Eine ausführliche Anleitung steht im [Handbuch](documentation/handbuch_medis_v2.3.4.pdf).

---

## 🛠 Features

### 👥 Trupps und RTMs

- Anlegen, Umbenennen und Löschen von Trupps und RTMs
- Statuscodes, zum Beispiel `1` Einsatzbereit auf Funk, `11` Streife, `2` Einsatzbereit in UHS, `3` Einsatz übernommen, `4` Am Einsatzort
- Ein Trupp kann mehrere Patienten gleichzeitig betreuen
- Automatische Erfassung von Einsatz- und Pausenzeit mit Warnung bei überschrittener Einsatzzeit
- U18-Kennzeichnung einzelner Trupps
- Historie mit Einsatzorten, Patienten und Statuswechseln

### 🩹 Patienten

- Fortlaufende Patientennummern
- Vollbild-Dialog mit Alarmstichworten und Suche
- Vorschlag der benötigten Ressourcen je Stichwort und Anzeige, was noch fehlt
- Disposition von Trupps, eigenen und externen RTMs
- Entlassung und Transport geben die zugewiesenen Einheiten wieder frei
- Historie mit allen Änderungen je Patient

![Dialog zum Anlegen eines Patienten](documentation/screenshots/patient-anlegen.png)

### 📊 Dashboard

- Übersicht in einem eigenen Fenster, zum Beispiel für einen zweiten Bildschirm
- Ausrückezeit je Trupp und im Durchschnitt (von Status 3 bis Status 4)

![Dashboard](documentation/screenshots/dashboard.png)

### 📈 Analyse und Wetter

- Zeitstrahl aller Patienten und Verteilung nach Einsatzort und Diagnose
- Wettervorhersage für die nächsten fünf Stunden mit Warnungen und Empfehlungen, zum Beispiel bei Hitze, Starkregen, Schneefall oder hoher UV-Strahlung
- Der Standort kommt aus dem Browser oder der Ortssuche. Er wird gerundet an [Open-Meteo](https://open-meteo.com/) übertragen, die Einsatzdaten verlassen den Browser nicht.

![Analyse mit Wetter und Zeitstrahl](documentation/screenshots/analyse.png)

### 🗺 Karte

- Lagekarte mit taktischen Zeichen, Personen, Gefahren und Trupps zum Ziehen und Ablegen

### 🖥 Bedienkomfort

- Automatische Speicherung im Browser
- Export von Trupps und Patienten als PDF
- Helles und dunkles Design

![Dunkles Design](documentation/screenshots/dunkles-design.png)

---

## 🔒 Datenschutz und Sicherheit

- Alle Einsatzdaten liegen **unverschlüsselt** im LocalStorage des Browsers und bleiben dort, bis sie gelöscht werden. Deshalb nur Geräte mit verschlüsselter Festplatte und Bildschirmsperre verwenden.
- Ein eigenes Browserprofil nur für MEDIS verwenden, ohne Erweiterungen. Erweiterungen können die Daten mitlesen.
- Keine Namen oder andere Angaben eintragen, die Patienten erkennbar machen. Das gilt vor allem für Bemerkungen und freie Einträge.
- Nach dem Einsatz die Daten als PDF exportieren (📄) und danach löschen (🗑️). MEDIS erinnert daran, wenn 24 Stunden lang nichts mehr eingetragen wurde, löscht aber nichts von selbst.
- `index.html` für echte Einsätze nicht direkt als Datei öffnen, sondern die Online-Version oder einen lokalen Webserver verwenden. Bei direkt geöffneten Dateien können sich andere HTML-Dateien auf dem Computer denselben Speicher teilen, und MEDIS kann den Absender von Nachrichten nur eingeschränkt prüfen.
- Die Karte lädt ihre Kartenbilder von den Servern von OpenStreetMap. Dabei werden die IP-Adresse und der gezeigte Kartenausschnitt übertragen, aber keine Einsatzdaten. Das Wetter fragt Open-Meteo ab, sobald ein Standort gewählt ist. Weitere Verbindungen verhindert die Content Security Policy der Seiten.

---

## 📦 Verwendete Technologien

- HTML, CSS und JavaScript ohne Build-Schritt
- [Bootstrap](https://getbootstrap.com/) (Styles, liegt im Repository)
- [jsPDF](https://github.com/parallax/jsPDF) (PDF-Export, liegt im Repository)
- [Leaflet](https://leafletjs.com/) (liegt im Repository) mit Karten von [OpenStreetMap](https://www.openstreetmap.org/copyright)
- [Open-Meteo](https://open-meteo.com/) (Wetterdaten, CC BY 4.0)

## 🧪 Entwicklung

```bash
npm ci
npm test          # Unit-Tests
npm run test:e2e  # Tests im Browser
```

Funktionen sind mit [JSDoc](https://jsdoc.app/) dokumentiert. Bezeichner im Code sind englisch, Oberfläche und Kommentare deutsch.

---

## 👨‍💻 Entwickler

Projektleitung & Umsetzung:  
Chris Rossol
