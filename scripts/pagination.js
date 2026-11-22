/**
 * Handout Forge — Dynamic Auto-Pagination & Manual Pagination Engine
 *
 * Pure Vanilla JavaScript DOM measurement and HTML splitting engine.
 * Splits enriched Foundry JournalEntryPage HTML into fixed-height handout leaves
 * while respecting active theme typography, headings, lists, images, and viewport sizes.
 */

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const ATOMIC_TAGS = new Set([
  "IMG",
  "VIDEO",
  "AUDIO",
  "IFRAME",
  "SVG",
  "CANVAS",
  "OBJECT",
  "EMBED",
  "HR",
  "BR",
  "INPUT",
  "BUTTON",
  "SELECT",
  "TEXTAREA",
  "FIGURE",
  "TR",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
]);

const HEADING_TAGS = new Set(["H1", "H2", "H3", "H4", "H5", "H6"]);
const VISIBLE_MEDIA_SELECTOR = "img,video,audio,iframe,svg,canvas,object,embed,hr";
const WORD_BREAK_PATTERN = /[\s\u2000-\u200B\-–—\u00AD]/;

const parsePx = (val) => parseFloat(val) || 0;

/**
 * Yield to the browser main thread using MessageChannel (avoids 4ms setTimeout clamping).
 * @returns {Promise<void>}
 */
function yieldToBrowser() {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });
}

/**
 * Preload all images referenced in an HTML fragment so their natural dimensions are known
 * prior to DOM height measurement.
 *
 * @param {string} html
 * @param {AbortSignal} [signal]
 * @param {number} [timeoutMs=4000]
 * @returns {Promise<Map<string, {width: number, height: number}>>}
 */
export async function preloadHtmlImages(html, signal, timeoutMs = 4000) {
  const sizeMap = new Map();
  if (!html || !html.includes("<img")) return sizeMap;

  const doc = new DOMParser().parseFromString(html, "text/html");
  const uniqueSources = [
    ...new Set(
      [...doc.querySelectorAll("img[src]")]
        .map((img) => img.getAttribute("src"))
        .filter(Boolean)
    ),
  ];

  await Promise.all(
    uniqueSources.map(
      (src) =>
        new Promise((resolve) => {
          if (signal?.aborted) {
            resolve();
            return;
          }
          const img = new Image();
          const finish = () => {
            clearTimeout(timer);
            img.onload = null;
            img.onerror = null;
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
              sizeMap.set(src, { width: img.naturalWidth, height: img.naturalHeight });
            }
            resolve();
          };
          const timer = setTimeout(finish, timeoutMs);
          img.onload = finish;
          img.onerror = finish;
          try {
            img.src = new URL(src, document.baseURI).href;
          } catch {
            finish();
          }
        })
    )
  );

  return sizeMap;
}

/**
 * Scale down images and embedded media in `html` so no single media item exceeds
 * the maximum usable dimensions of a single page.
 *
 * @param {string} html
 * @param {{width: number, height: number}} maxBox
 * @param {Map<string, {width: number, height: number}>} [imageSizes]
 * @returns {string}
 */
export function constrainMediaElements(html, maxBox, imageSizes = new Map()) {
  if (!html) return "";
  const body = new DOMParser().parseFromString(html, "text/html").body;
  const maxWidth = Math.max(80, Math.floor(maxBox.width));
  const maxHeight = Math.max(80, Math.floor(maxBox.height * 0.82));

  for (const el of body.querySelectorAll("img,video,iframe,svg,canvas")) {
    if (el.parentElement?.closest("svg")) continue;

    const src = el.getAttribute("src");
    const natural = el.tagName === "IMG" && src ? imageSizes.get(src) : null;
    const attrW = parsePx(el.style.width) || parsePx(el.getAttribute("width")) || natural?.width || 0;
    const attrH = parsePx(el.style.height) || parsePx(el.getAttribute("height")) || natural?.height || 0;

    if (attrW > 0 && attrH > 0) {
      const scale = Math.min(1, maxWidth / attrW, maxHeight / attrH);
      const targetW = Math.max(1, Math.floor(attrW * scale));
      const targetH = Math.max(1, Math.floor(attrH * scale));
      el.setAttribute("width", String(targetW));
      el.setAttribute("height", String(targetH));
      el.style.setProperty("max-width", "100%");
      el.style.setProperty("max-height", `${targetH}px`);
      el.style.setProperty("height", "auto");
      el.style.setProperty("object-fit", "contain");
    } else {
      el.style.setProperty("max-width", "100%");
      el.style.setProperty("max-height", `${maxHeight}px`);
      el.style.setProperty("height", "auto");
      el.style.setProperty("object-fit", "contain");
    }
  }

  return body.innerHTML;
}

