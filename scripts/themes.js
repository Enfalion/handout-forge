/**
 * Handout Forge — Central Extensible Theme, Layout, Font & Sound Registry
 *
 * New layouts, themes, fonts, and sound presets can be registered via the exported
 * functions or through `game.modules.get("handout-forge").api` without modifying
 * core sheet or pagination logic.
 */

export const MODULE_ID = "handout-forge";

/**
 * Registry of presentation formats (layouts).
 * @type {Map<string, object>}
 */
const LAYOUT_REGISTRY = new Map();

/**
 * Registry of visual themes / color & texture variants.
 * @type {Map<string, object>}
 */
const THEME_REGISTRY = new Map();

/**
 * Registry of typography font stacks.
 * @type {Map<string, object>}
 */
const FONT_REGISTRY = new Map();

/**
 * Registry of sound presets.
 * @type {Map<string, object>}
 */
const SOUND_PRESET_REGISTRY = new Map();

/**
 * Font size scale definitions.
 */
export const FONT_SIZES = Object.freeze({
  small: {
    id: "small",
    label: "HANDOUT_FORGE.FontSizes.small",
    scale: 0.9,
    cssValue: "0.92rem",
  },
  medium: {
    id: "medium",
    label: "HANDOUT_FORGE.FontSizes.medium",
    scale: 1.0,
    cssValue: "1.05rem",
  },
  large: {
    id: "large",
    label: "HANDOUT_FORGE.FontSizes.large",
    scale: 1.2,
    cssValue: "1.22rem",
  },
  xlarge: {
    id: "xlarge",
    label: "HANDOUT_FORGE.FontSizes.xlarge",
    scale: 1.4,
    cssValue: "1.42rem",
  },
});

/**
 * Pagination mode definitions.
 */
export const PAGINATION_MODES = Object.freeze({
  auto: {
    id: "auto",
    label: "HANDOUT_FORGE.PaginationModes.auto",
  },
  manual: {
    id: "manual",
    label: "HANDOUT_FORGE.PaginationModes.manual",
  },
});

/**
 * Register a presentation layout.
 * @param {object} layout
 * @param {string} layout.id
 * @param {string} layout.label                 Localization key or display label
 * @param {string} layout.icon                  FontAwesome icon class
 * @param {boolean} layout.isBook               True if book page/leaf rendering applies
 * @param {number} layout.pagesPerSpread        1 for single-page layouts, 2 for double-page spread
 * @param {"auto"|"manual"} layout.defaultPagination
 * @param {string} layout.defaultTheme
 * @param {string} layout.defaultSound
 * @param {number} layout.baseWidth             Base window width in px at 100% scale
 * @param {number} layout.baseHeight            Base window height in px at 100% scale
 * @param {object} [layout.supports]            Feature flags supported by this layout
 */
export function registerLayout(layout) {
  if (!layout?.id) throw new Error(`${MODULE_ID} | Layout definition requires an "id" property.`);
  LAYOUT_REGISTRY.set(layout.id, {
    isBook: false,
    pagesPerSpread: 1,
    defaultPagination: "manual",
    defaultTheme: "classic-parchment",
    defaultSound: "paper",
    baseWidth: 740,
    baseHeight: 860,
    supports: {
      toc: false,
      pageNumbers: true,
      waxSeal: false,
      unrollAnimation: false,
      headerFooter: true,
      autoPagination: true,
    },
    ...layout,
  });
}

/**
 * Register a visual theme / color & texture variant.
 * @param {object} theme
 * @param {string} theme.id
 * @param {string} theme.label                  Localization key or display label
 * @param {string} theme.defaultTextColor       Hex color for body text
 * @param {string} theme.defaultFont            Default font ID from FONT_REGISTRY
 * @param {string[]} [theme.recommendedLayouts] Layouts where this theme shines (empty = all)
 * @param {Record<string, string>} [theme.cssVars] CSS custom property overrides
 */
