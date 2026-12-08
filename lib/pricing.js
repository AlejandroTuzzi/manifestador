// Precios estimados por generación (USD). Son valores de referencia:
// se pueden editar a mano en la sección Consumo o actualizar con OpenAI,
// que rastrea la web buscando cambios de precio.

export const DEFAULT_PRICING = {
  updatedAt: null,
  note: 'Valores iniciales estimados — actualizalos con el botón de OpenAI o a mano.',
  image: {
    // Siray published reference rates, Sep 2026. Zero means unverified, NOT free.
    'siray-qwen-image-3-pro-spicy': { '1k': 0.046, '2k': 0.046 },
    'siray-seedream-5-pro-spicy': { '1K': 0.045, '2K': 0.09 },
    'siray-seedream-5-5-spicy': { '1K': 0.02, '2K': 0.028 },
    'siray-z-image-pro-spicy': { auto: 0 },
    'siray-wan-image-2-7-pro-spicy': { '1k': 0, '2k': 0 },
    // Provisional per-image estimates; actual 2.5 and 2.6 usage is recorded when returned.
    'gpt-image-2.6-sunburst': { '1K': 0.055, '2K': 0.42, '4K': 0.85 },
    'gpt-image-2.6-flare': { '1K': 0.055, '2K': 0.42, '4K': 0.85 },
    'gpt-image-2.5-sunburst': { '1K': 0.055, '2K': 0.42, '4K': 0.85 },
    'gpt-image-2.5-flare': { '1K': 0.055, '2K': 0.42, '4K': 0.85 },
    'qwen-image-3.0-pro': { '1K': 0.04, '2K': 0.075, inputPerImage: 0.003 },
    // MiniMax bills tokens; these are its published per-image examples. Actual usage is recorded when returned.
    'minimax-h3-image': { '1K': 0.022, '2K': 0.023, '4K': 0.069, inputPerImage: 0.005 },
    'minimax-h3-image-highspeed': { '1K': 0.035, '2K': 0.036, '4K': 0.13, inputPerImage: 0.01 },
    // modelId → precio por imagen según resolución
    'nano-banana-pro':    { '1K': 0.134, '2K': 0.134, '4K': 0.24 },
    'nano-banana-2-1':    { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 },
    'nano-banana-2':      { '1K': 0.067, '2K': 0.101, '4K': 0.151 },
    'nano-banana-2-lite': { '1K': 0.02 },
    // BytePlus does not publish Seedream 5.5 or 5.0 Flash rates: editable estimates.
    'seedream-5-5':       { '1K': 0.045, '1.5K': 0.0675, '2K': 0.09 },
    'seedream-5-pro':     { '1K': 0.045, '2K': 0.09 },
    'seedream-5-lite':    { '1K': 0.035, '1.5K': 0.035, '2K': 0.035 },
    // 1K va con calidad media; 2K/4K con alta (el precio escala con los píxeles) — estimados
    'gpt-image-2':        { '1K': 0.055, '2K': 0.42, '4K': 0.85 }
  },
  video: {
    'siray-seedance-2-5-spicy': { '480p': 0.1397, '720p': 0.3019, '1080p': 0.7392 },
    'siray-seedance-2-5-flash-spicy': { '480p': 0.068, '720p': 0.151 },
    // Siray standard rates, Nov 2026 (not the temporary Black Friday discount).
    'siray-wan-3-spicy': { '480p': 0.067, '720p': 0.1345, '1080p': 0.2685 },
    'siray-wan-3-prime-spicy': { '480p': 0.075, '720p': 0.15, '1080p': 0.3 },
    'siray-minimax-h3-spicy': { '768p': 0.08, '2k': 0.13 },
    // NezhaGate Special, USD per clip of 4–30 s (Oct 2026). Reference audio raises the clip price.
    'nezhagate-seedance-2-5-special': { clip: 2, clipWithAudio: 3 },
    // Alibaba Model Studio Singapore, USD/s. Editable estimates.
    // fal list prices (Alibaba has not published Model Studio rates yet); Prime keeps Wan 3.0 Prime's ratio.
    'happywan': { '480P': 0.05, '720P': 0.10, '1080P': 0.20 },
    'happywan-prime': { '480P': 0.068, '720P': 0.14, '1080P': 0.28 },
    'wan-3': { '480P': 0.05, '720P': 0.10, '1080P': 0.20 },
    'wan-3-prime': { '480P': 0.068, '720P': 0.14, '1080P': 0.28 },
    // modelId → USD por segundo de video según resolución.
    // Equivalentes oficiales aproximados de BytePlus ModelArk para salida 16:9.
    // 1080p and 4K are not published; estimated by pixel count from 720p.
    'seedance-2-5':   { '480p': 0.103, '720p': 0.231, '1080p': 0.52, '4k': 2.08 },
    // Seedance 2.5 Flash: third-party estimates of BytePlus rates.
    'seedance-2-5-flash': { '480p': 0.07, '720p': 0.15 },
    // Estimados de BytePlus ModelArk: verificá el precio real en la consola.
    'seedance-2':      { '480p': 0.031, '720p': 0.07, '1080p': 0.157 },
    'seedance-2-mini': { '480p': 0.01, '720p': 0.023 },
    // Tarifas oficiales MiniMax H3, facturadas por segundo de salida.
    'heygen-video-1': { '480p': 0.03, '768p': 0.03, '1080p': 0.09, '2k': 0.09 },
    'minimax-h3':      { '768P': 0.08, '2K': 0.13 },
    // Sand AI MAGI-2 through WaveSpeed: flat USD/s at 1080p; audio and references add nothing (Nov 2026).
    'wavespeed-magi-2': { '1080p': 0.08 },
    // USD 12 por millón de tokens de video: 1931, 5792, 8688 y 17376 tokens por segundo.
    'gemini-omni-1-2-flash': { '360p': 0.02317, '720p': 0.0695, '1080p': 0.10426, '4K': 0.20851 }
  },
  audio: {
    // USD por cada 1000 caracteres (tarifas de la API, nov. 2026)
    'eleven-v4': { per1kChars: 0.08 },
    'eleven-v4-turbo': { per1kChars: 0.04 },
    'eleven-v3': { per1kChars: 0.08 },
    'eleven-multilingual-v2': { per1kChars: 0.08 }
  },
  music: {
    // USD por pista generada con Suno (estimado; ajustá según tu proveedor)
    perTrack: 0.05
  },
  translate: {
    // USD por cada 1000 caracteres traducidos (Gemini Flash Lite, casi gratis)
    per1kChars: 0.02
  },
  script: {
    // USD por cada 1000 tokens del guionista IA (OpenAI, estimado mezclando input/output)
    per1kTokens: 0.001
  }
};

