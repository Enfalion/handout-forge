/**
 * Handout Forge — Atmospheric Journal Entry Sheet (Foundry VTT V13 & V14)
 *
 * Built strictly on modern Foundry V13/V14 APIs:
 * - `foundry.applications.sheets.journal.JournalEntrySheet`
 * - `foundry.applications.api.ApplicationV2`
 * - `foundry.applications.api.HandlebarsApplicationMixin`
 * - `foundry.applications.ux.TextEditor.implementation.enrichHTML`
 * - Pure Vanilla JS (Zero jQuery, zero ApplicationV1 legacy code).
 */

import {
  MODULE_ID,
  getLayout,
  resolveAssetUrl,
  buildCustomSurfaceStyles,
  buildCustomCoverStyles,
  applyHandoutThemeToElement,
} from "./themes.js";
import { getHandoutFlags } from "./flags.js";
import { playHandoutSound } from "./audio.js";
import { buildPaginatedLeaves } from "./pagination.js";
import { HandoutForgeConfigDialog } from "./config-dialog.js";

const { ApplicationV2, HandlebarsApplicationMixin, DocumentSheetV2 } = foundry.applications.api;

const CoreJournalEntrySheet =
  foundry.applications?.sheets?.journal?.JournalEntrySheet ??
  HandlebarsApplicationMixin(DocumentSheetV2);

const BaseHandoutSheet =
  typeof CoreJournalEntrySheet._renderHTML === "function"
    ? CoreJournalEntrySheet
    : HandlebarsApplicationMixin(CoreJournalEntrySheet);

/**
 * Helper to call TextEditor.enrichHTML using the V13/V14 namespace without deprecation warnings.
 * @param {string} content
 * @param {object} options
 * @returns {Promise<string>}
 */
async function enrichHandoutHTML(content, options = {}) {
  const TextEditorImpl =
    foundry.applications?.ux?.TextEditor?.implementation ??
    foundry.applications?.ux?.TextEditor ??
    globalThis.TextEditor;
  if (!TextEditorImpl?.enrichHTML) return content || "";
  return TextEditorImpl.enrichHTML(content || "", options);
}

/**
 * Helper to open Foundry's native Show Players dialog for a JournalEntry or JournalEntryPage.
 * Uses the Foundry V13/V14 `foundry.documents.collections.Journal.showDialog` API.
 * @param {JournalEntry|JournalEntryPage} doc
 */
async function openNativeShowDialog(doc) {
  if (!doc) return;
  const JournalCollection =
    foundry.documents?.collections?.Journal ?? globalThis.Journal;
  if (typeof JournalCollection?.showDialog === "function") {
    return JournalCollection.showDialog(doc);
  }
  if (typeof doc.show === "function") {
    return doc.show();
  }
}

/**
 * Safely localize a label string if it is a known i18n key.
 * @param {string} label
 * @returns {string}
 */
function localizeLabel(label) {
  if (typeof label !== "string" || !label.trim()) return "";
  return game.i18n?.has?.(label) ? game.i18n.localize(label) : label;
}

/**
 * Create a safe `<i>` FontAwesome icon element from either a ContextMenu HTML string
 * (e.g. `<i class="fas fa-thumbtack"></i>`) or a CSS class string (`fa-solid fa-thumbtack`).
 * @param {string} iconInput
 * @returns {HTMLElement}
 */
function createSafeIconElement(iconInput) {
  const iconEl = document.createElement("i");
  iconEl.className = "fa-solid fa-puzzle-piece";
  if (typeof iconInput !== "string" || !iconInput.trim()) return iconEl;

  const trimmed = iconInput.trim();
  if (trimmed.startsWith("<")) {
    const doc = new DOMParser().parseFromString(trimmed, "text/html");
    const parsed = doc.body.querySelector("i, span");
    if (parsed?.className?.trim()) {
      iconEl.className = parsed.className.trim();
    }
    return iconEl;
  }

  iconEl.className = trimmed;
  return iconEl;
}

/**
 * Core Foundry & Handout Forge page context-menu localization keys / labels that are already
 * handled natively by Handout Forge and should be excluded when collecting third-party actions.
 */
const CORE_PAGE_CONTEXT_KEYS = [
  "JOURNAL.ActionEdit",
  "JOURNAL.EditPage",
  "OWNERSHIP.Configure",
  "JOURNAL.ActionOwnership",
  "JOURNAL.ActionShow",
  "JOURNAL.ShowPlayers",
  "SIDEBAR.Duplicate",
  "JOURNAL.ActionDuplicate",
  "SIDEBAR.Delete",
  "JOURNAL.ActionDelete",
  "HANDOUT_FORGE.ContextMenu.EditPage",
  "HANDOUT_FORGE.ContextMenu.ConfigureOwnership",
  "HANDOUT_FORGE.ContextMenu.ShowPlayers",
  "HANDOUT_FORGE.ContextMenu.Duplicate",
  "HANDOUT_FORGE.ContextMenu.Delete",
];

const CORE_PAGE_CONTEXT_FALLBACK_LABELS = new Set([
  "edit",
  "edit page",
  "configure ownership",
  "show players",
  "duplicate",
  "delete",
]);

/**
 * Extract the raw label string from either a Foundry V14 ContextMenuEntry (`label`)
 * or a Foundry V13 ContextMenuEntry (`name`).
 * @param {object} opt
 * @returns {string}
 */
export function getContextOptionRawLabel(opt) {
  if (!opt || typeof opt !== "object") return "";
  if (typeof opt.label === "string" && opt.label.trim()) return opt.label.trim();
  if (typeof opt.name === "string" && opt.name.trim()) return opt.name.trim();
  return "";
}

/**
 * Evaluate whether a Foundry V13 (`condition`) or V14 (`visible`) ContextMenuEntry
 * is visible for the given target element, with `this` bound to the sheet instance.
 * @param {object} opt
 * @param {object} sheetInstance
 * @param {HTMLElement} target
 * @returns {boolean}
 */
export function evaluateContextOptionVisibility(opt, sheetInstance, target) {
  if (!opt || typeof opt !== "object") return false;
  if (opt.visible === false || opt.condition === false) return false;

  const predicate =
    typeof opt.visible === "function"
      ? opt.visible
      : typeof opt.condition === "function"
        ? opt.condition
        : null;

  if (!predicate) return true;
  try {
    return Boolean(predicate.call(sheetInstance, target));
  } catch {
    return false;
  }
}

/**
 * Invoke either a Foundry V14 ContextMenuEntry (`onClick(event, target)`)
 * or a Foundry V13 ContextMenuEntry (`callback(target)`), with `this` bound to the sheet.
 * @param {object} opt
 * @param {object} sheetInstance
 * @param {Event|null} event
 * @param {HTMLElement} target
 */
export async function invokeContextOption(opt, sheetInstance, event, target) {
  if (typeof opt?.onClick === "function") {
    return opt.onClick.call(sheetInstance, event, target);
  }
  if (typeof opt?.callback === "function") {
    return opt.callback.call(sheetInstance, target);
  }
}

/**
 * Determine whether a ContextMenuEntry has an executable click handler (`onClick` or `callback`).
 * @param {object} opt
 * @returns {boolean}
 */
function hasContextOptionHandler(opt) {
  return typeof opt?.onClick === "function" || typeof opt?.callback === "function";
}

