/**
 * Handout Forge — Module Entry Point (Foundry VTT V13 & V14)
 *
 * Registers global settings, the HandoutForgeSheet via DocumentSheetConfig,
 * socket listeners for "Show Players", and the extensible public module API.
 */

import {
  MODULE_ID,
  registerLayout,
  registerTheme,
  registerFont,
  registerSoundPreset,
  getLayout,
  getLayouts,
  getTheme,
  getThemes,
  getFont,
  getFonts,
  getSoundPresets,
} from "./themes.js";
import { getHandoutFlags, getHandoutFlag, setHandoutFlags, resetHandoutFlags } from "./flags.js";
import { discoverCustomSounds, playHandoutSound, registerCustomSoundFile } from "./audio.js";
import { HandoutForgeSheet } from "./handout-sheet.js";
import { HandoutForgeConfigDialog } from "./config-dialog.js";

/**
 * Register global client settings in Foundry's game.settings.
 */
function registerModuleSettings() {
  game.settings.register(MODULE_ID, "enableSounds", {
    name: "HANDOUT_FORGE.Settings.EnableSoundsName",
    hint: "HANDOUT_FORGE.Settings.EnableSoundsHint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, "soundVolume", {
    name: "HANDOUT_FORGE.Settings.SoundVolumeName",
    hint: "HANDOUT_FORGE.Settings.SoundVolumeHint",
    scope: "client",
    config: true,
    type: Number,
    range: {
      min: 0.0,
      max: 1.0,
      step: 0.05,
    },
    default: 0.6,
  });

  game.settings.register(MODULE_ID, "defaultScale", {
    name: "HANDOUT_FORGE.Settings.DefaultScaleName",
    hint: "HANDOUT_FORGE.Settings.DefaultScaleHint",
    scope: "client",
    config: true,
    type: Number,
    range: {
      min: 70,
      max: 100,
      step: 5,
    },
    default: 90,
  });
}

/**
 * Ensure logical Handlebars helpers (`and`, `or`) exist if not already registered by Foundry.
 */
function ensureHandlebarsHelpers() {
  if (!Handlebars.helpers.and) {
    Handlebars.registerHelper("and", (...args) => args.slice(0, -1).every(Boolean));
  }
  if (!Handlebars.helpers.or) {
    Handlebars.registerHelper("or", (...args) => args.slice(0, -1).some(Boolean));
  }
}

/**
 * Register HandoutForgeSheet with Foundry's V13/V14 DocumentSheetConfig.
 */
function registerHandoutSheet() {
  const DocSheetConfig =
    foundry.applications?.apps?.DocumentSheetConfig ?? globalThis.DocumentSheetConfig;
  const JournalEntryCls =
    globalThis.CONFIG?.JournalEntry?.documentClass ?? globalThis.JournalEntry;

  if (DocSheetConfig?.registerSheet && JournalEntryCls) {
    DocSheetConfig.registerSheet(JournalEntryCls, MODULE_ID, HandoutForgeSheet, {
      types: ["base"],
      makeDefault: false,
      label: "HANDOUT_FORGE.SheetLabel",
    });
  }
}

/**
 * Open a JournalEntry in HandoutForgeSheet for the local user (used by "Show Players" socket).
 * @param {object} payload
 * @param {string} payload.journalId
 * @param {string} [payload.journalUuid]
 * @param {number} [payload.leafIndex=0]
 */
async function handleShowHandoutSocket(payload) {
  if (!payload || payload.action !== "showHandout") return;
  // GMs triggered the broadcast; only open on player clients
  if (game.user?.isGM) return;

  let journal = game.journal?.get(payload.journalId) ?? null;
  if (!journal && payload.journalUuid && globalThis.fromUuid) {
    try {
      journal = await fromUuid(payload.journalUuid);
    } catch {
      journal = null;
    }
  }
  if (!journal) return;

  const existingSheet = journal.sheet;
  if (existingSheet instanceof HandoutForgeSheet) {
    existingSheet._playerShowForced = true;
    existingSheet._isEditMode = false;
    await existingSheet.goToLeafIndex(payload.leafIndex ?? 0);
    await existingSheet.render({ force: true });
  } else {
    const handoutSheet = new HandoutForgeSheet({
      document: journal,
      playerShowForced: true,
    });
    handoutSheet._currentPageIndex = Number(payload.leafIndex) || 0;
    await handoutSheet.render({ force: true });
  }
}

/**
 * Programmatically show a JournalEntry to all connected players in Handout Forge view.
 * @param {string|JournalEntry} journalOrId
 * @param {number} [leafIndex=0]
 */
export async function showHandoutToPlayers(journalOrId, leafIndex = 0) {
  if (!game.user?.isGM) return;
  const journal =
    typeof journalOrId === "string" ? game.journal?.get(journalOrId) : journalOrId;
  if (!journal) return;

  game.socket?.emit(`module.${MODULE_ID}`, {
    action: "showHandout",
    journalId: journal.id,
    journalUuid: journal.uuid,
    leafIndex: Number(leafIndex) || 0,
  });
}

/* -------------------------------------------------------------------------- */
/*  Foundry Lifecycle Hooks                                                   */
/* -------------------------------------------------------------------------- */

Hooks.once("init", () => {
  registerModuleSettings();
  ensureHandlebarsHelpers();
  registerHandoutSheet();

  // Expose public extensible API on the module instance
  const mod = game.modules?.get(MODULE_ID);
  if (mod) {
    mod.api = {
      registerLayout,
      registerTheme,
      registerFont,
      registerSoundPreset,
      registerCustomSoundFile,
      getLayout,
      getLayouts,
      getTheme,
      getThemes,
      getFont,
      getFonts,
      getSoundPresets,
      getHandoutFlags,
      getHandoutFlag,
      setHandoutFlags,
      resetHandoutFlags,
      playHandoutSound,
      showHandoutToPlayers,
      HandoutForgeSheet,
      HandoutForgeConfigDialog,
    };
  }
});

Hooks.once("ready", async () => {
  await discoverCustomSounds();

  game.socket?.on(`module.${MODULE_ID}`, (data) => {
    handleShowHandoutSocket(data);
  });
});

// Keep open HandoutForgeSheet instances synchronized when embedded JournalEntryPages change
for (const hookName of [
  "createJournalEntryPage",
  "updateJournalEntryPage",
  "deleteJournalEntryPage",
]) {
  Hooks.on(hookName, (pageDoc) => {
    const parentJournal = pageDoc?.parent;
    if (!parentJournal) return;
    const sheet = parentJournal.sheet;
    if (sheet instanceof HandoutForgeSheet && sheet.rendered) {
      sheet.render();
    }
  });
}
