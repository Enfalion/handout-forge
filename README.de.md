# Handout Forge

> **[English Documentation (`README.md`)](README.md)**

**Handout Forge** ist ein eigenständiges Modul für atmosphärische Tagebuch-Handouts in **Foundry VTT (V13 & V14)**. Es verwandelt gewöhnliche Tagebucheinträge in stimmungsvolle Spielwelt-Artefakte – doppelseitige Bücher, einseitige Tagebücher, versiegelte Briefe, entrollbare Schriftrollen, gemeißelte Steintafeln, gebrannte Holzschilder, historische Zeitungen und Sci-Fi-Datapads.

---

## Hauptfunktionen

- **Acht atmosphärische Präsentationsformate (Layouts):**
  1. **Buch (Doppelseitige Ansicht):** Klassische Doppelseite mit Buchfalz-Schattierung, interaktivem Inhaltsverzeichnis, konfigurierbarer Seitenzahl-Ausrichtung (`Äußerer Rand` oder `Unten zentriert`) und Umblätter-Übergängen.
  2. **Buch (Einzelseite / Tagebuch):** Kompakte Einzelblatt-Buchansicht, ideal für persönliche Tagebücher, Feldnotizen und Kompendien.
  3. **Brief / Pergamentblatt:** Einzelnes gealtertes Pergamentblatt mit optionaler Kopf-/Datumszeile, Signatur-Fußzeile und einem dynamisch am Briefende verankerten, geprägten roten SVG-Wachssiegel.
  4. **Schriftrolle (Scroll):** Feste obere und untere Holz-/Messingrollen mit scrollbarem Pergamentkörper dazwischen sowie einer optionalen sanften CSS-Entroll-Animation beim Öffnen.
  5. **Steintafel (Stone Tablet):** Schwere Steinplatte mit rauem, abgeschrägtem Rand und einem gemeißelten Gravur-Typografieeffekt (`text-shadow`).
  6. **Holzschild (Wooden Plaque):** Rustikale Holzplanken mit eisernen Ecknieten und gebrannter oder gemalter Schrift – perfekt für Tavernenschilder, Anschlagbretter und Kistenmarkierungen.
  7. **Zeitung (Historisches Extrablatt):** Klassisches gealtertes Zeitungspapier mit Zeitungskopf, doppelten Trennlinien, Initial-Optik und responsivem Zweispaltensatz (wechselt bei schmalen Fenstern automatisch auf eine Spalte).
  8. **Digitales Tablet / Datapad:** Modernes Sci-Fi- & Cyberpunk-Terminal mit dunklem Gehäuse, dezentem Glas-/Scanline-Overlay, kompakter Status-Metadatenleiste und passendem Digital-Audio-Feedback.
- **Eigene Hintergrund- & Einbandtexturen pro Tagebuch (FilePicker):**
  - Wähle direkt über Foundrys nativen FilePicker individuelle Seiten-/Oberflächentexturen (`customTexture`) sowie Einband-/Rahmentexturen (`customCoverTexture`) pro Tagebuch – mit Ein-Klick-Zurücksetzen auf den Themen-Standard und Live-Vorschau.
- **Dynamischer & Manueller Seitenumbruch sowie Titel-Umschalter:**
  - **Dynamischer Seitenumbruch (Standard für Bücher):** Misst und verteilt formatierten HTML-Text, Überschriften, Listen und Bilder automatisch ohne Scrollbalken auf die Buchseiten.
  - **Manueller Seitenumbruch (Pro Tagebuch umschaltbar):** `1 Foundry-Tagebuchseite = 1 Handout-Seite` (im doppelseitigen Buchmodus werden Seite `n` und `n+1` nebeneinander dargestellt).
  - **Ausrichtung der Seitenzahlen:** Wählbar zwischen `Äußerer Rand` (sauber neben den Blättertasten versetzt) und `Unten zentriert`.
  - **Handout-/Seitentitel ein-/ausblenden:** Pro Tagebuch umschaltbar (`showTitle`) mit sinnvollen Standardwerten je Format (standardmäßig aktiv bei Büchern und Zeitungen, aus bei Briefen, Schriftrollen, Tafeln, Schildern und Datapads).