export function mergePricing(saved) {
  const base = structuredClone(DEFAULT_PRICING);
  if (!saved) return base;
  const out = { ...base, ...saved };
  out.image = { ...base.image };
  for (const [k, v] of Object.entries(saved.image || {})) {
    if (base.image[k]) out.image[k] = { ...base.image[k], ...v };
  }
  out.video = { ...base.video };
  for (const [k, v] of Object.entries(saved.video || {})) {
    if (base.video[k]) out.video[k] = { ...base.video[k], ...v };
  }
  out.audio = {};
  for (const [modelId, defaults] of Object.entries(base.audio)) {
    out.audio[modelId] = { ...defaults, ...(saved.audio?.[modelId] || {}) };
  }
  out.music = { ...base.music, ...(saved.music || {}) };
  out.translate = { ...base.translate, ...(saved.translate || {}) };
  out.script = { ...base.script, ...(saved.script || {}) };
  return out;
}

// Input and thinking tokens are billed on top of the video seconds.
export function omniTokenCost(model, usage) {
  const input = Number(usage?.total_input_tokens) || 0;
  const thought = Number(usage?.total_thought_tokens) || 0;
  return (input * (model.inputPricePerMillionTokens || 0) + thought * (model.thoughtPricePerMillionTokens || 0)) / 1_000_000;
}

export function videoPrice(pricing, modelId, resolution) {
  const table = pricing.video?.[modelId] || {};
  return table[resolution] ?? Object.values(table)[0] ?? 0;
}

export function imagePrice(pricing, modelId, resolution) {
  const table = pricing.image[modelId] || {};
  return table[resolution] ?? table.auto ?? table['1K'] ?? Object.values(table)[0] ?? 0;
}

export function audioPrice(pricing, chars, modelId = 'eleven-v3') {
  const per1k = pricing.audio?.[modelId]?.per1kChars
    ?? pricing.audio?.['eleven-v3']?.per1kChars
    ?? 0;
  return (chars / 1000) * per1k;
}

export function musicPrice(pricing) {
  return pricing.music?.perTrack ?? 0;
}

export function translatePrice(pricing, chars) {
  return (chars / 1000) * (pricing.translate?.per1kChars ?? 0);
}

export function scriptPrice(pricing, tokens) {
  return (tokens / 1000) * (pricing.script?.per1kTokens ?? 0);
}