/**
 * Determine whether a page context-menu entry is a built-in Foundry core / Handout Forge
 * action rather than a third-party module action.
 * Supports both V14 (`opt.label`) and V13 (`opt.name`) entry schemas.
 * @param {object} opt
 * @param {Set<object>} [baseRefs]
 * @returns {boolean}
 */
export function isCorePageContextOption(opt, baseRefs = null) {
  if (!opt || typeof opt !== "object") return true;
  if (baseRefs?.has(opt)) return true;

  const rawName = getContextOptionRawLabel(opt);
  if (!rawName) return true;
  if (CORE_PAGE_CONTEXT_KEYS.includes(rawName)) return true;

  const normalizedLabel = localizeLabel(rawName).trim().toLowerCase();
  if (CORE_PAGE_CONTEXT_FALLBACK_LABELS.has(normalizedLabel)) return true;

  for (const key of CORE_PAGE_CONTEXT_KEYS) {
    if (game.i18n?.has?.(key)) {
      const loc = game.i18n.localize(key).trim().toLowerCase();
      if (loc && loc === normalizedLabel) return true;
    }
  }
  return false;
}

/**
 * Augment a page `HTMLElement` with hybrid jQuery-compatible helpers (`[0]`, `length`,
 * `data(key)`, `attr(key)`) without any jQuery dependency so both modern DOM and legacy
 * jQuery-style third-party module callbacks work seamlessly.
 *
 * @param {HTMLElement} el
 * @param {JournalEntry} [journalEntry]
 * @param {JournalEntryPage} [page]
 * @returns {HTMLElement}
 */
export function augmentPageTargetElement(el, journalEntry, page) {
  if (!el) return el;

  const pageId = page?.id ?? el.dataset?.pageId ?? "";
  const entryId = journalEntry?.id ?? page?.parent?.id ?? el.dataset?.entryId ?? "";

  if (el.dataset) {
    if (pageId && !el.dataset.pageId) el.dataset.pageId = pageId;
    if (entryId && !el.dataset.entryId) el.dataset.entryId = entryId;
    if (pageId && !el.dataset.documentId) el.dataset.documentId = pageId;
    if (page?.uuid && !el.dataset.uuid) el.dataset.uuid = page.uuid;
  }

  const toCamelCase = (str) =>
    String(str).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());

  if (el[0] !== el) {
    Object.defineProperty(el, 0, { value: el, enumerable: false, configurable: true });
  }
  if (el.length !== 1) {
    Object.defineProperty(el, "length", { value: 1, enumerable: false, configurable: true });
  }
  if (typeof el.data !== "function") {
    Object.defineProperty(el, "data", {
      value(key) {
        if (key === undefined) return { ...(el.dataset ?? {}) };
        const camel = toCamelCase(key);
        return (
          el.dataset?.[camel] ??
          el.dataset?.[key] ??
          el.getAttribute?.(`data-${key}`) ??
          undefined
        );
      },
      enumerable: false,
      configurable: true,
    });
  }
  if (typeof el.attr !== "function") {
    Object.defineProperty(el, "attr", {
      value(key) {
        return el.getAttribute?.(key) ?? undefined;
      },
      enumerable: false,
      configurable: true,
    });
  }

  return el;
}

/**
 * Create a detached `<li class="directory-item page">` element carrying Foundry's standard
 * `data-page-id` and `data-entry-id` attributes plus hybrid jQuery-compatible helpers
 * (`[0]`, `length`, `data(key)`, `attr(key)`).
 *
 * @param {JournalEntry} journalEntry
 * @param {JournalEntryPage} page
 * @returns {HTMLElement}
 */
export function createSyntheticPageTarget(journalEntry, page) {
  const el = document.createElement("li");
  el.className = "directory-item page";
  const pageId = page?.id ?? "";
  const entryId = journalEntry?.id ?? page?.parent?.id ?? "";
  el.dataset.pageId = pageId;
  el.dataset.entryId = entryId;
  el.dataset.documentId = pageId;
  if (page?.uuid) el.dataset.uuid = page.uuid;
  return augmentPageTargetElement(el, journalEntry, page);
}

/**
 * Core / Handout Forge header control action IDs already exposed in the Handout Forge toolbar
 * or native window chrome, excluded when scanning for third-party module header controls.
 */
const BUILTIN_HEADER_ACTIONS = new Set([
  "openConfig",
  "toggleEditMode",
  "showPlayers",
  "closeSheet",
  "toggleModuleActions",
  "close",
  "configureSheet",
  "configureOwnership",
  "copyUuid",
  "showArtwork",
  "showEntry",
  "toggleControls",
]);

/**
 * Normalize third-party header control entries collected from V13/V14 ApplicationV2 hooks,
 * filtering out Handout Forge's own buttons, core window controls, and invisible/non-invokable items.
 * Exported for unit testing and reuse.
 *
 * @param {Array<object>} rawControls
 * @param {object} sheetInstance
 * @returns {Array<{id: string, group: string, label: string, icon: string, run: Function}>}
 */