export function registerTheme(theme) {
  if (!theme?.id) throw new Error(`${MODULE_ID} | Theme definition requires an "id" property.`);
  THEME_REGISTRY.set(theme.id, {
    defaultTextColor: "#3a2a1d",
    defaultFont: "serif-classic",
    recommendedLayouts: [],
    cssVars: {},
    ...theme,
  });
}

/**
 * Register a font stack.
 * @param {object} font
 * @param {string} font.id
 * @param {string} font.label                   Localization key or display label
 * @param {string} font.cssStack                CSS font-family value
 */
export function registerFont(font) {
  if (!font?.id) throw new Error(`${MODULE_ID} | Font definition requires an "id" property.`);
  FONT_REGISTRY.set(font.id, { ...font });
}

/**
 * Register a sound preset.
 * @param {object} preset
 * @param {string} preset.id
 * @param {string} preset.label
 * @param {string|null} preset.material         "paper" | "stone" | "wood" | null
 */
export function registerSoundPreset(preset) {
  if (!preset?.id) throw new Error(`${MODULE_ID} | Sound preset requires an "id" property.`);
  SOUND_PRESET_REGISTRY.set(preset.id, { ...preset });
}

/* -------------------------------------------------------------------------- */
/*  Built-In Presentation Layouts (Section 4.A)                               */
/* -------------------------------------------------------------------------- */

registerLayout({
  id: "book-double",
  label: "HANDOUT_FORGE.Layouts.book-double",
  icon: "fa-solid fa-book-open",
  isBook: true,
  pagesPerSpread: 2,
  defaultPagination: "auto",
  defaultTheme: "classic-parchment",
  defaultSound: "paper",
  baseWidth: 1180,
  baseHeight: 820,
  supports: {
    toc: true,
    pageNumbers: true,
    waxSeal: false,
    unrollAnimation: false,
    headerFooter: false,
    autoPagination: true,
  },
});

registerLayout({
  id: "book-single",
  label: "HANDOUT_FORGE.Layouts.book-single",
  icon: "fa-solid fa-book",
  isBook: true,
  pagesPerSpread: 1,
  defaultPagination: "auto",
  defaultTheme: "classic-parchment",
  defaultSound: "paper",
  baseWidth: 680,
  baseHeight: 840,
  supports: {
    toc: true,
    pageNumbers: true,
    waxSeal: false,
    unrollAnimation: false,
    headerFooter: false,
    autoPagination: true,
  },
});

registerLayout({
  id: "letter",
  label: "HANDOUT_FORGE.Layouts.letter",
  icon: "fa-solid fa-envelope-open-text",
  isBook: false,
  pagesPerSpread: 1,
  defaultPagination: "manual",
  defaultTheme: "classic-parchment",
  defaultSound: "paper",
  baseWidth: 720,
  baseHeight: 860,
  supports: {
    toc: false,
    pageNumbers: true,
    waxSeal: true,
    unrollAnimation: false,
    headerFooter: true,
    autoPagination: true,
  },
});

registerLayout({
  id: "scroll",
  label: "HANDOUT_FORGE.Layouts.scroll",
  icon: "fa-solid fa-scroll",
  isBook: false,
  pagesPerSpread: 1,
  defaultPagination: "manual",
  defaultTheme: "weathered-scroll",
  defaultSound: "paper",
  baseWidth: 740,
  baseHeight: 880,
  supports: {
    toc: false,
    pageNumbers: false,
    waxSeal: true,
    unrollAnimation: true,
    headerFooter: true,
    autoPagination: false,
  },
});

registerLayout({
  id: "stone-tablet",
  label: "HANDOUT_FORGE.Layouts.stone-tablet",
  icon: "fa-solid fa-monument",
  isBook: false,
  pagesPerSpread: 1,
  defaultPagination: "manual",
  defaultTheme: "ancient-granite",
  defaultSound: "stone",
  baseWidth: 740,
  baseHeight: 860,
  supports: {
    toc: false,
    pageNumbers: true,
    waxSeal: false,
    unrollAnimation: false,
    headerFooter: true,
    autoPagination: true,
  },
});