- **15 integrierte Themen & Typografie-Optionen:**
  - Fantasy- & Historien-Themen (*Klassisches gealtertes Pergament*, *Königliches Elfenbein-Velin*, *Schwarzes Arkanes Grimoire*, *Karmesinroter Lederband*, *Sonnengebleichter Papyrus*, *Uralter gemeißelter Granit*, *Wüsten-Sandsteinrelikt*, *Vulkanischer Obsidian-Monolith*, *Gebrannte Taverneneiche*, *Verwittertes Treibholz-Kiefernholz*, *Historisches Zeitungspapier*).
  - Sci-Fi- & Cyberpunk-Datapad-Themen (*Cyberpunk Cyan*, *Terminal Bernstein*, *Matrix Grün*, *Neon Magenta / Konzern*).
  - Pro Tagebuch konfigurierbare Schriftart, Schriftgröße (`Klein`, `Mittel`, `Groß`, `Sehr groß`) und eigene Textfarbe mit **Live-Vorschau**.
- **Materialgerechtes Audio-Feedback:**
  - Spielt passende Materialklänge (`Papier`, `Stein`, `Holz`, `Digital`, `Automatisch` oder `Aus`) beim Öffnen, Schließen und Umblättern ab.
  - Globale Modul-Einstellungen zum Aktivieren/Deaktivieren sowie ein Lautstärkeregler (`0.0` – `1.0`).
  - Keine Konsolen- oder 404-Fehler bei fehlenden Audiodateien: Integrierte Web Audio API-Klangsynthese greift automatisch, wenn keine eigenen `.ogg`-Dateien in `assets/sounds/` liegen.
- **Rahmenlose Spieleransicht & Nahtloser GM-Workflow:**
  - **Spielern zeigen (`Show Players`):** Öffnet das Handout bei allen verbundenen Spielern direkt in der konfigurierten, rahmenlosen Handout-Ansicht auf deiner aktuellen Seite – ohne Foundry-Fensterrahmen und ohne Bearbeitungssteuerelemente.
  - **GM-Bearbeitungsumschalter:** Ein dezenter Button in der schwebenden Kopfzeile ermöglicht Spielleitern den nahtlosen Wechsel zwischen der gestalteten Handout-Ansicht und dem Bearbeitungsmodus.
  - **Volle Foundry-Enricher-Unterstützung:** Unterstützt `@UUID[...]`-Verweise, geheime GM-Blöcke (`Secret`), Inline-Würfe und eingebettete Bilder über `TextEditor.enrichHTML`.
  - **Seitensteuerung & Drittmodul-Kompatibilität:** Bietet Foundrys nativen „Spielern zeigen“-Dialog, Rechtsklick-Kontextmenüs pro Seite im Bearbeitungsmodus (Berechtigungen, Zeigen, Duplizieren, Löschen) sowie automatische Unterstützung für Drittmodul-Hooks über ein bedingtes Modul-Aktionen-Menü.
- **Moderne Foundry V13 & V14 Architektur:**
  - Vollständig auf Basis von `ApplicationV2`, `HandlebarsApplicationMixin`, `JournalEntrySheet` und `DocumentSheetConfig.registerSheet` mit reinem Vanilla JavaScript und modernem CSS entwickelt.
- **Vollständige Lokalisierung:** Deutsch (`de`) und Englisch (`en`).

---

## Installation

### Methode 1: Foundry VTT Paketverwaltung
Suche im Foundry VTT Modul-Browser nach **Handout Forge** und klicke auf **Installieren**.

### Methode 2: Manifest-URL
Füge die folgende Manifest-URL im Foundry VTT Setup unter **Modul installieren** ein:

```text
https://github.com/Enfalion/handout-forge/releases/latest/download/module.json
```

---

## Verwendung

1. **Modul aktivieren:** Aktiviere **Handout Forge** in deiner Welt unter *Spieleinstellungen → Module verwalten*.
2. **Handout-Bogen zuweisen:**
   - Öffne einen `JournalEntry`, klicke in der Titelleiste auf die Bogen-Konfiguration und wähle **Handout Forge (Atmosphärisches Handout)**.