/**
 * Create a hidden measurement leaf inside the active sheet element so theme CSS variables,
 * font families, font sizes, and padding are measured accurately.
 *
 * @param {HTMLElement} hostElement
 * @param {{width: number, height: number}} pageBox
 * @returns {Promise<{width: number, height: number, container: HTMLElement, dispose: () => void}>}
 */
export async function createMeasurementBox(hostElement, pageBox) {
  try {
    await document.fonts?.ready;
  } catch {
    // Continue if font readiness promise rejects
  }

  const doc = hostElement.ownerDocument;
  const probeLeaf = doc.createElement("div");
  probeLeaf.className = "hf-page-leaf hf-measure-probe";
  Object.assign(probeLeaf.style, {
    position: "absolute",
    top: "0",
    left: "0",
    width: `${Math.max(200, pageBox.width)}px`,
    height: `${Math.max(200, pageBox.height)}px`,
    visibility: "hidden",
    pointerEvents: "none",
    overflow: "hidden",
    zIndex: "-1",
  });

  const probeInner = doc.createElement("div");
  probeInner.className = "hf-page-inner";
  probeInner.style.height = "100%";
  probeInner.style.boxSizing = "border-box";

  const probeContent = doc.createElement("div");
  probeContent.className = "hf-page-content journal-page-content";
  Object.assign(probeContent.style, {
    display: "flow-root",
    height: "auto",
    overflow: "visible",
    boxSizing: "border-box",
  });

  probeInner.appendChild(probeContent);
  probeLeaf.appendChild(probeInner);
  hostElement.appendChild(probeLeaf);

  const innerStyle = getComputedStyle(probeInner);
  const contentStyle = getComputedStyle(probeContent);

  const usableWidth = Math.max(
    120,
    probeInner.clientWidth -
      parsePx(innerStyle.paddingLeft) -
      parsePx(innerStyle.paddingRight) -
      parsePx(contentStyle.paddingLeft) -
      parsePx(contentStyle.paddingRight)
  );

  // Reserve space at bottom for page numbers, navigation buttons, and footer ornaments
  const footerReserve = 46;
  const usableHeight = Math.max(
    120,
    probeInner.clientHeight -
      parsePx(innerStyle.paddingTop) -
      parsePx(innerStyle.paddingBottom) -
      footerReserve
  );

  probeContent.style.width = `${usableWidth}px`;

  return {
    width: usableWidth,
    height: usableHeight,
    container: probeContent,
    dispose: () => probeLeaf.remove(),
  };
}

/**
 * Determine whether a DOM node has visible text or media content.
 * @param {Node} node
 * @returns {boolean}
 */
function nodeHasVisibleContent(node) {
  if (!node) return false;
  if (node.nodeType === TEXT_NODE) return node.data.trim().length > 0;
  if (node.nodeType !== ELEMENT_NODE) return false;
  const tag = node.tagName.toUpperCase();
  if (ATOMIC_TAGS.has(tag) && tag !== "BR") return true;
  return node.textContent.trim().length > 0 || node.querySelector(VISIBLE_MEDIA_SELECTOR) !== null;
}

/**
 * Check if a node must be kept intact rather than recursively split.
 * @param {Node} node
 * @returns {boolean}
 */
function isNodeAtomic(node) {
  if (node.nodeType !== ELEMENT_NODE) return false;
  const tag = node.tagName.toUpperCase();
  if (ATOMIC_TAGS.has(tag)) return true;
  if (node.classList.contains("hf-atomic") || node.classList.contains("inline-roll")) return true;
  return !node.firstChild;
}

/**
 * Compute character indices where a text string can be broken across pages.
 * @param {string} text
 * @returns {number[]}
 */
function findTextBreakIndices(text) {
  const indices = [];
  for (let i = 0; i < text.length - 1; i++) {
    if (WORD_BREAK_PATTERN.test(text[i]) && !/\s/.test(text[i + 1])) {
      indices.push(i + 1);
    }
  }
  return indices;
}

/**
 * Split an enriched HTML string into an array of page HTML strings that each fit
 * within `maxHeight` inside `container`.
 *
 * @param {string} html
 * @param {object} options
 * @param {HTMLElement} options.container
 * @param {number} options.maxHeight
 * @param {AbortSignal} [options.signal]
 * @param {number} [options.maxPages=1000]
 * @returns {Promise<string[]>}
 */