export function filterThirdPartyHeaderControls(rawControls, sheetInstance) {
  if (!Array.isArray(rawControls)) return [];
  const results = [];
  const seen = new Set();

  for (const ctrl of rawControls) {
    if (!ctrl || typeof ctrl !== "object") continue;
    if (ctrl.action && BUILTIN_HEADER_ACTIONS.has(ctrl.action)) continue;

    // Respect visible boolean or predicate
    if (ctrl.visible === false) continue;
    if (typeof ctrl.visible === "function") {
      try {
        if (!ctrl.visible.call(sheetInstance)) continue;
      } catch {
        continue;
      }
    }

    // Respect ownership threshold if declared
    if (ctrl.ownership !== undefined && sheetInstance?.document?.testUserPermission) {
      try {
        if (!sheetInstance.document.testUserPermission(game.user, ctrl.ownership)) continue;
      } catch {
        continue;
      }
    }

    const actionFn =
      typeof ctrl.onClick === "function"
        ? null
        : ctrl.action
          ? sheetInstance?.options?.actions?.[ctrl.action] ??
            CoreJournalEntrySheet?.DEFAULT_OPTIONS?.actions?.[ctrl.action] ??
            null
          : null;

    if (typeof ctrl.onClick !== "function" && typeof actionFn !== "function") continue;

    const label = localizeLabel(ctrl.label || ctrl.name || ctrl.action || "");
    if (!label) continue;
    const dedupeKey = `${label}|${ctrl.action ?? ""}|${ctrl.icon ?? ""}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      id: `hf-ext-hdr-${results.length}`,
      group: "journal",
      label,
      icon: ctrl.icon || "",
      run: async (event, triggerEl) => {
        if (typeof ctrl.onClick === "function") {
          return ctrl.onClick.call(sheetInstance, event);
        }
        return actionFn.call(sheetInstance, event, triggerEl);
      },
    });
  }

  return results;
}

export class HandoutForgeSheet extends BaseHandoutSheet {
  constructor(options = {}) {
    super(options);
    /** @type {number} Current leaf index (always even in double-page book mode) */
    this._currentPageIndex = 0;
    /** @type {boolean} Whether GM is currently in inline Edit Mode */
    this._isEditMode = false;
    /** @type {string|null} Currently selected JournalEntryPage ID in Edit Mode */
    this._selectedEditPageId = null;
    /** @type {object|null} Temporary live preview configuration from HandoutForgeConfigDialog */
    this._previewConfig = null;
    /** @type {boolean} True when opened via "Show Players" */
    this._playerShowForced = Boolean(options.playerShowForced);
    /** @type {boolean} Play unroll animation only on initial open */
    this._hasPlayedOpenAnimation = false;
    /** @type {AbortController|null} */
    this._paginationAbort = null;
    /** @type {HandoutForgeConfigDialog|null} */
    this._configDialog = null;
    /** @type {object|null} Active Foundry ContextMenu instance for Edit Mode pages */
    this._pageContextMenu = null;
    /** @type {Array<object>} Discovered third-party module actions for Handout View */
    this._thirdPartyActions = [];
    /** @type {Function|null} Document click/key handler dismissing the Module Actions menu */
    this._dismissModuleActionsHandler = null;
    /** @type {string|null} Last applied options.pageId target */
    this._lastAppliedOptionPageId = null;
  }

  static DEFAULT_OPTIONS = {
    classes: ["handout-forge-sheet", "hf-frameless"],
    tag: "div",
    window: {
      icon: "fa-solid fa-scroll",
      resizable: true,
      minimizable: true,
    },
    position: {
      width: 960,
      height: 800,
    },
    actions: {
      openConfig: HandoutForgeSheet.#onOpenConfig,
      toggleEditMode: HandoutForgeSheet.#onToggleEditMode,
      showPlayers: HandoutForgeSheet.#onShowPlayers,
      toggleModuleActions: HandoutForgeSheet.#onToggleModuleActions,
      closeSheet: HandoutForgeSheet.#onCloseSheet,
      prevPage: HandoutForgeSheet.#onPrevPage,
      nextPage: HandoutForgeSheet.#onNextPage,
      goToLeaf: HandoutForgeSheet.#onGoToLeaf,
      selectEditPage: HandoutForgeSheet.#onSelectEditPage,
      createTextPage: HandoutForgeSheet.#onCreateTextPage,
      createImagePage: HandoutForgeSheet.#onCreateImagePage,
      saveEditPage: HandoutForgeSheet.#onSaveEditPage,
      openNativePageEditor: HandoutForgeSheet.#onOpenNativePageEditor,
      browseEditImage: HandoutForgeSheet.#onBrowseEditImage,
      movePageUp: HandoutForgeSheet.#onMovePageUp,
      movePageDown: HandoutForgeSheet.#onMovePageDown,
      deletePage: HandoutForgeSheet.#onDeletePage,
    },
  };

  static PARTS = {
    handout: {
      template: `modules/${MODULE_ID}/templates/handout-sheet.hbs`,
      scrollable: [".hf-scroll-body", ".hf-editor-page-list"],
    },
  };

  /**
   * Jump directly to a specific leaf index and re-render.
   * @param {number} index
   */
  async goToLeafIndex(index) {
    const config = this._previewConfig ?? getHandoutFlags(this.document);
    const layout = getLayout(config.layout);
    const step = layout.pagesPerSpread === 2 ? 2 : 1;
    const rawTarget = Math.max(0, Number(index) || 0);
    this._currentPageIndex = step === 2 ? Math.floor(rawTarget / 2) * 2 : rawTarget;
    await this.render();
  }

  /**
   * Apply a temporary live-preview configuration from HandoutForgeConfigDialog.
   * @param {object} draftConfig
   */
  async applyLivePreview(draftConfig) {
    this._previewConfig = { ...draftConfig };
    this._syncWindowDimensions(this._previewConfig);
    await this.render();
  }

  /**
   * Clear any temporary live-preview configuration.
   * @param {object} [options]
   * @param {boolean} [options.silent=false]
   */
  async clearLivePreview({ silent = false } = {}) {
    if (!this._previewConfig) return;
    this._previewConfig = null;
    if (!silent && this.rendered) {
      this._syncWindowDimensions(getHandoutFlags(this.document));
      await this.render();
    }
  }

  /**
   * Synchronize the ApplicationV2 window size to match the active layout and scale setting.
   * @param {object} config
   */
  _syncWindowDimensions(config) {
    const layout = getLayout(config.layout);
    const scaleSetting = Number(game.settings?.get(MODULE_ID, "defaultScale") ?? 90) / 100;
    const maxW = Math.floor(window.innerWidth * 0.94);
    const maxH = Math.floor(window.innerHeight * 0.92);

    const targetW = Math.min(maxW, Math.round(layout.baseWidth * scaleSetting));
    const targetH = Math.min(maxH, Math.round(layout.baseHeight * scaleSetting));

    if (this.rendered) {
      this.setPosition({ width: targetW, height: targetH });
    } else {
      this.options.position.width = targetW;
      this.options.position.height = targetH;
    }
  }

  /** @override */
  async _prepareContext(options) {
    const config = this._previewConfig ?? getHandoutFlags(this.document);
    const layout = getLayout(config.layout);
    const isGM = Boolean(game.user?.isGM);
    const isOwner = Boolean(this.document?.isOwner);
    const canEditPages = isGM && !this._playerShowForced;
    const isEditMode = Boolean(this._isEditMode && canEditPages);

    // Sort JournalEntryPages by their sort order
    const sortedDocs = [...(this.document?.pages ?? [])].sort(
      (a, b) => (a.sort ?? 0) - (b.sort ?? 0)
    );

    if (!this._selectedEditPageId && sortedDocs.length > 0) {
      this._selectedEditPageId = sortedDocs[0].id;
    } else if (
      this._selectedEditPageId &&
      !sortedDocs.some((p) => p.id === this._selectedEditPageId)
    ) {
      this._selectedEditPageId = sortedDocs[0]?.id ?? null;
    }

    // Enrich all pages via TextEditor.enrichHTML
    const rawPages = [];
    for (const pageDoc of sortedDocs) {
      const isImage = pageDoc.type === "image";
      let enrichedHtml = "";
      let rawContent = "";

      if (isImage) {
        const safeSrc = foundry.utils.escapeHTML(pageDoc.src || "");
        const safeAlt = foundry.utils.escapeHTML(pageDoc.name || "");
        const safeCaption = pageDoc.image?.caption
          ? `<figcaption>${foundry.utils.escapeHTML(pageDoc.image.caption)}</figcaption>`
          : "";
        enrichedHtml = `<figure class="hf-image-figure"><img src="${safeSrc}" alt="${safeAlt}">${safeCaption}</figure>`;
      } else {
        rawContent = pageDoc.text?.content ?? "";
        enrichedHtml = await enrichHandoutHTML(rawContent, {
          secrets: isGM || isOwner,
          documents: true,
          links: true,
          rolls: true,
          embeds: true,
          async: true,
          relativeTo: pageDoc,
        });
      }

      rawPages.push({
        id: pageDoc.id,
        name: pageDoc.name || "",
        type: pageDoc.type,
        isImage,
        showTitle: pageDoc.title?.show !== false,
        src: pageDoc.src || "",
        caption: pageDoc.image?.caption || "",
        rawContent,
        enrichedHtml,
        isSelected: pageDoc.id === this._selectedEditPageId,
      });
    }

    const activeEditPage = rawPages.find((p) => p.id === this._selectedEditPageId) ?? rawPages[0] ?? null;

    // Calculate leaf size for auto-pagination measurement
    const scaleSetting = Number(game.settings?.get(MODULE_ID, "defaultScale") ?? 90) / 100;
    const sheetW = this.position?.width || Math.round(layout.baseWidth * scaleSetting);
    const sheetH = this.position?.height || Math.round(layout.baseHeight * scaleSetting);
    const leafWidth =
      layout.pagesPerSpread === 2 ? Math.floor((sheetW - 96) / 2) : Math.floor(sheetW - 84);
    const leafHeight = Math.floor(sheetH - 96);

    // Create a temporary themed measurement host so auto-pagination has exact CSS metrics
    this._paginationAbort?.abort();
    const abortController = (this._paginationAbort = new AbortController());

    const measureHost = document.createElement("div");
    measureHost.className = "handout-forge-sheet hf-measure-host";
    applyHandoutThemeToElement(measureHost, config);
    Object.assign(measureHost.style, {
      position: "fixed",
      top: "-9999px",
      left: "-9999px",
      width: `${sheetW}px`,
      height: `${sheetH}px`,
      visibility: "hidden",
      pointerEvents: "none",
    });
    document.body.appendChild(measureHost);

    let leaves = [];
    let tocEntries = [];
    try {
      const paginated = await buildPaginatedLeaves({
        rawPages,
        config,
        layout,
        measureHost,
        leafSize: { width: leafWidth, height: leafHeight },
        signal: abortController.signal,
      });
      leaves = paginated.leaves;
      tocEntries = paginated.tocEntries;
    } catch (err) {
      if (err?.name !== "AbortError") {
        console.warn(`${MODULE_ID} | Auto-pagination fallback to manual leaves:`, err);
      }
      const fallback = await buildPaginatedLeaves({
        rawPages,
        config: { ...config, paginationMode: "manual" },
        layout,
      });
      leaves = fallback.leaves;
      tocEntries = fallback.tocEntries;
    } finally {
      measureHost.remove();
      if (this._paginationAbort === abortController) {
        this._paginationAbort = null;
      }
    }

    // Jump directly to a targeted pageId when shown via Foundry's native Show Players dialog
    const step = layout.pagesPerSpread === 2 ? 2 : 1;
    if (options?.pageId && options.pageId !== this._lastAppliedOptionPageId) {
      const targetLeafIdx = leaves.findIndex((l) => !l.isToc && l.pageId === options.pageId);
      if (targetLeafIdx >= 0) {
        this._currentPageIndex =
          step === 2 ? Math.floor(targetLeafIdx / 2) * 2 : targetLeafIdx;
        this._lastAppliedOptionPageId = options.pageId;
      }
    }

    // Clamp current page index to valid bounds
    const maxIndex = Math.max(0, leaves.length - 1);
    if (this._currentPageIndex > maxIndex) {
      this._currentPageIndex = step === 2 ? Math.floor(maxIndex / 2) * 2 : maxIndex;
    }
    if (step === 2 && this._currentPageIndex % 2 !== 0) {
      this._currentPageIndex = Math.max(0, this._currentPageIndex - 1);
    }

    const leftLeaf = leaves[this._currentPageIndex] ?? null;
    const rightLeaf = layout.pagesPerSpread === 2 ? leaves[this._currentPageIndex + 1] ?? null : null;
    const currentLeaf = leftLeaf;

    const canGoPrev = this._currentPageIndex > 0;
    const canGoNext = this._currentPageIndex + step < leaves.length;
    const showNavigation = leaves.length > step;
    const hasTocLeaf = leaves.some((l) => l.isToc);

    const unrollClass =
      layout.id === "scroll" && config.unrollAnimation && !this._hasPlayedOpenAnimation
        ? "hf-unroll-animate"
        : "";

    const isFolioCentered = config.pageNumberPosition === "center";
    const folioAlignClass = isFolioCentered ? "hf-folio-align-center" : "hf-folio-align-edge";
    const useNewspaperColumns = Boolean(
      layout.id === "newspaper" && config.newspaperColumns && config.paginationMode !== "auto"
    );

    const datapadSourceLabel = config.headerText?.trim() || this.document?.name || "LOG_ENTRY";
    const datapadFileSlug = datapadSourceLabel
      .toUpperCase()
      .replace(/[^A-Z0-9._-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32) || "DATAPAD_01";

    const resolvedCustomTexture = resolveAssetUrl(config.customTexture);
    const resolvedCustomCoverTexture = resolveAssetUrl(config.customCoverTexture);
    const surfaceStyles = buildCustomSurfaceStyles(layout.id, config.customTexture);
    const coverStyles = buildCustomCoverStyles(layout.id, config.customCoverTexture);

    return {
      journalId: this.document?.id,
      journalName: this.document?.name || "",
      config,
      layout,
      isGM,
      canEditPages,
      isEditMode,
      rawPages,
      hasPages: rawPages.length > 0,
      activeEditPage,
      leaves,
      tocEntries,
      hasTocLeaf,
      currentPageIndex: this._currentPageIndex,
      leftLeaf,
      rightLeaf,
      currentLeaf,
      canGoPrev,
      canGoNext,
      showNavigation,
      isFolioCentered,
      folioAlignClass,
      showInscriptionHeader: Boolean(
        config.headerText && layout.id !== "newspaper" && layout.id !== "datapad"
      ),
      isDoubleBookLayout: layout.id === "book-double",
      isSingleBookLayout: layout.id === "book-single",
      isLetterLayout: layout.id === "letter",
      isScrollLayout: layout.id === "scroll",
      isStoneTablet: layout.id === "stone-tablet",
      isWoodenPlaque: layout.id === "wooden-plaque",
      isNewspaperLayout: layout.id === "newspaper",
      isDatapadLayout: layout.id === "datapad",
      useNewspaperColumns,
      datapadFileSlug,
      resolvedCustomTexture,
      resolvedCustomCoverTexture,
      surfaceStyles,
      coverStyles,
      showLetterWaxSeal: Boolean(layout.supports.waxSeal && config.showWaxSeal),
      unrollClass,
    };
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    return context;
  }

  /** @override */
  _onFirstRender(context, options) {
    DocumentSheetV2.prototype._onFirstRender?.call(this, context, options);
    const config = this._previewConfig ?? getHandoutFlags(this.document);
    this._syncWindowDimensions(config);
    playHandoutSound({
      layout: config.layout,
      soundPreset: config.soundPreset,
      action: "open",
    });
    this._hasPlayedOpenAnimation = true;
  }

  /** @override */
  _onRender(context, options) {
    DocumentSheetV2.prototype._onRender?.call(this, context, options);
    const rootEl = this.element;
    if (!rootEl) return;

    const config = this._previewConfig ?? getHandoutFlags(this.document);
    applyHandoutThemeToElement(rootEl, config);

    rootEl.classList.toggle("hf-player-view", !game.user?.isGM || this._playerShowForced);
    rootEl.classList.toggle("hf-edit-active", Boolean(this._isEditMode && game.user?.isGM));

    // Enable smooth window dragging via the floating frameless header bar
    this.#bindFramelessDrag(rootEl);

    // Enable keyboard Left/Right arrow navigation when viewing a paginated handout
    this.#bindKeyboardNavigation(rootEl);

    // Enable Secret block reveal/hide toggle buttons for GMs inside enriched HTML
    this.#bindSecretBlockToggles(rootEl);

    // Attach native Foundry ContextMenu to Edit Mode page list (with third-party hook support)
    this.#bindEditModePageContextMenu(rootEl);

    // Populate conditional third-party Module Actions button in Handout View toolbar
    this.#syncThirdPartyToolbarActions(rootEl);

    // Enable Journal Title change on blur/enter in Edit Mode
    const titleInput = rootEl.querySelector("input.hf-input-journal-title");
    titleInput?.addEventListener("change", async (ev) => {
      const newName = ev.currentTarget.value?.trim();
      if (newName && newName !== this.document.name) {
        await this.document.update({ name: newName });
      }
    });
  }

  /** @override */
  _onClose(options) {
    DocumentSheetV2.prototype._onClose?.call(this, options);
    this._paginationAbort?.abort();
    this._pageContextMenu?.close?.({ animate: false });
    this._pageContextMenu = null;
    this.#closeModuleActionsMenu();
    this._lastAppliedOptionPageId = null;
    const config = getHandoutFlags(this.document);
    playHandoutSound({
      layout: config.layout,
      soundPreset: config.soundPreset,
      action: "close",
    });
    if (this._configDialog?.rendered) {
      this._configDialog.close();
    }
  }

  /**
   * Allow dragging the frameless window from `.hf-floating-header`.
   * @param {HTMLElement} rootEl
   */
  #bindFramelessDrag(rootEl) {
    const header = rootEl.querySelector(".hf-floating-header");
    if (!header || header.dataset.hfDragBound) return;
    header.dataset.hfDragBound = "1";

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let initialLeft = 0;
    let initialTop = 0;

    header.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || ev.target.closest("button, input, select, a")) return;
      dragging = true;
      startX = ev.clientX;
      startY = ev.clientY;
      const rect = rootEl.getBoundingClientRect();
      initialLeft = this.position?.left ?? rect.left;
      initialTop = this.position?.top ?? rect.top;
      header.setPointerCapture(ev.pointerId);
    });

    header.addEventListener("pointermove", (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      this.setPosition({
        left: Math.max(0, initialLeft + dx),
        top: Math.max(0, initialTop + dy),
      });
    });

    const stopDrag = (ev) => {
      if (!dragging) return;
      dragging = false;
      try {
        header.releasePointerCapture(ev.pointerId);
      } catch {
        // Ignore if pointer capture already released
      }
    };
    header.addEventListener("pointerup", stopDrag);
    header.addEventListener("pointercancel", stopDrag);
  }

  /**
   * Bind Left/Right arrow keys for page turning when not focused in an input/textarea.
   * @param {HTMLElement} rootEl
   */
  #bindKeyboardNavigation(rootEl) {
    if (rootEl.dataset.hfKeysBound) return;
    rootEl.dataset.hfKeysBound = "1";
    rootEl.tabIndex = -1;

    rootEl.addEventListener("keydown", (ev) => {
      if (this._isEditMode) return;
      if (ev.target.closest("input, textarea, select, [contenteditable]")) return;
      if (ev.key === "ArrowLeft") {
        const prevBtn = rootEl.querySelector('[data-action="prevPage"]:not([disabled])');
        if (prevBtn) {
          ev.preventDefault();
          prevBtn.click();
        }
      } else if (ev.key === "ArrowRight") {
        const nextBtn = rootEl.querySelector('[data-action="nextPage"]:not([disabled])');
        if (nextBtn) {
          ev.preventDefault();
          nextBtn.click();
        }
      }
    });
  }

  /**
   * Bind GM reveal/unreveal buttons inside enriched `<section class="secret">` blocks.
   * @param {HTMLElement} rootEl
   */
  #bindSecretBlockToggles(rootEl) {
    if (!game.user?.isGM) return;
    for (const secretSec of rootEl.querySelectorAll("section.secret")) {
      const btn = secretSec.querySelector("button.reveal");
      if (!btn || btn.dataset.hfBound) continue;
      btn.dataset.hfBound = "1";
      btn.addEventListener("click", async (ev) => {
        ev.preventDefault();
        secretSec.classList.toggle("revealed");
      });
    }
  }

  /**
   * Resolve a JournalEntryPage document from a ContextMenu target HTMLElement.
   * @param {HTMLElement} target
   * @returns {JournalEntryPage|null}
   */
  #resolvePageFromElement(target) {
    const el = target instanceof HTMLElement ? target : target?.[0] ?? null;
    const pageId =
      el?.dataset?.pageId ??
      el?.dataset?.documentId ??
      el?.closest?.("[data-page-id]")?.dataset?.pageId ??
      null;
    if (!pageId) return null;
    return this.document?.pages?.get(pageId) ?? null;
  }

  /**
   * Build the standard Foundry JournalEntryPage context-menu actions for GM Edit Mode,
   * using V14 (`label`, `visible`, `onClick`) on Foundry V14+ and V13 (`name`, `condition`,
   * `callback`) on Foundry V13 for zero deprecation warnings.
   * @returns {Array<object>}
   */
  #getBasePageContextOptions() {
    const isV14Plus = Number(game.release?.generation ?? 13) >= 14;
    const makeEntry = (key, iconClass, predicate, handler) => {
      if (isV14Plus) {
        return {
          label: key,
          icon: iconClass,
          visible: (li) => predicate(li),
          onClick: async (event, li) => handler(li),
        };
      }
      return {
        name: key,
        icon: `<i class="${iconClass}"></i>`,
        condition: (li) => predicate(li),
        callback: async (li) => handler(li),
      };
    };

    return [
      makeEntry(
        "HANDOUT_FORGE.ContextMenu.EditPage",
        "fa-solid fa-pen-to-square",
        (li) => Boolean(this.#resolvePageFromElement(li)),
        async (li) => {
          const page = this.#resolvePageFromElement(li);
          if (!page) return;
          this._selectedEditPageId = page.id;
          await this.render();
        }
      ),
      makeEntry(
        "HANDOUT_FORGE.ContextMenu.ConfigureOwnership",
        "fa-solid fa-lock",
        (li) => Boolean(game.user?.isGM && this.#resolvePageFromElement(li)),
        async (li) => {
          const page = this.#resolvePageFromElement(li);
          if (!page) return;
          await this.#openPageOwnershipConfig(page);
        }
      ),
      makeEntry(
        "HANDOUT_FORGE.ContextMenu.ShowPlayers",
        "fa-solid fa-eye",
        (li) => Boolean(game.user?.isGM && this.#resolvePageFromElement(li)),
        async (li) => {
          const page = this.#resolvePageFromElement(li);
          if (!page) return;
          await openNativeShowDialog(page);
        }
      ),
      makeEntry(
        "HANDOUT_FORGE.ContextMenu.Duplicate",
        "fa-solid fa-copy",
        (li) => Boolean(this.document?.isOwner && this.#resolvePageFromElement(li)),
        async (li) => {
          const page = this.#resolvePageFromElement(li);
          if (!page) return;
          await this.#duplicatePage(page);
        }
      ),
      makeEntry(
        "HANDOUT_FORGE.ContextMenu.Delete",
        "fa-solid fa-trash",
        (li) => Boolean(this.document?.isOwner && this.#resolvePageFromElement(li)),
        async (li) => {
          const page = this.#resolvePageFromElement(li);
          if (!page) return;
          await this.#deletePageById(page.id);
        }
      ),
    ];
  }

  /**
   * Query Foundry V13/V14's native `JournalEntrySheet` page context-menu pipeline and
   * standard/legacy hooks, returning both the full Edit Mode menu list and the filtered
   * third-party-only page options. Supports both V14 (`label`/`visible`/`onClick`) and
   * V13 (`name`/`condition`/`callback`) third-party ContextMenuEntry shapes.
   * @returns {{allOptions: Array<object>, thirdPartyOptions: Array<object>}}
   */
  #collectPageContextMenuOptions() {
    const baseOptions = this.#getBasePageContextOptions();
    const baseRefs = new Set(baseOptions);

    // Seed probe array with Foundry's native JournalEntrySheet._getEntryContextOptions
    // (captures core actions + any libWrapper / monkey-patched third-party page actions)
    const probeOptions = [];
    const nativeProto = foundry.applications?.sheets?.journal?.JournalEntrySheet?.prototype;
    if (typeof nativeProto?._getEntryContextOptions === "function") {
      try {
        const nativeResult = nativeProto._getEntryContextOptions.call(this);
        if (Array.isArray(nativeResult)) {
          probeOptions.push(...nativeResult);
        }
      } catch (err) {
        console.warn(`${MODULE_ID} | Error calling JournalEntrySheet._getEntryContextOptions:`, err);
      }
    }

    // If native prototype returned no base entries, seed with Handout Forge's own base list
    // so hooks inspecting existing entries see a standard context menu array
    if (probeOptions.length === 0) {
      probeOptions.push(...baseOptions);
    }

    for (const hookName of [
      "getJournalEntryPageContextOptions",
      "getJournalPageContextOptions",
      "getJournalEntrySheetContextOptions",
    ]) {
      try {
        Hooks.call(hookName, this, probeOptions);
      } catch (err) {
        console.warn(`${MODULE_ID} | Error executing ${hookName} hook:`, err);
      }
    }

    // Extract deduplicated third-party page options (filtering out core Foundry & Handout Forge actions)
    const seenThirdParty = new Set();
    const thirdPartyOptions = [];

    for (const opt of probeOptions) {
      if (!opt || typeof opt !== "object") continue;
      if (isCorePageContextOption(opt, baseRefs)) continue;
      const rawLabel = getContextOptionRawLabel(opt);
      const key = `${rawLabel}|${opt.icon ?? ""}`;
      if (seenThirdParty.has(key)) continue;
      seenThirdParty.add(key);
      thirdPartyOptions.push(opt);
    }

    // Adapt third-party entries for Edit Mode ContextMenu to match the active Foundry generation
    // while augmenting right-clicked <li> items with hybrid DOM + jQuery-compatible helpers
    const isV14Plus = Number(game.release?.generation ?? 13) >= 14;
    const wrappedThirdPartyForEdit = thirdPartyOptions.map((opt) => {
      const rawLabel = getContextOptionRawLabel(opt);
      const rawIcon = typeof opt.icon === "string" ? opt.icon.trim() : "";
      const v13Icon = rawIcon
        ? rawIcon.startsWith("<")
          ? rawIcon
          : `<i class="${rawIcon}"></i>`
        : '<i class="fa-solid fa-puzzle-piece"></i>';

      const checkVisible = (li) => {
        const page = this.#resolvePageFromElement(li);
        const target = augmentPageTargetElement(li, this.document, page);
        return evaluateContextOptionVisibility(opt, this, target);
      };

      const runAction = (event, li) => {
        const page = this.#resolvePageFromElement(li);
        const target = augmentPageTargetElement(li, this.document, page);
        return invokeContextOption(opt, this, event, target);
      };

      if (isV14Plus) {
        return {
          label: rawLabel,
          icon: rawIcon || "fa-solid fa-puzzle-piece",
          visible: checkVisible,
          onClick: runAction,
        };
      }
      return {
        name: rawLabel,
        icon: v13Icon,
        condition: checkVisible,
        callback: (li) => runAction(null, li),
      };
    });

    return {
      allOptions: [...baseOptions, ...wrappedThirdPartyForEdit],
      thirdPartyOptions,
    };
  }

  /**
   * Attach Foundry's native V13/V14 `ContextMenu` (`jQuery: false`) to the Edit Mode page list.
   * @param {HTMLElement} rootEl
   */
  #bindEditModePageContextMenu(rootEl) {
    this._pageContextMenu?.close?.({ animate: false });
    this._pageContextMenu = null;

    if (!this._isEditMode || !game.user?.isGM) return;
    const listEl = rootEl.querySelector(".hf-editor-page-list");
    if (!listEl) return;

    const ContextMenuCls =
      foundry.applications?.ux?.ContextMenu?.implementation ??
      foundry.applications?.ux?.ContextMenu;
    if (!ContextMenuCls) return;

    const { allOptions } = this.#collectPageContextMenuOptions();
    this._pageContextMenu = new ContextMenuCls(listEl, ".hf-editor-page-item", allOptions, {
      jQuery: false,
      fixed: true,
    });
  }

  /**
   * Collect third-party module header controls and page context options for the active
   * Handout View (for both GMs and Players) and conditionally display the compact
   * "Module Actions" toolbar button whenever at least one valid option exists.
   * @param {HTMLElement} rootEl
   */
  #syncThirdPartyToolbarActions(rootEl) {
    this.#closeModuleActionsMenu();
    this._thirdPartyActions = [];

    const wrapper = rootEl.querySelector(".hf-module-actions-wrapper");
    const menuEl = wrapper?.querySelector(".hf-module-actions-menu");
    if (!wrapper || !menuEl) return;

    if (this._isEditMode) {
      wrapper.hidden = true;
      menuEl.replaceChildren();
      return;
    }

    // 1. Collect third-party ApplicationV2 header controls
    const rawHeaderControls = [];
    for (const hookName of [
      "getHeaderControlsJournalEntrySheet",
      "getHeaderControlsHandoutForgeSheet",
      "getHeaderControlsDocumentSheetV2",
      "getHeaderControlsApplicationV2",
    ]) {
      try {
        Hooks.callAll(hookName, this, rawHeaderControls);
      } catch (err) {
        console.warn(`${MODULE_ID} | Error executing ${hookName} hook:`, err);
      }
    }
    const headerActions = filterThirdPartyHeaderControls(rawHeaderControls, this);

    // 2. Collect third-party page context-menu options for currently displayed JournalEntryPage(s)
    const { thirdPartyOptions } = this.#collectPageContextMenuOptions();
    const visiblePages = [];
    const seenPageIds = new Set();

    for (const article of rootEl.querySelectorAll("article.journal-entry-page[data-page-id]")) {
      const pageId = article.dataset.pageId;
      if (!pageId || seenPageIds.has(pageId)) continue;
      const pageDoc = this.document?.pages?.get(pageId);
      if (!pageDoc) continue;
      seenPageIds.add(pageId);
      visiblePages.push({ pageId, pageDoc });
    }

    const pageActions = [];
    const multiPageVisible = visiblePages.length > 1;

    for (const { pageId, pageDoc } of visiblePages) {
      const syntheticTarget = createSyntheticPageTarget(this.document, pageDoc);

      for (const opt of thirdPartyOptions) {
        if (!hasContextOptionHandler(opt)) continue;
        if (!evaluateContextOptionVisibility(opt, this, syntheticTarget)) continue;

        const rawLabel = localizeLabel(getContextOptionRawLabel(opt));
        if (!rawLabel) continue;

        const displayLabel = multiPageVisible ? `${pageDoc.name}: ${rawLabel}` : rawLabel;

        pageActions.push({
          id: `hf-ext-page-${pageId}-${pageActions.length}`,
          group: multiPageVisible
            ? game.i18n.format("HANDOUT_FORGE.ContextMenu.PageGroup", { name: pageDoc.name })
            : "page",
          pageId,
          label: displayLabel,
          icon: opt.icon || "",
          run: async (ev) => {
            const freshTarget = createSyntheticPageTarget(this.document, pageDoc);
            return invokeContextOption(opt, this, ev, freshTarget);
          },
        });
      }
    }

    const combined = [...headerActions, ...pageActions];
    this._thirdPartyActions = combined;

    if (combined.length === 0) {
      wrapper.hidden = true;
      menuEl.replaceChildren();
      return;
    }

    // Build clean, XSS-safe dropdown menu DOM
    menuEl.replaceChildren();
    const showGroupHeaders =
      (headerActions.length > 0 && pageActions.length > 0) || multiPageVisible;
    let lastGroup = null;

    for (const item of combined) {
      if (showGroupHeaders && item.group !== lastGroup) {
        lastGroup = item.group;
        const groupHeader = document.createElement("div");
        groupHeader.className = "hf-module-actions-group";
        groupHeader.textContent =
          item.group === "journal"
            ? game.i18n.localize("HANDOUT_FORGE.ContextMenu.JournalGroup")
            : item.group === "page"
              ? visiblePages[0]?.pageDoc?.name ?? ""
              : item.group;
        if (groupHeader.textContent) menuEl.appendChild(groupHeader);
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hf-module-action-item";
      btn.setAttribute("role", "menuitem");
      btn.appendChild(createSafeIconElement(item.icon));

      const span = document.createElement("span");
      span.textContent = item.label;
      btn.appendChild(span);

      btn.addEventListener("click", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.#closeModuleActionsMenu();
        try {
          await item.run(ev, btn);
        } catch (err) {
          console.error(`${MODULE_ID} | Error executing module action "${item.label}":`, err);
        }
        if (this.rendered && this.element) {
          this.#syncThirdPartyToolbarActions(this.element);
        }
      });

      menuEl.appendChild(btn);
    }

    wrapper.hidden = false;
  }

  /**
   * Close the Handout View third-party Module Actions dropdown if open.
   */
  #closeModuleActionsMenu() {
    if (this._dismissModuleActionsHandler) {
      document.removeEventListener("pointerdown", this._dismissModuleActionsHandler, true);
      document.removeEventListener("keydown", this._dismissModuleActionsHandler, true);
      this._dismissModuleActionsHandler = null;
    }
    const wrapper = this.element?.querySelector(".hf-module-actions-wrapper");
    const btn = wrapper?.querySelector(".hf-ctrl-module-actions");
    const menu = wrapper?.querySelector(".hf-module-actions-menu");
    if (menu) menu.hidden = true;
    if (btn) {
      btn.classList.remove("active");
      btn.setAttribute("aria-expanded", "false");
    }
  }

  /**
   * Open Foundry's native DocumentOwnershipConfig (ApplicationV2) for a specific JournalEntryPage.
   * @param {JournalEntryPage} page
   */
  async #openPageOwnershipConfig(page) {
    if (!page) return;
    const OwnershipConfigCls =
      foundry.applications?.apps?.DocumentOwnershipConfig ??
      globalThis.DocumentOwnershipConfig;
    if (!OwnershipConfigCls) return;
    const app = new OwnershipConfigCls({ document: page });
    await app.render({ force: true });
  }

  /**
   * Duplicate a JournalEntryPage within this JournalEntry.
   * @param {JournalEntryPage} page
   */
  async #duplicatePage(page) {
    if (!page || !this.document?.isOwner) return;
    const cloneData = typeof page.toObject === "function" ? page.toObject() : { ...page };
    delete cloneData._id;
    cloneData.name = game.i18n.format("HANDOUT_FORGE.ContextMenu.DuplicateName", {
      name: page.name,
    });
    cloneData.sort = (page.sort ?? 0) + 1;

    const created = await this.document.createEmbeddedDocuments("JournalEntryPage", [cloneData]);
    if (created?.[0]) {
      this._selectedEditPageId = created[0].id;
      await this.render();
    }
  }

  /**
   * Prompt and delete a JournalEntryPage by ID.
   * @param {string} pageId
   */
  async #deletePageById(pageId) {
    const page = this.document?.pages?.get(pageId);
    if (!page) return;

    const DialogV2 = foundry.applications?.api?.DialogV2;
    let confirmed = false;
    if (DialogV2?.confirm) {
      confirmed = await DialogV2.confirm({
        window: {
          title: game.i18n.localize("HANDOUT_FORGE.Editor.DeletePageConfirmTitle"),
        },
        content: `<p>${game.i18n.format("HANDOUT_FORGE.Editor.DeletePageConfirmContent", {
          name: foundry.utils.escapeHTML(page.name),
        })}</p>`,
        rejectClose: false,
      });
    } else {
      confirmed = window.confirm(
        game.i18n.format("HANDOUT_FORGE.Editor.DeletePageConfirmContent", { name: page.name })
      );
    }

    if (!confirmed) return;
    await page.delete();
    if (this._selectedEditPageId === pageId) {
      this._selectedEditPageId = null;
    }
    await this.render();
  }

  /* ------------------------------------------------------------------------ */
  /*  ApplicationV2 Action Handlers                                           */
  /* ------------------------------------------------------------------------ */

  static async #onOpenConfig(event, target) {
    event.preventDefault();
    if (!game.user?.isGM) return;

    if (this._configDialog?.rendered) {
      this._configDialog.bringToFront?.();
      return;
    }

    this._configDialog = new HandoutForgeConfigDialog({
      journal: this.document,
      sheet: this,
    });
    await this._configDialog.render({ force: true });
  }

  static async #onToggleEditMode(event, target) {
    event.preventDefault();
    if (!game.user?.isGM) return;
    this._isEditMode = !this._isEditMode;
    this._playerShowForced = false;
    await this.render();
  }

  static async #onShowPlayers(event, target) {
    event.preventDefault();
    if (!game.user?.isGM || !this.document) return;
    await openNativeShowDialog(this.document);
  }

  static #onToggleModuleActions(event, target) {
    event.preventDefault();
    event.stopPropagation();

    const wrapper = this.element?.querySelector(".hf-module-actions-wrapper");
    const menu = wrapper?.querySelector(".hf-module-actions-menu");
    const btn = wrapper?.querySelector(".hf-ctrl-module-actions");
    if (!wrapper || !menu || !btn) return;

    const isOpening = menu.hidden;
    this.#closeModuleActionsMenu();
    if (!isOpening) return;

    menu.hidden = false;
    btn.classList.add("active");
    btn.setAttribute("aria-expanded", "true");

    this._dismissModuleActionsHandler = (ev) => {
      if (ev.type === "keydown") {
        if (ev.key === "Escape") this.#closeModuleActionsMenu();
        return;
      }
      if (!wrapper.contains(ev.target)) {
        this.#closeModuleActionsMenu();
      }
    };
    document.addEventListener("pointerdown", this._dismissModuleActionsHandler, true);
    document.addEventListener("keydown", this._dismissModuleActionsHandler, true);
  }

  static async #onCloseSheet(event, target) {
    event.preventDefault();
    await this.close();
  }

  static async #onPrevPage(event, target) {
    event.preventDefault();
    const config = this._previewConfig ?? getHandoutFlags(this.document);
    const layout = getLayout(config.layout);
    const step = layout.pagesPerSpread === 2 ? 2 : 1;
    if (this._currentPageIndex <= 0) return;

    this._currentPageIndex = Math.max(0, this._currentPageIndex - step);
    playHandoutSound({
      layout: config.layout,
      soundPreset: config.soundPreset,
      action: "turn",
    });
    this.#animatePageTurn("prev");
    await this.render();
  }

  static async #onNextPage(event, target) {
    event.preventDefault();
    const config = this._previewConfig ?? getHandoutFlags(this.document);
    const layout = getLayout(config.layout);
    const step = layout.pagesPerSpread === 2 ? 2 : 1;

    this._currentPageIndex += step;
    playHandoutSound({
      layout: config.layout,
      soundPreset: config.soundPreset,
      action: "turn",
    });
    this.#animatePageTurn("next");
    await this.render();
  }

  static async #onGoToLeaf(event, target) {
    event.preventDefault();
    const targetIdx = Number(target.dataset.leafIndex ?? 0);
    const config = this._previewConfig ?? getHandoutFlags(this.document);
    const layout = getLayout(config.layout);
    const step = layout.pagesPerSpread === 2 ? 2 : 1;

    this._currentPageIndex = step === 2 ? Math.floor(targetIdx / 2) * 2 : targetIdx;
    playHandoutSound({
      layout: config.layout,
      soundPreset: config.soundPreset,
      action: "turn",
    });
    this.#animatePageTurn("toc");
    await this.render();
  }

  #animatePageTurn(direction) {
    const el = this.element;
    if (!el) return;
    el.classList.remove("hf-turning-next", "hf-turning-prev");
    void el.offsetWidth;
    el.classList.add(direction === "prev" ? "hf-turning-prev" : "hf-turning-next");
    setTimeout(() => {
      el?.classList.remove("hf-turning-next", "hf-turning-prev");
    }, 360);
  }

  /* ------------------------------------------------------------------------ */
  /*  GM Edit Mode Action Handlers                                            */
  /* ------------------------------------------------------------------------ */

  static async #onSelectEditPage(event, target) {
    event.preventDefault();
    const pageId = target.dataset.pageId;
    if (!pageId) return;
    this._selectedEditPageId = pageId;
    await this.render();
  }

  static async #onCreateTextPage(event, target) {
    event.preventDefault();
    if (!this.document?.isOwner) return;
    const count = (this.document.pages?.size ?? 0) + 1;
    const name = game.i18n.format("HANDOUT_FORGE.Editor.NewPageName", { number: count });
    const created = await this.document.createEmbeddedDocuments("JournalEntryPage", [
      {
        name,
        type: "text",
        sort: count * 10000,
        title: { show: true, level: 1 },
        text: { content: `<p></p>`, format: 1 },
      },
    ]);
    if (created?.[0]) {
      this._selectedEditPageId = created[0].id;
      this._isEditMode = true;
      await this.render();
    }
  }

  static async #onCreateImagePage(event, target) {
    event.preventDefault();
    if (!this.document?.isOwner) return;
    const count = (this.document.pages?.size ?? 0) + 1;
    const name = game.i18n.format("HANDOUT_FORGE.Editor.NewPageName", { number: count });
    const created = await this.document.createEmbeddedDocuments("JournalEntryPage", [
      {
        name,
        type: "image",
        sort: count * 10000,
        title: { show: true, level: 1 },
        src: "icons/svg/book.svg",
      },
    ]);
    if (created?.[0]) {
      this._selectedEditPageId = created[0].id;
      this._isEditMode = true;
      await this.render();
    }
  }

  static async #onSaveEditPage(event, target) {
    event.preventDefault();
    const pageId = target.dataset.pageId || this._selectedEditPageId;
    const page = this.document?.pages?.get(pageId);
    if (!page) return;

    const container = this.element?.querySelector(".hf-editor-form");
    if (!container) return;

    const name = container.querySelector('input[name="editPageName"]')?.value?.trim() || page.name;
    const showTitle = Boolean(container.querySelector('input[name="editPageShowTitle"]')?.checked);

    const updateData = {
      name,
      "title.show": showTitle,
    };

    if (page.type === "image") {
      updateData.src = container.querySelector('input[name="editPageSrc"]')?.value?.trim() || "";
      updateData["image.caption"] =
        container.querySelector('input[name="editPageCaption"]')?.value?.trim() || "";
    } else {
      updateData["text.content"] =
        container.querySelector('textarea[name="editPageContent"]')?.value ?? "";
    }

    await page.update(updateData);
    ui.notifications?.info(
      game.i18n.format("HANDOUT_FORGE.Editor.SavedNotification", { name })
    );
    await this.render();
  }

  static async #onOpenNativePageEditor(event, target) {
    event.preventDefault();
    const pageId = target.dataset.pageId || this._selectedEditPageId;
    const page = this.document?.pages?.get(pageId);
    if (!page?.sheet) return;
    await page.sheet.render(true);
  }

  static async #onBrowseEditImage(event, target) {
    event.preventDefault();
    const input = this.element?.querySelector('input[name="editPageSrc"]');
    if (!input) return;

    const FilePickerImpl =
      foundry.applications?.apps?.FilePicker?.implementation ??
      foundry.applications?.apps?.FilePicker ??
      globalThis.FilePicker;
    if (!FilePickerImpl) return;

    const fp = new FilePickerImpl({
      type: "image",
      current: input.value || "",
      callback: (path) => {
        input.value = path;
      },
    });
    await fp.browse();
  }

  static async #onMovePageUp(event, target) {
    event.preventDefault();
    await this.#reorderPage(target.dataset.pageId, -1);
  }

  static async #onMovePageDown(event, target) {
    event.preventDefault();
    await this.#reorderPage(target.dataset.pageId, 1);
  }

  async #reorderPage(pageId, delta) {
    if (!pageId || !this.document) return;
    const sorted = [...this.document.pages].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    const idx = sorted.findIndex((p) => p.id === pageId);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    const temp = sorted[idx];
    sorted[idx] = sorted[swapIdx];
    sorted[swapIdx] = temp;

    const updates = sorted.map((p, i) => ({
      _id: p.id,
      sort: (i + 1) * 10000,
    }));
    await this.document.updateEmbeddedDocuments("JournalEntryPage", updates);
    await this.render();
  }

  static async #onDeletePage(event, target) {
    event.preventDefault();
    await this.#deletePageById(target.dataset.pageId);
  }
}
