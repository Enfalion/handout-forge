/**
 * Handout Forge — Per-Journal Configuration Dialog (ApplicationV2)
 *
 * Built strictly on `foundry.applications.api.ApplicationV2` and
 * `foundry.applications.api.HandlebarsApplicationMixin`.
 * Provides live preview, native Foundry FilePicker custom texture pickers,
 * and persists all handout flags to `flags.handout-forge.*`.
 */

import {
  MODULE_ID,
  FONT_SIZES,
  PAGINATION_MODES,
  PAGE_NUMBER_POSITIONS,
  getLayout,
  getLayouts,
  getTheme,
  getThemes,
  getFonts,
  getSoundPresets,
} from "./themes.js";
import { getHandoutFlags, setHandoutFlags, resetHandoutFlags } from "./flags.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export class HandoutForgeConfigDialog extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} options
   * @param {JournalEntry} options.journal
   * @param {import("./handout-sheet.js").HandoutForgeSheet} [options.sheet]
   */
  constructor(options = {}) {
    super(options);
    this.journal = options.journal;
    this.sheet = options.sheet ?? null;
    this._livePreview = true;
    this._saved = false;
  }

  static DEFAULT_OPTIONS = {
    id: "handout-forge-config-{id}",
    classes: ["handout-forge-config-dialog"],
    tag: "div",
    window: {
      icon: "fa-solid fa-sliders",
      resizable: true,
      minimizable: false,
    },
    position: {
      width: 540,
      height: "auto",
    },
    actions: {
      browseTexture: HandoutForgeConfigDialog.#onBrowseTexture,
      clearTexture: HandoutForgeConfigDialog.#onClearTexture,
      saveConfig: HandoutForgeConfigDialog.#onSaveConfig,
      resetDefaults: HandoutForgeConfigDialog.#onResetDefaults,
    },
  };

  static PARTS = {
    form: {
      template: `modules/${MODULE_ID}/templates/config-dialog.hbs`,
    },
  };

  get title() {
    return game.i18n.format("HANDOUT_FORGE.Config.DialogTitle", {
      name: this.journal?.name ?? "",
    });
  }

  /** @override */
  async _prepareContext(options) {
    const baseContext = (await super._prepareContext?.(options)) ?? {};
    const config = this._draftConfig ?? getHandoutFlags(this.journal);
    const activeTheme = getTheme(config.theme);
    const loc = (key) => (game.i18n.has?.(key) ? game.i18n.localize(key) : key);

    const layouts = getLayouts().map((l) => ({
      ...l,
      localizedLabel: loc(l.label),
      selected: l.id === config.layout,
    }));

    const themes = getThemes().map((t) => ({
      ...t,
      localizedLabel: loc(t.label),
      selected: t.id === config.theme,
    }));

    const fonts = getFonts().map((f) => ({
      ...f,
      localizedLabel: f.isFoundryFont ? f.label : loc(f.label),
      selected: f.id === config.fontFamily,
    }));

    const fontSizes = Object.values(FONT_SIZES).map((fs) => ({
      ...fs,
      localizedLabel: loc(fs.label),
      selected: fs.id === config.fontSize,
    }));

    const paginationModes = Object.values(PAGINATION_MODES).map((pm) => ({
      ...pm,
      localizedLabel: loc(pm.label),
      selected: pm.id === config.paginationMode,
    }));

    const pageNumberPositions = Object.values(PAGE_NUMBER_POSITIONS).map((pos) => ({
      ...pos,
      localizedLabel: loc(pos.label),
      selected: pos.id === config.pageNumberPosition,
    }));

    const soundPresets = getSoundPresets().map((sp) => ({
      ...sp,
      localizedLabel: loc(sp.label),
      selected: sp.id === config.soundPreset,
    }));

    const useThemeColor = !config.textColor || config.textColor.trim() === "";
    const pickerColor = useThemeColor ? activeTheme.defaultTextColor : config.textColor;

    return {
      ...baseContext,
      config,
      layouts,
      themes,
      fonts,
      fontSizes,
      paginationModes,
      pageNumberPositions,
      soundPresets,
      useThemeColor,
      pickerColor,
      livePreview: this._livePreview,
    };
  }

  /** @override */
  _onRender(context, options) {
    super._onRender?.(context, options);
    const form = this.element?.querySelector("form.hf-config-form");
    if (!form) return;

    const layoutSelect = form.querySelector('select[name="layout"]');
    const themeSelect = form.querySelector('select[name="theme"]');
    const paginationSelect = form.querySelector('select[name="paginationMode"]');
    const showTitleCheckbox = form.querySelector('input[name="showTitle"]');
    const useThemeColorCheckbox = form.querySelector('input[name="useThemeColor"]');
    const colorPicker = form.querySelector('input[name="textColorPicker"]');
    const livePreviewCheckbox = form.querySelector('input[name="livePreview"]');

    // When the layout changes, automatically suggest the layout's default theme,
    // pagination mode, and sensible showTitle default
    layoutSelect?.addEventListener("change", () => {
      const newLayout = getLayout(layoutSelect.value);
      if (themeSelect && newLayout.defaultTheme) {
        themeSelect.value = newLayout.defaultTheme;
      }
      if (paginationSelect && newLayout.defaultPagination) {
        paginationSelect.value = newLayout.defaultPagination;
      }
      if (showTitleCheckbox) {
        showTitleCheckbox.checked = Boolean(newLayout.defaultShowTitle);
      }
      if (useThemeColorCheckbox?.checked && colorPicker) {
        const recommendedTheme = getTheme(themeSelect?.value);
        colorPicker.value = recommendedTheme.defaultTextColor;
      }
    });

    // When the theme changes and "Use Theme Default Color" is checked, sync the color picker swatch
    themeSelect?.addEventListener("change", () => {
      if (useThemeColorCheckbox?.checked && colorPicker) {
        const selectedTheme = getTheme(themeSelect.value);
        colorPicker.value = selectedTheme.defaultTextColor;
      }
    });

    // Toggle color picker disabled state when "Use Theme Default Color" is toggled
    useThemeColorCheckbox?.addEventListener("change", () => {
      if (!colorPicker) return;
      colorPicker.disabled = useThemeColorCheckbox.checked;
      if (useThemeColorCheckbox.checked) {
        const selectedTheme = getTheme(themeSelect?.value);
        colorPicker.value = selectedTheme.defaultTextColor;
      }
    });

    livePreviewCheckbox?.addEventListener("change", () => {
      this._livePreview = Boolean(livePreviewCheckbox.checked);
      if (this._livePreview) {
        this.#triggerLivePreview(form);
      } else {
        this.sheet?.clearLivePreview?.();
      }
    });

    // Live preview on any input or change in the form
    form.addEventListener("input", () => {
      if (this._livePreview) this.#triggerLivePreview(form);
    });
    form.addEventListener("change", () => {
      if (this._livePreview) this.#triggerLivePreview(form);
    });
  }

  /** @override */
  _onClose(options) {
    super._onClose?.(options);
    if (!this._saved) {
      this.sheet?.clearLivePreview?.();
    }
  }

  /**
   * Read the current form state into a normalized handout flag object.
   * @param {HTMLFormElement} form
   * @returns {object}
   */
  #readFormValues(form) {
    const FormDataExt = foundry.applications?.ux?.FormDataExtended ?? globalThis.FormDataExtended;
    const raw = FormDataExt ? new FormDataExt(form).object : Object.fromEntries(new FormData(form).entries());

    const useThemeColor = Boolean(form.querySelector('input[name="useThemeColor"]')?.checked);
    const pickerVal = form.querySelector('input[name="textColorPicker"]')?.value ?? "";
    const customTextureEl = form.querySelector('[name="customTexture"]');
    const customCoverEl = form.querySelector('[name="customCoverTexture"]');

    return {
      layout: raw.layout || "book-double",
      theme: raw.theme || "classic-parchment",
      fontFamily: raw.fontFamily || "theme-default",
      fontSize: raw.fontSize || "medium",
      textColor: useThemeColor ? "" : pickerVal,
      paginationMode: raw.paginationMode || "auto",
      pageNumberPosition: raw.pageNumberPosition === "center" ? "center" : "edge",
      soundPreset: raw.soundPreset || "auto",
      showTitle: Boolean(form.querySelector('input[name="showTitle"]')?.checked),
      showToc: Boolean(form.querySelector('input[name="showToc"]')?.checked),
      showPageNumbers: Boolean(form.querySelector('input[name="showPageNumbers"]')?.checked),
      showWaxSeal: Boolean(form.querySelector('input[name="showWaxSeal"]')?.checked),
      unrollAnimation: Boolean(form.querySelector('input[name="unrollAnimation"]')?.checked),
      newspaperColumns: Boolean(form.querySelector('input[name="newspaperColumns"]')?.checked),
      customTexture: String(customTextureEl?.value ?? raw.customTexture ?? "").trim(),
      customCoverTexture: String(customCoverEl?.value ?? raw.customCoverTexture ?? "").trim(),
      headerText: String(raw.headerText ?? "").trim(),
      footerText: String(raw.footerText ?? "").trim(),
    };
  }

  /**
   * Push draft values to the parent HandoutForgeSheet for live preview.
   * @param {HTMLFormElement} form
   */
  #triggerLivePreview(form) {
    if (!this.sheet) return;
    const values = this.#readFormValues(form);
    this._draftConfig = values;
    this.sheet.applyLivePreview(values);
  }

  /**
   * Action handler: Open Foundry's native FilePicker for a custom image texture field.
   */
  static async #onBrowseTexture(event, target) {
    event.preventDefault();
    const fieldName = target.dataset.target;
    const form = this.element?.querySelector("form.hf-config-form");
    const input = form?.querySelector(`input[name="${fieldName}"]`);
    if (!input) return;

    const FilePickerImpl =
      foundry.applications?.apps?.FilePicker?.implementation ??
      foundry.applications?.apps?.FilePicker ??
      globalThis.FilePicker;
    if (!FilePickerImpl) return;

    const picker = new FilePickerImpl({
      type: "image",
      current: input.value || "",
      callback: (path) => {
        input.value = path ?? "";
        input.dispatchEvent(new Event("change", { bubbles: true }));
        if (this._livePreview && form) {
          this.#triggerLivePreview(form);
        }
      },
    });
    await picker.browse();
  }

  /**
   * Action handler: Clear a custom texture field back to the theme default.
   */
  static #onClearTexture(event, target) {
    event.preventDefault();
    const fieldName = target.dataset.target;
    const form = this.element?.querySelector("form.hf-config-form");
    const input = form?.querySelector(`input[name="${fieldName}"]`);
    if (!input) return;

    input.value = "";
    input.dispatchEvent(new Event("change", { bubbles: true }));
    if (this._livePreview && form) {
      this.#triggerLivePreview(form);
    }
  }

  /**
   * Action handler: Save configuration to JournalEntry flags.
   */
  static async #onSaveConfig(event, target) {
    event.preventDefault();
    const form = this.element?.querySelector("form.hf-config-form");
    if (!form || !this.journal) return;

    const values = this.#readFormValues(form);
    this._saved = true;
    this.sheet?.clearLivePreview?.({ silent: true });
    await setHandoutFlags(this.journal, values);
    if (this.sheet?.rendered) {
      await this.sheet.render({ force: true });
    }
    await this.close();
  }

  /**
   * Action handler: Reset configuration to defaults.
   */
  static async #onResetDefaults(event, target) {
    event.preventDefault();
    if (!this.journal) return;
    this._draftConfig = null;
    this._saved = true;
    this.sheet?.clearLivePreview?.({ silent: true });
    await resetHandoutFlags(this.journal);
    if (this.sheet?.rendered) {
      await this.sheet.render({ force: true });
    }
    this._saved = false;
    await this.render({ force: true });
  }
}