registerLayout({
  id: "wooden-plaque",
  label: "HANDOUT_FORGE.Layouts.wooden-plaque",
  icon: "fa-solid fa-signs-post",
  isBook: false,
  pagesPerSpread: 1,
  defaultPagination: "manual",
  defaultTheme: "tavern-oak",
  defaultSound: "wood",
  baseWidth: 760,
  baseHeight: 820,
  supports: {
    toc: false,
    pageNumbers: true,
    waxSeal: false,
    unrollAnimation: false,
    headerFooter: true,
    autoPagination: true,
  },
});

/* -------------------------------------------------------------------------- */
/*  Built-In Visual Themes                                                    */
/* -------------------------------------------------------------------------- */

registerTheme({
  id: "classic-parchment",
  label: "HANDOUT_FORGE.Themes.classic-parchment",
  defaultTextColor: "#362517",
  defaultFont: "serif-classic",
  recommendedLayouts: ["book-double", "book-single", "letter", "scroll"],
  cssVars: {
    "--hf-surface-bg": "#efe2c6",
    "--hf-surface-bg-alt": "#e3d1ab",
    "--hf-surface-edge": "#c6ab7b",
    "--hf-cover-bg": "#4a2c18",
    "--hf-cover-border": "#7a5230",
    "--hf-text-color": "#362517",
    "--hf-heading-color": "#522312",
    "--hf-accent-color": "#8b3a22",
    "--hf-border-color": "rgba(92, 61, 34, 0.38)",
    "--hf-texture-image": "url('../assets/textures/parchment-noise.svg')",
  },
});

registerTheme({
  id: "light-vellum",
  label: "HANDOUT_FORGE.Themes.light-vellum",
  defaultTextColor: "#26221e",
  defaultFont: "serif-editorial",
  recommendedLayouts: ["book-double", "book-single", "letter"],
  cssVars: {
    "--hf-surface-bg": "#faf6ec",
    "--hf-surface-bg-alt": "#f1ead8",
    "--hf-surface-edge": "#d8ceb8",
    "--hf-cover-bg": "#2c3b4d",
    "--hf-cover-border": "#8c7647",
    "--hf-text-color": "#26221e",
    "--hf-heading-color": "#1e2f42",
    "--hf-accent-color": "#8c6d32",
    "--hf-border-color": "rgba(74, 65, 48, 0.3)",
    "--hf-texture-image": "url('../assets/textures/parchment-noise.svg')",
  },
});

registerTheme({
  id: "dark-grimoire",
  label: "HANDOUT_FORGE.Themes.dark-grimoire",
  defaultTextColor: "#dcd6c8",
  defaultFont: "gothic-medieval",
  recommendedLayouts: ["book-double", "book-single", "letter", "scroll"],
  cssVars: {
    "--hf-surface-bg": "#1e1c20",
    "--hf-surface-bg-alt": "#161418",
    "--hf-surface-edge": "#0d0c0f",
    "--hf-cover-bg": "#100e14",
    "--hf-cover-border": "#6e5687",
    "--hf-text-color": "#dcd6c8",
    "--hf-heading-color": "#e8c97a",
    "--hf-accent-color": "#b48ead",
    "--hf-border-color": "rgba(180, 142, 173, 0.35)",
    "--hf-texture-image": "url('../assets/textures/parchment-noise.svg')",
  },
});

registerTheme({
  id: "crimson-tome",
  label: "HANDOUT_FORGE.Themes.crimson-tome",
  defaultTextColor: "#331e18",
  defaultFont: "serif-classic",
  recommendedLayouts: ["book-double", "book-single", "letter"],
  cssVars: {
    "--hf-surface-bg": "#f3e7d3",
    "--hf-surface-bg-alt": "#e6d5b8",
    "--hf-surface-edge": "#c9b089",
    "--hf-cover-bg": "#591515",
    "--hf-cover-border": "#a67c37",
    "--hf-text-color": "#331e18",
    "--hf-heading-color": "#6e1717",
    "--hf-accent-color": "#8f2020",
    "--hf-border-color": "rgba(110, 23, 23, 0.35)",
    "--hf-texture-image": "url('../assets/textures/parchment-noise.svg')",
  },
});

