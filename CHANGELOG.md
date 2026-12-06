# Changelog

All notable changes to **Handout Forge** are documented in this file.

## [v1.2.2] - 2026-12-06

### Fixed
- **Foundry V14 & V13 ContextMenuEntry Compatibility (Investigation Board & Third-Party Page Modules):**
  - Updated Handout Forge's third-party page context-option pipeline to generically support **both** Foundry V14 `ContextMenuEntry` fields (`label`, `icon` class string, `visible(li)`, `onClick(event, li)`) and Foundry V13 fields (`name`, `icon` HTML string, `condition(li)`, `callback(li)`).
  - Third-party modules using the Foundry V14 schema on `getJournalEntryPageContextOptions` (such as Investigation Board's *"Text to Document Note"*, *"Discovered by Players"*, and *"Hide from Players"*) now appear and execute cleanly in both the Handout View Module Actions menu (for GMs and Players when permitted) and the GM Edit Mode right-click menu.
  - Emits generation-appropriate base Edit Mode context-menu entries (V14 `label`/`visible`/`onClick` on V14+, V13 `name`/`condition`/`callback` on V13) for zero deprecation warnings across both versions, and refreshes available actions dynamically after execution and on page turns.
- **Digital Tablet / Datapad Table of Contents (`datapad`):**
  - Enabled `supports.toc = true` on the `datapad` layout so the Table of Contents renders properly when *Show Table of Contents* is active, styled with a matching sci-fi terminal directory aesthetic and full page-jump navigation.
- **Packaging & Repository Hygiene:** Excluded `external/` in `.gitignore` and `.github/workflows/release.yml`.

## [v1.2.1] - 2026-12-06

### Fixed
- **Page-Level Third-Party Module Actions in Handout View:**
  - Queries Foundry V13/V14's native `JournalEntrySheet.prototype._getEntryContextOptions` alongside `getJournalEntryPageContextOptions`, legacy `getJournalPageContextOptions`, and `getJournalEntrySheetContextOptions`, filtering out core Foundry actions (`Edit`, `Configure Ownership`, `Show Players`, `Duplicate`, `Delete`) so third-party page actions (such as Investigation Board's *"Text to Document Note"* and *"Discovered by Players"*) appear reliably in the floating Module Actions menu.
  - Added `createSyntheticPageTarget(journalEntry, page)` and `augmentPageTargetElement()` providing a hybrid `HTMLElement` (`<li class="directory-item page" data-page-id="..." data-entry-id="...">`) augmented with `[0]`, `length`, `data(key)`, and `attr(key)` helpers (zero jQuery dependency) with `this` bound to the sheet instance.
  - Double-page spreads displaying two distinct `JournalEntryPage` documents now collect valid third-party actions for both pages and group/prefix them cleanly by page title (`"Page Title: Action"`).
- **Player Support for Third-Party Module Actions:** Exposed the conditional **Module Actions** floating toolbar button for **both GMs and Players** in Handout View whenever at least one valid third-party header or active-page option passes its `condition()` check, dynamically updating on every page turn (`nextPage`, `prevPage`, TOC jump).
- **Edit Mode Sidebar DOM Attributes:** Standardized Edit Mode sidebar page list items to `class="hf-editor-page-item directory-item page"` with `data-page-id="<pageId>"` and `data-entry-id="<journalId>"` for full third-party context-menu compatibility.

## [v1.2.0] - 2026-12-06

### Added
- **Native Page Right-Click Context Menu in GM Edit Mode:** Attached Foundry V13/V14 `ContextMenu` (`jQuery: false`) to every page entry in Edit Mode with **Edit / Select Page**, **Configure Ownership** (`DocumentOwnershipConfig`), **Show Players** (`Journal.showDialog`), **Duplicate**, and **Delete**.
- **Third-Party Journal Module Compatibility:**
  - Fires standard Foundry V13/V14 journal page context-menu hooks (`getJournalEntryPageContextOptions` / `getJournalEntrySheetContextOptions`) so third-party modules automatically appear in the Edit Mode right-click menu.
  - Added a conditional **Module Actions** toolbar button and dropdown in Handout View that appears only when third-party modules inject extra header controls (`getHeaderControls*`) or page context options for the active journal/page, allowing GMs to run them without leaving Handout View.
