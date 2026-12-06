# Handout Forge

> **[Deutsch / German Documentation (`README.de.md`)](README.de.md)**

**Handout Forge** is a standalone, atmospheric journal handout module for **Foundry VTT (V13 & V14)**. Transform standard journal entries into immersive in-world artifacts—double-page books, single-page diaries, wax-sealed letters, unrolling scrolls, chiseled stone tablets, branded wooden plaques, vintage newspapers, and sci-fi digital datapads.

---

## Key Features

- **Eight Atmospheric Presentation Formats (Layouts):**
  1. **Book (Double-Page Spread):** Classic two-page book view with spine shading, interactive Table of Contents, configurable folio page numbers (`Outer Edge` or `Centered`), and page-turn transitions.
  2. **Book (Single-Page Diary):** Compact single-leaf journal format ideal for personal diaries, field notes, and alchemical primers.
  3. **Letter / Parchment:** Single sheet of aged parchment with optional header/dateline, footer signature, and a dynamically anchored embossed crimson SVG wax seal at the bottom of the letter flow.
  4. **Scroll:** Fixed top and bottom wooden/brass scroll rollers with a scrollable parchment body and an optional smooth CSS unroll animation on open.
  5. **Stone Tablet:** Heavy chiseled stone slab with rough beveled edges and an engraved typography relief effect.
  6. **Wooden Plaque:** Rustic wood plank board with iron corner rivets and fire-branded or painted lettering—ideal for tavern signs, notice boards, and crate markings.
  7. **Newspaper (Vintage Broadsheet):** Classic aged newsprint broadsheet with masthead banner, double decorative rules, optional drop-cap styling, and responsive two-column broadsheet layout (auto-collapsing cleanly on narrow windows).
  8. **Digital Tablet / Datapad:** Sci-Fi & Cyberpunk handheld terminal with dark beveled chassis, subtle scanline/glass overlay, minimal status metadata bar, and dedicated digital UI audio feedback.
- **Per-Journal Custom Background & Cover Textures (FilePicker):**
  - Select custom page/surface textures (`customTexture`) and custom outer cover/frame textures (`customCoverTexture`) per individual journal directly via Foundry's native FilePicker, with one-click reset to theme defaults and live preview.
- **Dynamic Auto-Pagination, Manual Pagination & Title Toggle:**
  - **Dynamic Auto-Pagination (Default for Books):** Automatically measures and flows enriched HTML text, headings, lists, and images across book leaves without scrollbars.
  - **Manual Pagination (Per-Journal Toggle):** Maps `1 Foundry JournalEntryPage = 1 Handout Page` (rendering page `n` and `n+1` side by side in double-page book mode).
  - **Page Number Alignment:** Choose between `Outer Edge` (cleanly inset beside navigation arrows) or `Centered` at the bottom of each page.
  - **Show / Hide Handout Title:** Per-journal toggle (`showTitle`) with sensible layout defaults (enabled by default for books and newspapers, disabled by default for letters, scrolls, tablets, plaques, and datapads).
- **15 Built-In Visual Themes & Typography Options:**
  - Fantasy & Historical themes (*Classic Aged Parchment*, *Royal Ivory Vellum*, *Obsidian Arcane Grimoire*, *Crimson Leather Tome*, *Sun-Bleached Papyrus*, *Ancient Chiseled Granite*, *Desert Sandstone Relic*, *Volcanic Obsidian Monolith*, *Branded Tavern Oak*, *Weathered Driftwood Pine*, *Vintage Aged Newsprint*).
  - Sci-Fi & Cyberpunk Datapad themes (*Cyberpunk Cyan*, *Terminal Amber*, *Matrix Green*, *Neon Magenta / Corporate*).
  - Per-journal font family, font size (`Small`, `Medium`, `Large`, `Extra Large`), and custom text color picker with **Live Preview**.
- **Material-Appropriate Audio Feedback:**
  - Plays material-matched sound effects (`Paper`, `Stone`, `Wood`, `Digital`, `Auto`, or `Off`) on handout open, close, and page turn.
  - Global enable toggle and client volume slider (`0.0` – `1.0`).
  - Zero console or 404 errors out of the box—built-in Web Audio API procedural sound synthesis automatically yields to custom `.ogg` files dropped into `assets/sounds/`.
- **Frameless Player View & Seamless GM Workflow:**
  - **Show Players:** Opens the handout directly for all connected players in the configured frameless handout view at your current page—without Foundry window chrome or editing controls.
  - **GM Edit Toggle:** Switch effortlessly between the atmospheric handout view and the structured editing mode via a subtle floating header button.
  - **Full Foundry Enricher Support:** Supports `@UUID[...]` content links, GM-only `Secret` blocks, inline dice rolls, and embedded images via `TextEditor.enrichHTML`.
  - **Per-Page Controls & Third-Party Module Compatibility:** Includes native Show Players dialogs, Edit Mode right-click page context menus (ownership, show, duplicate, delete), and automatic support for third-party journal module context/header hooks via a conditional Module Actions menu.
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
   - Open any `JournalEntry`, click the Sheet Configuration gear in the header, and select **Handout Forge (Atmospheric Handout)**.
3. **Configure the Handout (GM Only):**
   - Hover over the top-right corner of the handout and click the **Sliders (`Configure Handout`)** button to open the live-preview configuration dialog.
   - Choose **Layout**, **Theme**, optional **Custom Page / Cover Textures (FilePicker)**, **Font Family**, **Font Size**, **Text Color**, **Pagination Mode**, **Page Number Alignment**, **Sound Preset**, **Show/Hide Title**, and layout flourishes (Table of Contents, Page Numbers, Wax Seal, Unroll Animation, Two-Column Broadsheet, Header/Footer inscriptions).
4. **Edit Content (GM Only):**
   - Click the **Pen (`Switch to Edit Mode`)** button in the floating header to add, reorder, delete, or edit journal pages inline—or launch Foundry's native ProseMirror page editor with one click.
5. **Show Players:**
   - Click the **Eye (`Show Players`)** button in the floating header to display the handout on all player screens in frameless view at your current page.

---

## Custom Asset Drop-In Guide (`assets/`)

Handout Forge ships with clean, self-contained CSS/SVG vector textures and procedural Web Audio API sound synthesis. You can also assign custom textures per journal via FilePicker or drop custom `.ogg` audio files into the module directory:

### Custom Audio (`assets/sounds/`)
Place custom `.ogg` (or `.webm`, `.mp3`, `.wav`) files into `modules/handout-forge/assets/sounds/` using these naming conventions:
- **Paper / Parchment / Newspaper:** `paper-open.ogg`, `paper-turn.ogg`, `paper-close.ogg` (or `paper.ogg`)
- **Stone Tablet:** `stone-open.ogg`, `stone-turn.ogg`, `stone-close.ogg` (or `stone.ogg`)
- **Wooden Plaque:** `wood-open.ogg`, `wood-turn.ogg`, `wood-close.ogg` (or `wood.ogg`)
- **Digital Datapad:** `digital-open.ogg`, `digital-turn.ogg`, `digital-close.ogg` (or `digital.ogg`)

When present, Handout Forge automatically discovers and plays these files via `foundry.audio.AudioHelper.play`. When absent, it silently uses its subtle Web Audio API synthesizer without any console errors.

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