registerTheme({
  id: "weathered-scroll",
  label: "HANDOUT_FORGE.Themes.weathered-scroll",
  defaultTextColor: "#3d2c1b",
  defaultFont: "handwritten",
  recommendedLayouts: ["scroll", "letter"],
  cssVars: {
    "--hf-surface-bg": "#e8d6af",
    "--hf-surface-bg-alt": "#d8c090",
    "--hf-surface-edge": "#b89962",
    "--hf-cover-bg": "#5c3818",
    "--hf-cover-border": "#9e7738",
    "--hf-text-color": "#3d2c1b",
    "--hf-heading-color": "#593115",
    "--hf-accent-color": "#82491d",
    "--hf-border-color": "rgba(98, 67, 33, 0.42)",
    "--hf-texture-image": "url('../assets/textures/parchment-noise.svg')",
  },
});

registerTheme({
  id: "ancient-granite",
  label: "HANDOUT_FORGE.Themes.ancient-granite",
  defaultTextColor: "#cfc9be",
  defaultFont: "chiseled-runic",
  recommendedLayouts: ["stone-tablet"],
  cssVars: {
    "--hf-surface-bg": "#4d4c49",
    "--hf-surface-bg-alt": "#3c3b38",
    "--hf-surface-edge": "#2a2927",
    "--hf-cover-bg": "#2b2a28",
    "--hf-cover-border": "#6d6b66",
    "--hf-text-color": "#cfc9be",
    "--hf-heading-color": "#e6e1d6",
    "--hf-accent-color": "#a8a296",
    "--hf-border-color": "rgba(25, 24, 22, 0.65)",
    "--hf-texture-image": "url('../assets/textures/stone-grain.svg')",
  },
});

registerTheme({
  id: "sandstone-relic",
  label: "HANDOUT_FORGE.Themes.sandstone-relic",
  defaultTextColor: "#422d1b",
  defaultFont: "chiseled-runic",
  recommendedLayouts: ["stone-tablet"],
  cssVars: {
    "--hf-surface-bg": "#ccb086",
    "--hf-surface-bg-alt": "#ba9b6e",
    "--hf-surface-edge": "#94754b",
    "--hf-cover-bg": "#785c37",
    "--hf-cover-border": "#a8885c",
    "--hf-text-color": "#422d1b",
    "--hf-heading-color": "#2e1d0f",
    "--hf-accent-color": "#6e4720",
    "--hf-border-color": "rgba(74, 49, 25, 0.5)",
    "--hf-texture-image": "url('../assets/textures/stone-grain.svg')",
  },
});

registerTheme({
  id: "obsidian-monolith",
  label: "HANDOUT_FORGE.Themes.obsidian-monolith",
  defaultTextColor: "#9ad1d4",
  defaultFont: "chiseled-runic",
  recommendedLayouts: ["stone-tablet"],
  cssVars: {
    "--hf-surface-bg": "#1c2026",
    "--hf-surface-bg-alt": "#13161b",
    "--hf-surface-edge": "#0b0d10",
    "--hf-cover-bg": "#0d1014",
    "--hf-cover-border": "#385a63",
    "--hf-text-color": "#9ad1d4",
    "--hf-heading-color": "#c6f1f5",
    "--hf-accent-color": "#5fb3b8",
    "--hf-border-color": "rgba(95, 179, 184, 0.4)",
    "--hf-texture-image": "url('../assets/textures/stone-grain.svg')",
  },
});

