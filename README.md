# Handout Forge

> **[Deutsch / German Documentation (`README.de.md`)](README.de.md)**

**Handout Forge** is a standalone, atmospheric journal handout module for **Foundry VTT (V13 & V14)**. Transform standard journal entries into immersive in-world artifacts—double-page books, single-page diaries, wax-sealed letters, unrolling scrolls, chiseled stone tablets, and branded wooden tavern plaques.

---

## Key Features

- **Six Atmospheric Presentation Formats (Layouts):**
  1. **Book (Double-Page Spread):** Classic two-page book view with spine shading, interactive Table of Contents, folio page numbers, and page-turn transitions.
  2. **Book (Single-Page Diary):** Compact single-leaf journal format ideal for personal diaries, field notes, and alchemical primers.
  3. **Letter / Parchment:** Single sheet of aged parchment with optional header/dateline, footer signature, and an embossed crimson SVG wax seal.
  4. **Scroll:** Fixed top and bottom wooden/brass scroll rollers with a scrollable parchment body and an optional smooth CSS unroll animation on open.
  5. **Stone Tablet:** Heavy chiseled stone slab with rough beveled edges and an engraved typography relief effect.
  6. **Wooden Plaque:** Rustic wood plank board with iron corner rivets and fire-branded or painted lettering—ideal for tavern signs, notice boards, and crate markings.
- **Dynamic Auto-Pagination & Manual Pagination:**
  - **Dynamic Auto-Pagination (Default for Books):** Automatically measures and flows enriched HTML text, headings, lists, and images across book leaves without scrollbars.
  - **Manual Pagination (Per-Journal Toggle):** Maps `1 Foundry JournalEntryPage = 1 Handout Page` (rendering page `n` and `n+1` side by side in double-page book mode).
- **10 Built-In Visual Themes & Typography Options:**
  - Includes *Classic Aged Parchment*, *Royal Ivory Vellum*, *Obsidian Arcane Grimoire*, *Crimson Leather Tome*, *Sun-Bleached Papyrus*, *Ancient Chiseled Granite*, *Desert Sandstone Relic*, *Volcanic Obsidian Monolith*, *Branded Tavern Oak*, and *Weathered Driftwood Pine*.
  - Per-journal font family, font size (`Small`, `Medium`, `Large`, `Extra Large`), and custom text color picker with **Live Preview**.
- **Material-Appropriate Audio Feedback:**
  - Plays material-matched sound effects (`Paper`, `Stone`, `Wood`, `Auto`, or `Off`) on handout open, close, and page turn.
  - Includes a global enable toggle and client volume slider (`0.0` – `1.0`).
  - Out of the box, missing custom audio files never throw console or 404 errors—Handout Forge provides a built-in Web Audio API procedural sound synthesizer and automatically plays custom `.ogg` files dropped into `assets/sounds/`.
- **Frameless Player View & Seamless GM Workflow:**
  - **Show Players:** Opens the handout directly for all connected players in the configured frameless handout view at the exact page you are viewing—without Foundry window chrome or editing controls.
  - **GM Edit Toggle:** Switch effortlessly between the atmospheric handout view and the structured editing mode via a subtle floating header button.
  - **Full Foundry Enricher Support:** Supports `@UUID[...]` content links, GM-only `Secret` blocks, inline dice rolls, and embedded images via `TextEditor.enrichHTML`.
- **Modern Foundry V13 & V14 Architecture:**
  - Built 100% on `ApplicationV2`, `HandlebarsApplicationMixin`, `JournalEntrySheet`, and `DocumentSheetConfig.registerSheet` with pure Vanilla JavaScript and modern CSS.
- **Full Localization:** English (`en`) and German (`de`).

---

## Installation

### Method 1: Foundry VTT Package Manager
Search for **Handout Forge** in the Foundry VTT Add-on Modules browser and click **Install**.

### Method 2: Manifest URL
Paste the following Manifest URL into the **Install Module** dialog in Foundry VTT Setup:

```text
https://github.com/Enfalion/handout-forge/releases/latest/download/module.json
```

---

## Usage

1. **Enable the Module:** Activate **Handout Forge** in your world under *Game Settings → Manage Modules*.
2. **Assign the Handout Sheet:**
   - Open any `JournalEntry` and click the Sheet Configuration gear in the header, then select **Handout Forge (Atmospheric Handout)** as the sheet class.
3. **Configure the Handout (GM Only):**
   - Hover over the top-right corner of the handout and click the **Sliders (`Configure Handout`)** button to open the live-preview configuration dialog.
   - Choose the **Layout**, **Theme**, **Font Family**, **Font Size**, **Text Color**, **Pagination Mode**, **Sound Preset**, and optional flourishes (Table of Contents, Page Numbers, Wax Seal, Unroll Animation, Header/Footer inscriptions).
4. **Edit Content (GM Only):**
   - Click the **Pen (`Switch to Edit Mode`)** button in the floating header to add, reorder, delete, or edit journal pages inline—or launch Foundry's native ProseMirror page editor with a single click.
5. **Show Players:**
   - Click the **Eye (`Show Players`)** button in the floating header to display the handout on all player screens in frameless view at your current page.

---

## Custom Asset Drop-In Guide (`assets/`)

Handout Forge uses clean, self-contained CSS and SVG vector textures and procedural Web Audio API sound synthesis out of the box. You can optionally drop custom `.ogg` audio files or custom textures into the module directory:

### Custom Audio (`assets/sounds/`)
Place custom `.ogg` (or `.webm`, `.mp3`, `.wav`) files into `modules/handout-forge/assets/sounds/` using these naming conventions:
- **Paper / Parchment:** `paper-open.ogg`, `paper-turn.ogg`, `paper-close.ogg` (or a single `paper.ogg`)
- **Stone Tablet:** `stone-open.ogg`, `stone-turn.ogg`, `stone-close.ogg` (or a single `stone.ogg`)
- **Wooden Plaque:** `wood-open.ogg`, `wood-turn.ogg`, `wood-close.ogg` (or a single `wood.ogg`)

When present, Handout Forge automatically discovers and plays these files via `foundry.audio.AudioHelper.play`. When absent, it silently uses its subtle Web Audio API material synthesizer without any console errors.

### Extensible Theme & Layout API
Other modules or world scripts can register additional themes, layouts, or fonts via `game.modules.get("handout-forge").api`:

```js
Hooks.once("ready", () => {
  const api = game.modules.get("handout-forge")?.api;
  if (!api) return;

  api.registerTheme({
    id: "emerald-codex",
    label: "Emerald Arcane Codex",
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

## Compatibility & License

- **Foundry VTT Compatibility:** Minimum **V13**, Verified **V14**.
- **License:** [MIT License](LICENSE) — Copyright (c) Enfalion.