- **Full EN/DE Localization:** Localized all new context menu and third-party module action UI labels in `lang/en.json` and `lang/de.json`.

### Fixed
- **Numeric `compatibility` Values in `module.json`:** Updated `compatibility.minimum` (`13`) and `compatibility.verified` (`14`) to numeric values and updated `.github/workflows/release.yml` to preserve numeric compatibility fields across automated releases.
- **Native "Show Players" Dialog:** Wired the header **Show Players** button in both Handout View and Edit Mode to Foundry's native `foundry.documents.collections.Journal.showDialog(this.document)` dialog (with direct jump support when a specific page is shown via `options.pageId`).

## [v1.1.1] - 2026-12-03

### Fixed
- **Custom Page / Surface & Cover Texture Rendering (`customTexture` / `customCoverTexture`):**
  - Resolved relative Foundry FilePicker paths and built-in theme SVG textures via `foundry.utils.getRoute()` (with guaranteed leading `/`) while preserving `http(s)://`, `data:`, and `blob:` URLs intact — fixing the CSS custom property resolution bug where relative paths resolved against `modules/handout-forge/styles/` instead of Foundry's web root.
  - Applied resolved custom surface and cover textures both as root-resolved CSS custom properties and directly inline on every visible inner handout surface (double-page left/right book leaves, single book leaf, letter sheet, scroll parchment body, stone tablet, wooden plaque, newspaper broadsheet, and datapad screen) and outer book covers/frames across all 8 layouts.
  - Ensured inner `.journal-entry-pages`, `.journal-entry-page`, and `.journal-page-content` containers stay transparent so game system themes never paint opaque backgrounds over custom paper textures.
  - Improved flag clearing in `setHandoutFlags()` to explicitly unset cleared optional override keys (`customTexture`, `customCoverTexture`, `textColor`, `showTitle`) on the `JournalEntry` document and trigger an immediate sheet re-render so theme defaults restore cleanly.

## [v1.1.0] - 2026-11-22

### Added
- **New Layout — Vintage Newspaper (`newspaper`):** Aged newsprint broadsheet styling (`assets/textures/newsprint-grain.svg`), masthead banner with double divider rules, classic drop-cap styling, and an optional responsive two-column layout (`newspaperColumns`) that handles headings (`column-span: all`), images, and scrolling cleanly without horizontal overflow.
- **New Layout — Digital Tablet / Datapad (`datapad`):** Modern Sci-Fi & Cyberpunk terminal frame with subtle glass/scanline overlay, grid texture (`assets/textures/datapad-grid.svg`), minimal top metadata status bar (`SYS::ONLINE`, `FILE://`, `ENC-256`), and 4 built-in themes (*Cyberpunk Cyan*, *Terminal Amber*, *Matrix Green*, *Neon Magenta / Corporate*).
- **Digital Audio Preset (`digital`):** Added sci-fi UI/terminal audio feedback (`open`, `turn`, `close`) with automatic discovery of custom `digital-*.ogg` files in `assets/sounds/` and a subtle Web Audio API chime/micro-click fallback.
- **Custom Background & Cover Textures per Journal (FilePicker):** Added `customTexture` and `customCoverTexture` flags in `flags.handout-forge.*` with native Foundry FilePicker selection, live preview, and one-click clear/reset to theme defaults.
- **Page Number Alignment Option (`pageNumberPosition`):** Choose between `edge` (inset safely beside prev/next navigation buttons) and `center` (centered at the bottom of each page).
- **Show / Hide Handout Title Toggle (`showTitle`):** Per-journal toggle controlling whether the handout/page heading renders in Handout View, with layout-aware defaults (`true` for books and newspapers, `false` for letters, scrolls, tablets, plaques, and datapads).
- **Full EN/DE Localization:** Added complete English (`lang/en.json`) and German (`lang/de.json`) translations for all new v1.1.0 options, themes, layouts, and UI elements.

