/**
 * Handout Forge — Material Audio Manager
 *
 * Provides material-appropriate audio feedback on handout open, close, and page turn.
 * - Uses `foundry.audio.AudioHelper.play` whenever custom audio files exist in `assets/sounds/`.
 * - Falls back seamlessly to subtle Web Audio API procedural synthesis when no custom
 *   files exist in `assets/sounds/`, guaranteeing zero 404 network errors or console warnings.
 */

import { MODULE_ID, resolveSoundMaterial } from "./themes.js";

const SOUND_DIR = `modules/${MODULE_ID}/assets/sounds`;

/** @type {Set<string>} Set of discovered custom sound file paths in assets/sounds/ */
const DISCOVERED_SOUNDS = new Set();

/** @type {boolean} */
let discoveryAttempted = false;

/** @type {AudioContext|null} */
let sharedAudioCtx = null;

/**
 * Silently discover any custom `.ogg`, `.mp3`, `.wav`, or `.webm` files placed in `assets/sounds/`.
 * Wrapped in a silent try/catch so missing directories or restricted player permissions
 * never produce console errors.
 */
export async function discoverCustomSounds() {
  if (discoveryAttempted) return;
  discoveryAttempted = true;

  try {
    const FilePickerImpl =
      foundry.applications?.apps?.FilePicker?.implementation ??
      foundry.applications?.apps?.FilePicker ??
      globalThis.FilePicker;
    if (!FilePickerImpl?.browse) return;

    const result = await FilePickerImpl.browse("data", SOUND_DIR);
    if (Array.isArray(result?.files)) {
      for (const filePath of result.files) {
        const cleanPath = decodeURIComponent(filePath).replace(/^\/+/, "");
        DISCOVERED_SOUNDS.add(cleanPath);
        const fileName = cleanPath.split("/").pop();
        if (fileName) DISCOVERED_SOUNDS.add(fileName);
      }
    }
  } catch {
    // Player clients without FILES_BROWSE or fresh installs without custom files:
    // fail silently and use Web Audio API synthesis fallback.
  }
}

/**
 * Register a custom sound file path manually via API if desired.
 * @param {string} fileNameOrPath
 */
export function registerCustomSoundFile(fileNameOrPath) {
  if (fileNameOrPath) DISCOVERED_SOUNDS.add(fileNameOrPath);
}

/**
 * Find a matching custom sound path for a given material and action if present in `assets/sounds/`.
 * @param {"paper"|"stone"|"wood"} material
 * @param {"open"|"turn"|"close"} action
 * @returns {string|null}
 */
function findCustomSoundPath(material, action) {
  if (DISCOVERED_SOUNDS.size === 0) return null;
  const extensions = ["ogg", "webm", "mp3", "wav"];
  const candidates = [];

  for (const ext of extensions) {
    candidates.push(`${material}-${action}.${ext}`);
  }
  for (const ext of extensions) {
    candidates.push(`${material}.${ext}`);
  }

  for (const fileName of candidates) {
    if (DISCOVERED_SOUNDS.has(fileName) || DISCOVERED_SOUNDS.has(`${SOUND_DIR}/${fileName}`)) {
      return `${SOUND_DIR}/${fileName}`;
    }
  }
  return null;
}

/**
 * Play material-appropriate sound for a handout event.
 *
 * @param {object} options
 * @param {string} options.layout       Layout ID (e.g., "book-double", "stone-tablet")
 * @param {string} [options.soundPreset="auto"] Sound preset ID ("auto", "paper", "stone", "wood", "off")
 * @param {"open"|"turn"|"close"} options.action Audio event trigger
 */
export async function playHandoutSound({ layout, soundPreset = "auto", action = "open" } = {}) {
  try {
    const enabled = game.settings?.get(MODULE_ID, "enableSounds") ?? true;
    if (!enabled) return;

    const rawVolume = Number(game.settings?.get(MODULE_ID, "soundVolume") ?? 0.6);
    const volume = Math.max(0, Math.min(1, Number.isFinite(rawVolume) ? rawVolume : 0.6));
    if (volume <= 0.001) return;

    const material = resolveSoundMaterial(layout, soundPreset);
    if (!material || material === "off") return;

    const customSrc = findCustomSoundPath(material, action);
    if (customSrc && foundry.audio?.AudioHelper?.play) {
      const sound = await foundry.audio.AudioHelper.play(
        {
          src: customSrc,
          volume,
          autoplay: true,
          loop: false,
        },
        false
      );
      if (sound && !sound.failed) return;
    }

    // Fallback: subtle procedural Web Audio API material synthesis
    synthesizeMaterialSound(material, action, volume);
  } catch {
    // Never allow audio playback issues to throw console errors
  }
}

/**
 * Obtain or resume the shared Web Audio API context.
 * @returns {AudioContext|null}
 */
function getAudioContext() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Synthesize a subtle, realistic material sound effect using Web Audio API.
 * @param {"paper"|"stone"|"wood"|"digital"} material
 * @param {"open"|"turn"|"close"} action
 * @param {number} volume  0.0 to 1.0
 */
function synthesizeMaterialSound(material, action, volume) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(volume * 0.28, now);
  masterGain.connect(ctx.destination);

  if (material === "paper") {
    // Crisp filtered noise burst resembling parchment/book page turn
    const duration = action === "turn" ? 0.14 : 0.22;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    const startFreq = action === "close" ? 900 : 1400;
    const endFreq = action === "close" ? 450 : 2400;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    filter.Q.setValueAtTime(1.8, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.01, now);
    env.gain.linearRampToValueAtTime(0.75, now + duration * 0.25);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    whiteNoise.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    whiteNoise.start(now);
    whiteNoise.stop(now + duration);
  } else if (material === "stone") {
    // Low rumbling stone scrape + resonant thud
    const duration = action === "turn" ? 0.24 : 0.34;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = output[i];
      output[i] *= 2.5;
    }

    const brownNoise = ctx.createBufferSource();
    brownNoise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(action === "close" ? 220 : 340, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.01, now);
    env.gain.linearRampToValueAtTime(0.95, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    brownNoise.connect(filter);
    filter.connect(env);
    env.connect(masterGain);

    brownNoise.start(now);
    brownNoise.stop(now + duration);
  } else if (material === "wood") {
    // Warm wooden board tap / creak
    const duration = 0.16;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    const startPitch = action === "close" ? 130 : 185;
    osc.frequency.setValueAtTime(startPitch, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.9, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(env);
    env.connect(masterGain);

    osc.start(now);
    osc.stop(now + duration);
  } else if (material === "digital") {
    // Subtle sci-fi UI chime / datapad micro-click
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = action === "turn" ? "sine" : "triangle";

    if (action === "open") {
      const duration = 0.14;
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + duration);
      env.gain.setValueAtTime(0.005, now);
      env.gain.linearRampToValueAtTime(0.55, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(env);
      env.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration);
    } else if (action === "close") {
      const duration = 0.12;
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + duration);
      env.gain.setValueAtTime(0.5, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(env);
      env.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration);
    } else {
      // Crisp micro-click for page/file switch
      const duration = 0.055;
      osc.frequency.setValueAtTime(1020, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + duration);
      env.gain.setValueAtTime(0.45, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(env);
      env.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration);
    }
  }
}
