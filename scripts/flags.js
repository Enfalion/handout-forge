/**
 * Handout Forge — Per-Journal Document Flag Management
 *
 * All per-journal settings are stored directly under `flags.handout-forge.*` on the
 * `JournalEntry` document so all connected clients render the identical configuration.
 */

import { MODULE_ID, getLayout, getTheme } from "./themes.js";

/**
 * Default per-journal configuration values.
 * Note: when `showTitle` is null on a fresh journal, it resolves dynamically to the
 * active layout's `defaultShowTitle` (true for books/newspapers, false for letters/scrolls/tablets/datapads).
 */
export const DEFAULT_HANDOUT_FLAGS = Object.freeze({
  layout: "book-double",
  theme: "classic-parchment",
  fontFamily: "theme-default",
  fontSize: "medium",
  textColor: "",
  paginationMode: "auto",
  pageNumberPosition: "edge",
  soundPreset: "auto",
  showTitle: null,
  showToc: true,
  showPageNumbers: true,
  showWaxSeal: true,
  unrollAnimation: true,
  newspaperColumns: true,
  customTexture: "",
  customCoverTexture: "",
  headerText: "",
  footerText: "",
});

/**
 * Retrieve the full resolved handout configuration for a JournalEntry document.
 * @param {JournalEntry} journal
 * @returns {object}
 */
export function getHandoutFlags(journal) {
  const raw = journal?.flags?.[MODULE_ID] ?? {};
  const layoutId = raw.layout || DEFAULT_HANDOUT_FLAGS.layout;
  const layout = getLayout(layoutId);

  const themeId = raw.theme || layout.defaultTheme || DEFAULT_HANDOUT_FLAGS.theme;
  const theme = getTheme(themeId);

  const paginationMode =
    raw.paginationMode === "auto" || raw.paginationMode === "manual"
      ? raw.paginationMode
      : layout.defaultPagination || DEFAULT_HANDOUT_FLAGS.paginationMode;

  const pageNumberPosition =
    raw.pageNumberPosition === "center" || raw.pageNumberPosition === "edge"
      ? raw.pageNumberPosition
      : DEFAULT_HANDOUT_FLAGS.pageNumberPosition;

  const showTitle =
    typeof raw.showTitle === "boolean"
      ? raw.showTitle
      : Boolean(layout.defaultShowTitle);

  return {
    layout: layout.id,
    theme: theme.id,
    fontFamily: raw.fontFamily ?? DEFAULT_HANDOUT_FLAGS.fontFamily,
    fontSize: raw.fontSize ?? DEFAULT_HANDOUT_FLAGS.fontSize,
    textColor: typeof raw.textColor === "string" ? raw.textColor : DEFAULT_HANDOUT_FLAGS.textColor,
    paginationMode: layout.supports.autoPagination ? paginationMode : "manual",
    pageNumberPosition,
    soundPreset: raw.soundPreset ?? DEFAULT_HANDOUT_FLAGS.soundPreset,
    showTitle,
    showToc: typeof raw.showToc === "boolean" ? raw.showToc : DEFAULT_HANDOUT_FLAGS.showToc,
    showPageNumbers:
      typeof raw.showPageNumbers === "boolean"
        ? raw.showPageNumbers
        : DEFAULT_HANDOUT_FLAGS.showPageNumbers,
    showWaxSeal:
      typeof raw.showWaxSeal === "boolean" ? raw.showWaxSeal : DEFAULT_HANDOUT_FLAGS.showWaxSeal,
    unrollAnimation:
      typeof raw.unrollAnimation === "boolean"
        ? raw.unrollAnimation
        : DEFAULT_HANDOUT_FLAGS.unrollAnimation,
    newspaperColumns:
      typeof raw.newspaperColumns === "boolean"
        ? raw.newspaperColumns
        : DEFAULT_HANDOUT_FLAGS.newspaperColumns,
    customTexture:
      typeof raw.customTexture === "string"
        ? raw.customTexture.trim()
        : DEFAULT_HANDOUT_FLAGS.customTexture,
    customCoverTexture:
      typeof raw.customCoverTexture === "string"
        ? raw.customCoverTexture.trim()
        : DEFAULT_HANDOUT_FLAGS.customCoverTexture,
    headerText: typeof raw.headerText === "string" ? raw.headerText : DEFAULT_HANDOUT_FLAGS.headerText,
    footerText: typeof raw.footerText === "string" ? raw.footerText : DEFAULT_HANDOUT_FLAGS.footerText,
  };
}

/**
 * Retrieve a single resolved handout flag from a JournalEntry.
 * @param {JournalEntry} journal
 * @param {keyof typeof DEFAULT_HANDOUT_FLAGS} key
 */
export function getHandoutFlag(journal, key) {
  return getHandoutFlags(journal)[key];
}

/**
 * Keys whose empty/null state should unset the flag cleanly on the JournalEntry document
 * so theme or layout defaults take over without leaving stale override values behind.
 */
const UNSETTABLE_OVERRIDE_KEYS = new Set([
  "customTexture",
  "customCoverTexture",
  "textColor",
  "showTitle",
]);

/**
 * Persist handout configuration flags to a JournalEntry document under `flags.handout-forge.*`.
 * Clearing optional override keys (`customTexture`, `customCoverTexture`, `textColor`, `showTitle`)
 * explicitly unsets them on the document so theme/layout defaults return cleanly.
 * @param {JournalEntry} journal
 * @param {Partial<typeof DEFAULT_HANDOUT_FLAGS>} updates
 * @returns {Promise<JournalEntry>}
 */
export async function setHandoutFlags(journal, updates = {}) {
  if (!journal) return null;
  const existingFlags = journal?.flags?.[MODULE_ID] ?? {};
  const updateData = {};

  for (const [key, value] of Object.entries(updates)) {
    if (!(key in DEFAULT_HANDOUT_FLAGS)) continue;

    const isClearedOverride =
      UNSETTABLE_OVERRIDE_KEYS.has(key) &&
      (value === null || value === undefined || (typeof value === "string" && value.trim() === ""));

    if (isClearedOverride) {
      if (Object.prototype.hasOwnProperty.call(existingFlags, key)) {
        updateData[`flags.${MODULE_ID}.-=${key}`] = null;
      }
    } else {
      updateData[`flags.${MODULE_ID}.${key}`] = typeof value === "string" ? value.trim() : value;
    }
  }

  if (Object.keys(updateData).length === 0) return journal;
  return journal.update(updateData);
}

/**
 * Reset all handout configuration flags on a JournalEntry back to defaults.
 * @param {JournalEntry} journal
 * @returns {Promise<JournalEntry>}
 */
export async function resetHandoutFlags(journal) {
  if (!journal) return null;
  return setHandoutFlags(journal, { ...DEFAULT_HANDOUT_FLAGS });
}