### Fixed
- **Book Page Number Overlap:** Moved folio elements onto `.hf-page-leaf` and increased horizontal inset clearance (`74px`) so edge-aligned page numbers never hide behind or collide with the circular page-turn buttons.
- **Dynamic Wax Seal Positioning on Letters:** Fixed `.hf-leaf-article` flex sizing (`height: auto`) and anchored `.hf-letter-footer` cleanly after the rendered body flow inside the scrollable parchment wrapper so the wax seal and signature always sit at the true bottom of short (3-line) or long (multi-page) letters without floating over text or navigation arrows.
- **Inline Theme SVG Texture Path Resolution:** Normalized inline theme CSS custom property SVG URLs to `modules/handout-forge/assets/textures/...` so default vector textures resolve consistently across all Foundry VTT setups.

## [v1.0.0] - 2026-11-22

### Added
- **Six Presentation Formats (Layouts):**
  - *Book (Double-Page Spread)* with center spine shading, interactive Table of Contents, folio page numbers, and page-turn transitions.
  - *Book (Single-Page Diary)* for compact single-page books and field journals.
  - *Letter / Parchment* with optional dateline header, signature footer, and embossed SVG crimson wax seal.
  - *Scroll* with fixed top and bottom wooden/metallic rollers, scrollable parchment body, and optional CSS unroll animation on open.
  - *Stone Tablet* with rough beveled stone borders and chiseled/engraved typography (`text-shadow`).
  - *Wooden Plaque* with wood grain planks, iron corner rivets, and branded/painted sign typography.
- **Dynamic & Manual Pagination Engine:**
  - *Dynamic Auto-Pagination* (default for books) measuring active DOM typography and flowing enriched HTML across book leaves without scrollbars.
  - *Manual Pagination* per-journal toggle (`1 Foundry JournalEntryPage = 1 Handout Page`).
- **Extensible Theme & Layout Registry (`scripts/themes.js`):**
  - 10 built-in themes (*Classic Aged Parchment*, *Royal Ivory Vellum*, *Obsidian Arcane Grimoire*, *Crimson Leather Tome*, *Sun-Bleached Papyrus*, *Ancient Chiseled Granite*, *Desert Sandstone Relic*, *Volcanic Obsidian Monolith*, *Branded Tavern Oak*, *Weathered Driftwood Pine*).
  - 8 built-in font stacks plus automatic discovery of custom Foundry `CONFIG.fontDefinitions`.
- **Per-Journal Configuration (`flags.handout-forge.*`):**
  - Compact `ApplicationV2` configuration dialog (`HandoutForgeConfigDialog`) with live preview and one-click persistence.
- **Material-Appropriate Audio Feedback (`scripts/audio.js`):**
  - Audio triggers on handout open, close, and page turn (`Auto`, `Paper`, `Stone`, `Wood`, `Off`), global enable toggle, and volume slider (`0.0` – `1.0`).
  - Automatic discovery of custom `.ogg` files in `assets/sounds/` via `foundry.audio.AudioHelper.play` with silent Web Audio API procedural synthesis fallback.
- **GM & Player Workflow:**
  - Frameless player handout view via *Show Players* socket broadcast.
  - Unobtrusive GM header toggle between styled Handout View and inline Editing Mode.
  - Full support for Foundry enrichers (`@UUID[...]`, GM-only `Secret` blocks, inline rolls, embedded images) via `TextEditor.enrichHTML`.
- **Localization:** Complete English (`lang/en.json`) and German (`lang/de.json`) translations.
- **Foundry VTT V13 & V14 Support:** Pure `ApplicationV2` and `HandlebarsApplicationMixin` architecture with zero jQuery and zero deprecation warnings.
