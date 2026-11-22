# Changelog

All notable changes to **Handout Forge** are documented in this file.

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
