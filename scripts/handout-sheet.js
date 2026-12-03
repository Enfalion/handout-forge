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

    // Clamp current page index to valid bounds
    const step = layout.pagesPerSpread === 2 ? 2 : 1;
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

    // Broadcast via module socket so all player clients open directly in HandoutForgeSheet
    // at the current leaf index in frameless handout mode
    game.socket?.emit(`module.${MODULE_ID}`, {
      action: "showHandout",
      journalId: this.document.id,
      journalUuid: this.document.uuid,
      leafIndex: this._currentPageIndex,
    });

    ui.notifications?.info(
      game.i18n.format("HANDOUT_FORGE.Settings.ShownToPlayersNotification", {
        name: this.document.name,
      })
    );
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
    const pageId = target.dataset.pageId;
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
}