registerTheme({
  id: "tavern-oak",
  label: "HANDOUT_FORGE.Themes.tavern-oak",
  defaultTextColor: "#f0dfc1",
  defaultFont: "gothic-medieval",
  recommendedLayouts: ["wooden-plaque"],
  cssVars: {
    "--hf-surface-bg": "#59371e",
    "--hf-surface-bg-alt": "#472b16",
    "--hf-surface-edge": "#2e1a0c",
    "--hf-cover-bg": "#2b180a",
    "--hf-cover-border": "#7a5330",
    "--hf-text-color": "#f0dfc1",
    "--hf-heading-color": "#ffe8bd",
    "--hf-accent-color": "#d9a75b",
    "--hf-border-color": "rgba(28, 15, 6, 0.72)",
    "--hf-texture-image": "url('../assets/textures/wood-grain.svg')",
  },
});

registerTheme({
  id: "weathered-pine",
  label: "HANDOUT_FORGE.Themes.weathered-pine",
  defaultTextColor: "#261c14",
  defaultFont: "serif-classic",
  recommendedLayouts: ["wooden-plaque"],
  cssVars: {
    "--hf-surface-bg": "#b89c78",
    "--hf-surface-bg-alt": "#a38763",
    "--hf-surface-edge": "#786042",
    "--hf-cover-bg": "#4d3c28",
    "--hf-cover-border": "#7d6548",
    "--hf-text-color": "#261c14",
    "--hf-heading-color": "#1a120c",
    "--hf-accent-color": "#4f3621",
    "--hf-border-color": "rgba(56, 40, 24, 0.55)",
    "--hf-texture-image": "url('../assets/textures/wood-grain.svg')",
  },
});

/* -------------------------------------------------------------------------- */
/*  Built-In Fonts (License-Free / Standard & Foundry Font Stacks)            */
/* -------------------------------------------------------------------------- */

registerFont({
  id: "theme-default",
  label: "HANDOUT_FORGE.Fonts.theme-default",
  cssStack: "",
});

registerFont({
  id: "serif-classic",
  label: "HANDOUT_FORGE.Fonts.serif-classic",
  cssStack: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
});

registerFont({
  id: "serif-editorial",
  label: "HANDOUT_FORGE.Fonts.serif-editorial",
  cssStack: 'Georgia, "Times New Roman", Times, serif',
});

registerFont({
  id: "handwritten",
  label: "HANDOUT_FORGE.Fonts.handwritten",
  cssStack: '"Segoe Print", "Bradley Hand", "URW Chancery L", "Apple Chancery", "Comic Sans MS", cursive, serif',
});

registerFont({
  id: "gothic-medieval",
  label: "HANDOUT_FORGE.Fonts.gothic-medieval",
  cssStack: '"Modesto Condensed", "Cinzel", "Amiri", "Palatino Linotype", Georgia, serif',
});

registerFont({
  id: "chiseled-runic",
  label: "HANDOUT_FORGE.Fonts.chiseled-runic",
  cssStack: '"Cinzel", "Modesto Condensed", "Palatino Linotype", "Times New Roman", serif',
});

registerFont({
  id: "typewriter",
  label: "HANDOUT_FORGE.Fonts.typewriter",
  cssStack: '"Courier New", Courier, "Lucida Console", monospace',
});

registerFont({
  id: "sans-clean",
  label: "HANDOUT_FORGE.Fonts.sans-clean",
  cssStack: '"Signika", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
});

/* -------------------------------------------------------------------------- */
/*  Built-In Sound Presets                                                    */
/* -------------------------------------------------------------------------- */

registerSoundPreset({
  id: "auto",
  label: "HANDOUT_FORGE.SoundPresets.auto",
  material: null,
});

registerSoundPreset({
  id: "paper",
  label: "HANDOUT_FORGE.SoundPresets.paper",
  material: "paper",
});

registerSoundPreset({
  id: "stone",
  label: "HANDOUT_FORGE.SoundPresets.stone",
  material: "stone",
});

registerSoundPreset({
  id: "wood",
  label: "HANDOUT_FORGE.SoundPresets.wood",
  material: "wood",
});

registerSoundPreset({
  id: "off",
  label: "HANDOUT_FORGE.SoundPresets.off",
  material: "off",
});