3. **Handout konfigurieren (Nur GM):**
   - Fahre mit der Maus in die obere rechte Ecke des Handouts und klicke auf das **Schieberegler-Symbol (`Handout konfigurieren`)**, um den Konfigurationsdialog mit Live-Vorschau zu öffnen.
   - Wähle **Layout**, **Thema**, optionale **Eigene Seiten- / Einbandtexturen (FilePicker)**, **Schriftart**, **Schriftgröße**, **Textfarbe**, **Seitenumbruch-Modus**, **Seitenzahl-Ausrichtung**, **Audio-Voreinstellung**, **Titel ein-/ausblenden** sowie Formatdetails (Inhaltsverzeichnis, Seitenzahlen, Wachssiegel, Entroll-Animation, Zweispaltiges Zeitungs-Layout, Kopf-/Fußzeile).
4. **Inhalte bearbeiten (Nur GM):**
   - Klicke auf das **Stift-Symbol (`In den Bearbeitungsmodus wechseln`)**, um Seiten direkt hinzuzufügen, neu anzuordnen, zu löschen oder zu bearbeiten – oder öffne mit einem Klick den nativen ProseMirror-Editor von Foundry.
5. **Spielern zeigen:**
   - Klicke auf das **Augen-Symbol (`Spielern zeigen`)**, um das Handout allen Spielern rahmenlos auf deiner aktuellen Seite zu präsentieren.

---

## Eigene Assets hinterlegen (`assets/`)

Handout Forge wird mit sofort einsatzbereiten CSS/SVG-Vektortexturen und einer prozeduralen Web Audio API-Klangsynthese ausgeliefert. Neben der individuellen FilePicker-Auswahl pro Tagebuch können eigene `.ogg`-Audiodateien im Modulverzeichnis abgelegt werden:

### Eigene Klänge (`assets/sounds/`)
Lege eigene `.ogg`-Dateien (oder `.webm`, `.mp3`, `.wav`) in `modules/handout-forge/assets/sounds/` nach folgendem Namensschema ab:
- **Papier / Pergament / Zeitung:** `paper-open.ogg`, `paper-turn.ogg`, `paper-close.ogg` (oder allgemein `paper.ogg`)
- **Steintafel:** `stone-open.ogg`, `stone-turn.ogg`, `stone-close.ogg` (oder allgemein `stone.ogg`)
- **Holzschild:** `wood-open.ogg`, `wood-turn.ogg`, `wood-close.ogg` (oder allgemein `wood.ogg`)
- **Digitales Datapad:** `digital-open.ogg`, `digital-turn.ogg`, `digital-close.ogg` (oder allgemein `digital.ogg`)

Vorhandene Dateien werden automatisch erkannt und über `foundry.audio.AudioHelper.play` abgespielt. Fehlen eigene Dateien, greift Handout Forge fehlerfrei auf die integrierte Web Audio API-Synthese zurück.

### Erweiterbare Theme- & Layout-API
Weitere Themen, Layouts oder Schriftarten können über `game.modules.get("handout-forge").api` registriert werden:

```js
Hooks.once("ready", () => {
  const api = game.modules.get("handout-forge")?.api;
  if (!api) return;

  api.registerTheme({
    id: "emerald-codex",
    label: "Smaragdgrüner Kodex",
    defaultTextColor: "#d9f2e6",
    defaultFont: "gothic-medieval",
    cssVars: {
      "--hf-surface-bg": "#11241c",
      "--hf-surface-bg-alt": "#0b1712",
      "--hf-surface-edge": "#070f0c",
      "--hf-cover-bg": "#08140f",
      "--hf-cover-border": "#398564",
      "--hf-text-color": "#d9f2e6",
      "--hf-heading-color": "#7ce0b3",
      "--hf-accent-color": "#4dc48f",
      "--hf-border-color": "rgba(77, 196, 143, 0.35)"
    }
  });
});
```

---

## Kompatibilität & Lizenz

- **Foundry VTT Kompatibilität:** Minimum **V13**, Verifiziert **V14**.
- **Lizenz:** [MIT-Lizenz](LICENSE) — Copyright (c) Enfalion.
