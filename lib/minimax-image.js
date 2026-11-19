// MiniMax H3-Image: text-to-image and reference editing, both synchronous.
// https://platform.minimax.io/docs/guides/image-generation
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// MiniMax keeps the request open for up to 600 s.
const TIMEOUT = 660_000;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif' };
const OUTPUT_MIME = { png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg', webp: 'image/webp' };
const MAX_REFERENCE = 64 * 1024 * 1024;
// The whole request body is capped at 64 MiB; base64 adds a third.
const MAX_BODY = 62 * 1024 * 1024;
export const MINIMAX_IMAGE_FORMATS = ['jpeg', 'png', 'webp'];
// USD per million tokens (platform.minimax.io pricing, Nov 2026).
export const MINIMAX_IMAGE_RATES = {
  'MiniMax-H3-Image': { text: 2.3, image: 1.5, output: 3.8 },
  'MiniMax-H3-Image-Highspeed': { text: 2.3, image: 3, output: 7.6 }
};

function fail(code, detail = '') {
  return Object.assign(new Error(`MiniMax H3-Image: ${detail || code}`), { localizationCode: code, localizationDetails: { detail } });
}

export function normalizeMiniMaxImageOptions(value = {}) {
  const format = MINIMAX_IMAGE_FORMATS.includes(value?.format) ? value.format : 'jpeg';
  const raw = value?.compression;
  const compression = raw === '' || raw === null || raw === undefined ? 95 : Number(raw);
  if (!Number.isInteger(compression) || compression < 0 || compression > 100) throw fail('minimaxImageCompression');
  return { promptEnhance: value?.promptEnhance !== false, format, compression };
}

function aspectRatioValue(value) {
  const ratio = value || 'auto';
  if (ratio === 'auto') return ratio;
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(ratio);
  const [width, height] = match ? [Number(match[1]), Number(match[2])] : [0, 0];
  if (!width || !height || width > 300 || height > 300 || width / height > 3 || height / width > 3) throw fail('minimaxImageSize');
  return ratio;
}

// Manifestador cites image references as @image1; H3-Image reads "Image 1".
export function minimaxImagePrompt(prompt) {
  return String(prompt || '').replace(/@image(\d+)\b/gi, 'Image $1');
}

export function minimaxImageBody({ apiModel, prompt, images = [], aspectRatio = 'auto', resolution = '2K', count = 1, options = {} }) {
  const text = minimaxImagePrompt(prompt).trim();
  if (!text || text.length > 32000) throw fail('minimaxImagePrompt');
  if (!MINIMAX_IMAGE_RATES[apiModel]) throw fail('minimaxImageParameters');
  if (!Number.isInteger(count) || count < 1 || count > 10) throw fail('minimaxImageCount');
  if (images.length > 16) throw fail('minimaxImageReferences');
  if (!['1K', '2K', '4K'].includes(resolution)) throw fail('minimaxImageSize');
  const ratio = aspectRatioValue(aspectRatio);
  const opts = normalizeMiniMaxImageOptions(options);
  const edit = images.length > 0;
  // Without prompt enhancement nothing can choose the proportion, so MiniMax rejects "auto".
  if (!edit && !opts.promptEnhance && ratio === 'auto') throw fail('minimaxImageAutoRatio');
  const body = { model: apiModel, prompt: text, n: count, area: resolution, aspect_ratio: ratio, output_format: opts.format, response_format: 'url' };
  if (opts.format !== 'png') body.output_compression = opts.compression;
  // Edits always enhance the prompt; the switch only exists for text-to-image.
  if (edit) body.images = images.map((image_url) => ({ image_url }));
  else if (!opts.promptEnhance) body.disable_prompt_enhanced = true;
  return body;
}

export function minimaxImageUsageCost(usage, apiModel) {
  const rates = MINIMAX_IMAGE_RATES[apiModel];
  if (!rates || !usage || typeof usage !== 'object') return NaN;
  const imageIn = Number(usage.input_tokens_details?.image_tokens ?? 0);
  const textIn = Number(usage.input_tokens_details?.text_tokens ?? (Number(usage.input_tokens) - imageIn));
  const imageOut = Number(usage.output_tokens_details?.image_tokens ?? usage.output_tokens);
  if (![imageIn, textIn, imageOut].every((value) => Number.isFinite(value) && value >= 0)) return NaN;
  return (textIn * rates.text + imageIn * rates.image + imageOut * rates.output) / 1e6;
}

async function imageData(ref) {
  let mime, buffer;
  if (String(ref).startsWith('data:')) {
    const match = /^data:([^;,]+);base64,([\s\S]+)$/.exec(ref);
    if (!match) throw fail('minimaxImageReference');
    mime = match[1].toLowerCase(); buffer = Buffer.from(match[2], 'base64');
  } else {
    mime = MIME[path.extname(ref).toLowerCase()];
    if (!mime) throw fail('minimaxImageReference');
    buffer = await readFile(ref);
  }
  if (!Object.values(MIME).includes(mime) || !buffer.length || buffer.length > MAX_REFERENCE) throw fail('minimaxImageReference');
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

// MiniMax appends its internal code to messages, e.g. "... (1027)".
function minimaxCode(message) {
  return /\((\d{4})\)\s*$/.exec(String(message || ''))?.[1] || '';
}

export function minimaxImageErrorCode(status, codes = []) {
  const has = (...values) => codes.some((code) => values.includes(String(code)));
  if (has('1026', '1027') || status === 422) return 'minimaxImageModeration';
  if (has('1004') || status === 401 || status === 403) return 'minimaxImageKeyRejected';
  if (has('1008', '2053', '2067', '2068') || status === 402) return 'minimaxImageBalance';
  if (has('1002', '2056') || status === 429) return 'minimaxImageRateLimit';
  if (has('1001')) return 'minimaxImageTimeout';
  if (has('2013') || status === 400) return 'minimaxImageParameters';
  return 'minimaxImageRequest';
}

export async function generateMiniMaxImage({ apiKey, endpoint, apiModel, prompt, preface = '', refPaths = [], aspectRatio, resolution, count = 1, options = {}, fetchImpl = fetch }) {
  if (!apiKey) throw fail('minimaxImageKey');
  const images = await Promise.all(refPaths.map(imageData));
  if (images.reduce((sum, image) => sum + image.length, 0) > MAX_BODY) throw fail('minimaxImageTooLarge');
  const body = minimaxImageBody({ apiModel, prompt: [preface, prompt].filter(Boolean).join('\n\n'), images, aspectRatio, resolution, count, options });
  const base = (endpoint || 'https://api.minimax.io').replace(/\/$/, '');
  const route = images.length ? '/v1/images/edits' : '/v1/images/generations';
  const redact = (value) => String(value || '').replaceAll(apiKey, '[redacted]').slice(0, 600);
  let response, raw;
  try {
    response = await fetchImpl(`${base}${route}`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(TIMEOUT),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    raw = await response.text();
  } catch (error) {
    throw fail(error.name === 'TimeoutError' ? 'minimaxImageTimeout' : 'minimaxImageRequest', redact(error.message));
  }
  let json;
  try { json = JSON.parse(raw); } catch { throw fail(minimaxImageErrorCode(response.status), `HTTP ${response.status}: ${redact(raw)}`); }
  const items = Array.isArray(json?.data) ? json.data : [];
  const ok = items.filter((item) => item?.url);
  const itemErrors = items.map((item, index) => item?.error ? { index, code: String(item.error.code || ''), message: String(item.error.message || '') } : null).filter(Boolean);
  if (!response.ok || !ok.length) {
    const message = json?.error?.message || itemErrors[0]?.message || `HTTP ${response.status}`;
    if (response.ok && !itemErrors.length) throw fail('minimaxImageEmpty');
    throw fail(minimaxImageErrorCode(response.ok ? 0 : response.status, [minimaxCode(json?.error?.message), ...itemErrors.map((item) => item.code)]), redact(message));
  }
  const mime = OUTPUT_MIME[json.output_format] || OUTPUT_MIME[body.output_format];
  const outputs = [];
  for (const item of ok) {
    // The output URL is a storage link: never send the API key there.
    if (!/^https:\/\//.test(item.url)) throw fail('minimaxImageRequest', 'Invalid output URL');
    let download;
    try { download = await fetchImpl(item.url, { signal: AbortSignal.timeout(TIMEOUT) }); } catch (error) { throw fail('minimaxImageRequest', redact(error.message)); }
    if (!download.ok) throw fail('minimaxImageRequest', `Download HTTP ${download.status}`);
    const buffer = Buffer.from(await download.arrayBuffer());
    if (!buffer.length) throw fail('minimaxImageEmpty');
    outputs.push({ buffer, mime });
  }
  outputs.usageCost = minimaxImageUsageCost(json.usage, apiModel);
  // Images MiniMax withheld or failed inside an otherwise successful request.
  outputs.partialErrors = itemErrors.map((item) => redact(`MiniMax H3-Image #${item.index + 1}: ${item.message}${item.code ? ` (${item.code})` : ''}`));
  return outputs;
}