/* -------------------------------------------------------------------------- */
/*  Accessors & Helpers                                                       */
/* -------------------------------------------------------------------------- */

export function getLayout(id) {
  return LAYOUT_REGISTRY.get(id) ?? LAYOUT_REGISTRY.get("book-double");
}

export function getLayouts() {
  return Array.from(LAYOUT_REGISTRY.values());
}

export function getTheme(id) {
  return THEME_REGISTRY.get(id) ?? THEME_REGISTRY.get("classic-parchment");
}

export function getThemes() {
  return Array.from(THEME_REGISTRY.values());
}

export function getFont(id) {
  if (FONT_REGISTRY.has(id)) return FONT_REGISTRY.get(id);
  // Support custom Foundry fonts defined in CONFIG.fontDefinitions
  if (id && globalThis.CONFIG?.fontDefinitions?.[id]) {
    return {
      id,
      label: id,
      cssStack: `"${id}", Georgia, serif`,
    };
  }
  return FONT_REGISTRY.get("theme-default");
}

/**
 * Return all registered font options plus any custom fonts in Foundry's CONFIG.fontDefinitions.
 */
export function getFonts() {
  const list = Array.from(FONT_REGISTRY.values());
  const existingCss = new Set(list.map((f) => f.id));
  const foundryFonts = Object.keys(globalThis.CONFIG?.fontDefinitions ?? {});
  for (const fontName of foundryFonts) {
    if (!existingCss.has(fontName)) {
      list.push({
        id: fontName,
        label: fontName,
        cssStack: `"${fontName}", Georgia, serif`,
        isFoundryFont: true,
      });
    }
  }
  return list;
}

export function getFontSize(id) {
  return FONT_SIZES[id] ?? FONT_SIZES.medium;
}

export function getSoundPresets() {
  return Array.from(SOUND_PRESET_REGISTRY.values());
}

/**
 * Resolve the effective audio material ("paper" | "stone" | "wood" | "off")
 * for a given layout ID and soundPreset ID.
 */
export function resolveSoundMaterial(layoutId, soundPresetId = "auto") {
  if (soundPresetId === "off") return "off";
  const preset = SOUND_PRESET_REGISTRY.get(soundPresetId);
  if (preset?.material && preset.material !== "auto") return preset.material;
  const layout = getLayout(layoutId);
  return layout?.defaultSound ?? "paper";
}

/**
 * Apply layout, theme, typography, and custom color CSS variables to a sheet DOM element.
 * @param {HTMLElement} element
 * @param {object} config
 */
export function applyHandoutThemeToElement(element, config) {
  if (!element) return;

  const layout = getLayout(config.layout);
  const theme = getTheme(config.theme || layout.defaultTheme);
  const fontObj = getFont(
    !config.fontFamily || config.fontFamily === "theme-default"
      ? theme.defaultFont
      : config.fontFamily
  );
  const fontSizeObj = getFontSize(config.fontSize);

  // Clean previous layout & theme classes
  for (const cls of [...element.classList]) {
    if (cls.startsWith("hf-layout-") || cls.startsWith("hf-theme-") || cls.startsWith("hf-fontsize-")) {
      element.classList.remove(cls);
    }
  }

  element.classList.add(`hf-layout-${layout.id}`, `hf-theme-${theme.id}`, `hf-fontsize-${fontSizeObj.id}`);

  // Apply theme CSS custom properties
  for (const [prop, val] of Object.entries(theme.cssVars || {})) {
    element.style.setProperty(prop, val);
  }

  // Override text color if custom textColor is set
  const effectiveTextColor = config.textColor?.trim() ? config.textColor.trim() : theme.defaultTextColor;
  element.style.setProperty("--hf-text-color", effectiveTextColor);

  // Apply font family & size
  if (fontObj?.cssStack) {
    element.style.setProperty("--hf-font-family", fontObj.cssStack);
  }
  element.style.setProperty("--hf-font-size", fontSizeObj.cssValue);
}