export async function splitEnrichedHtmlToPages(html, { container, maxHeight, signal, maxPages = 1000 }) {
  if (!html || !html.trim()) return [""];

  const doc = container.ownerDocument;
  const sourceBody = new DOMParser().parseFromString(html, "text/html").body;
  container.replaceChildren();

  const tolerance = 1.0;
  const fitsInPage = () => container.getBoundingClientRect().height <= maxHeight + tolerance;
  const isPageEmpty = () => !nodeHasVisibleContent(container);

  let sliceTimestamp = performance.now();
  const maybeYield = async () => {
    if (performance.now() - sliceTimestamp > 14) {
      await yieldToBrowser();
      sliceTimestamp = performance.now();
    }
  };

  /**
   * Binary-search the longest prefix of `textNode` that fits on the current page.
   */
  function splitTextNode(textNode, srcParent, dstParent, wasEmptyBefore) {
    const fullText = textNode.data;
    const breakPoints = findTextBreakIndices(fullText);
    const prefixNode = doc.createTextNode("");
    dstParent.appendChild(prefixNode);

    let low = -1;
    let high = breakPoints.length - 1;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      prefixNode.data = fullText.slice(0, breakPoints[mid]);
      if (fitsInPage()) low = mid;
      else high = mid - 1;
    }

    if (low === -1) {
      if (wasEmptyBefore && breakPoints.length > 0) {
        low = 0;
      } else if (wasEmptyBefore) {
        prefixNode.data = fullText;
        srcParent.removeChild(textNode);
        return true;
      } else {
        dstParent.removeChild(prefixNode);
        return false;
      }
    }

    const cutAt = breakPoints[low];
    prefixNode.data = fullText.slice(0, cutAt);
    const preserveSpaces = textNode.parentNode?.closest?.("pre, code") != null;
    const remainder = fullText.slice(cutAt);
    textNode.data = preserveSpaces ? remainder : remainder.replace(/^\s+/, "");
    if (!textNode.data) srcParent.removeChild(textNode);
    return false;
  }

  /**
   * Recursively fill `dst` from `src` until `container` reaches `maxHeight`.
   * @returns {Promise<boolean>} true if `src` was completely emptied
   */
  async function fillNodes(src, dst) {
    while (src.firstChild) {
      if (signal?.aborted) throw new DOMException("Pagination aborted", "AbortError");
      await maybeYield();

      const node = src.firstChild;
      const wasEmpty = isPageEmpty();

      dst.appendChild(node);
      if (fitsInPage()) continue;

      // Node caused overflow; move it back to src and attempt partial split
      dst.removeChild(node);
      src.insertBefore(node, src.firstChild);

      if (node.nodeType === TEXT_NODE) {
        if (splitTextNode(node, src, dst, wasEmpty)) continue;
        return false;
      }

      if (node.nodeType !== ELEMENT_NODE) {
        src.removeChild(node);
        continue;
      }

      if (isNodeAtomic(node)) {
        if (!wasEmpty) return false;
        // Single atomic element exceeds page height on an empty page: place it alone to guarantee progress
        dst.appendChild(node);
        continue;
      }

      const shallowClone = node.cloneNode(false);
      shallowClone.removeAttribute("id");
      dst.appendChild(shallowClone);

      const childExhausted = await fillNodes(node, shallowClone);
      if (!nodeHasVisibleContent(shallowClone)) {
        dst.removeChild(shallowClone);
        if (!wasEmpty) return false;
        dst.appendChild(node);
        continue;
      }

      if (childExhausted || !nodeHasVisibleContent(node)) {
        src.removeChild(node);
        continue;
      }

      // Mark remainder node as a continuation block
      node.classList.add("hf-continued");
      if (node.tagName === "OL") {
        const startAttr = Number(shallowClone.getAttribute("start") ?? node.getAttribute("start") ?? 1);
        const placedItems = shallowClone.querySelectorAll(":scope > li").length;
        node.setAttribute("start", String(startAttr + placedItems));
      }
      return false;
    }
    return true;
  }

  /**
   * Prevent a heading from sitting orphaned at the very bottom of a page.
   */
  function pullTrailingHeadingBack() {
    const lastEl = container.lastElementChild;
    if (!lastEl || !HEADING_TAGS.has(lastEl.tagName)) return;
    if (container.childElementCount < 2 || !nodeHasVisibleContent(lastEl.previousElementSibling)) return;
    container.removeChild(lastEl);
    sourceBody.insertBefore(lastEl, sourceBody.firstChild);
  }

  const resultingPages = [];
  try {
    while (sourceBody.firstChild && resultingPages.length < maxPages) {
      const exhausted = await fillNodes(sourceBody, container);
      if (!exhausted) pullTrailingHeadingBack();

      if (nodeHasVisibleContent(container)) {
        resultingPages.push(container.innerHTML);
      }
      container.replaceChildren();
    }
  } finally {
    container.replaceChildren();
  }

  return resultingPages.length > 0 ? resultingPages : [""];
}

/**
 * Build the complete list of display pages (leaves) and TOC entries for a journal handout.
 *
 * @param {object} params
 * @param {Array<{id: string, name: string, type: string, showTitle: boolean, enrichedHtml: string}>} params.rawPages
 * @param {object} params.config                Handout configuration flags
 * @param {object} params.layout                Layout definition from themes.js
 * @param {HTMLElement} [params.measureHost]    DOM container for auto-pagination measurement
 * @param {{width: number, height: number}} [params.leafSize]
 * @param {AbortSignal} [params.signal]
 * @returns {Promise<{leaves: Array<object>, tocEntries: Array<object>}>}
 */
export async function buildPaginatedLeaves({
  rawPages,
  config,
  layout,
  measureHost,
  leafSize,
  signal,
}) {
  const leaves = [];
  const tocEntries = [];

  const useAutoPagination =
    config.paginationMode === "auto" &&
    layout.supports.autoPagination &&
    measureHost &&
    leafSize?.width > 100 &&
    leafSize?.height > 100;

  // Optional Table of Contents leaf at the beginning of multi-page books
  const includeTocLeaf = Boolean(layout.supports.toc && config.showToc && rawPages.length > 0);
  if (includeTocLeaf) {
    leaves.push({
      index: 0,
      isToc: true,
      pageId: "toc",
      title: game.i18n.localize("HANDOUT_FORGE.Header.TableOfContents"),
      html: "",
      folioNumber: null,
    });
  }

  let measurement = null;
  try {
    if (useAutoPagination) {
      measurement = await createMeasurementBox(measureHost, leafSize);
    }

    let currentFolio = 1;

    for (const rawPage of rawPages) {
      if (signal?.aborted) throw new DOMException("Pagination aborted", "AbortError");

      const shouldShowChapterTitle = Boolean(
        config.showTitle !== false && rawPage.showTitle && rawPage.name
      );
      const titleHtml = shouldShowChapterTitle
        ? `<header class="hf-chapter-header"><h2 class="hf-chapter-title">${foundry.utils.escapeHTML(rawPage.name)}</h2></header>`
        : "";
      const fullChapterHtml = `${titleHtml}${rawPage.enrichedHtml || ""}`;

      const firstFolioForChapter = currentFolio;
      const firstLeafIndexForChapter = leaves.length;

      if (useAutoPagination && measurement && rawPage.type === "text") {
        const imgSizes = await preloadHtmlImages(fullChapterHtml, signal);
        const fittedHtml = constrainMediaElements(
          fullChapterHtml,
          { width: measurement.width, height: measurement.height },
          imgSizes
        );
        const splitChunks = await splitEnrichedHtmlToPages(fittedHtml, {
          container: measurement.container,
          maxHeight: measurement.height,
          signal,
        });

        splitChunks.forEach((chunkHtml, chunkIdx) => {
          leaves.push({
            index: leaves.length,
            isToc: false,
            pageId: rawPage.id,
            pageName: rawPage.name,
            chunkIndex: chunkIdx,
            isFirstChunk: chunkIdx === 0,
            html: chunkHtml,
            folioNumber: config.showPageNumbers ? currentFolio : null,
          });
          currentFolio++;
        });
      } else {
        // Manual Pagination: 1 Foundry JournalEntryPage = 1 Handout Page
        leaves.push({
          index: leaves.length,
          isToc: false,
          pageId: rawPage.id,
          pageName: rawPage.name,
          chunkIndex: 0,
          isFirstChunk: true,
          html: fullChapterHtml,
          folioNumber: config.showPageNumbers ? currentFolio : null,
        });
        currentFolio++;
      }

      tocEntries.push({
        pageId: rawPage.id,
        title: rawPage.name,
        targetLeafIndex: firstLeafIndexForChapter,
        pageNumber: config.showPageNumbers ? firstFolioForChapter : null,
      });
    }
  } finally {
    measurement?.dispose();
  }

  return { leaves, tocEntries };
}
