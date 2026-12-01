// Sand AI MAGI-2 through WaveSpeed: text-to-video, image-to-video (first frame, optional last)
// and reference-to-video. Docs checked 2026-11-27: https://wavespeed.ai/docs/docs-api/sand-ai/magi-2/
import fs from 'node:fs/promises';
import path from 'node:path';

export const WAVESPEED_ENDPOINT = 'https://api.wavespeed.ai/api/v3';
const MAX_UPLOAD = 200 * 1024 * 1024;
const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg'
};
const TERMINAL_FAILURES = new Set(['failed', 'cancelled', 'timeout', 'deleted']);
// Frames mode can't use 21:9 (image-to-video only lists these); omitted, it follows the first image.
const FRAME_RATIOS = new Set(['16:9', '9:16', '1:1', '4:3', '3:4']);

export const WAVESPEED_VIDEO_MODELS = [{
  id: 'wavespeed-magi-2', name: 'MAGI-2', family: 'MAGI', provider: 'wavespeed', keyName: 'wavespeed',
  aspectRatios: ['9:16', '16:9', '1:1', '4:3', '3:4', '21:9'], resolutions: ['1080p'],
  durations: Array.from({ length: 27 }, (_, index) => index + 4),
  maxRefs: 20, refLimits: { reference: 20, first: 1, frames: 2 }, modes: ['reference', 'first', 'frames'],
  mediaLimits: { image: 10, video: 5, audio: 5, total: 20 },
  supportsMultimediaReferences: true, audio: true, nativeAudio: true, notes: ''
}];

export function wavespeedError(code, detail = '') {
  return Object.assign(new Error(`WaveSpeed: ${detail || code}`), { localizationCode: code, localizationDetails: { detail } });
}

export function wavespeedBase(endpoint) {
  return String(endpoint || WAVESPEED_ENDPOINT).replace(/\/+$/, '');
}

export async function wavespeedFetch(apiKey, url, { fetchImpl = fetch, method = 'GET', body } = {}) {
  if (!apiKey) throw wavespeedError('wavespeedKey');
  let response;
  try {
    response = await fetchImpl(url, {
      method, redirect: 'error', signal: AbortSignal.timeout(120000),
      headers: { Authorization: `Bearer ${apiKey}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
  } catch (error) {
    throw wavespeedError('wavespeedNetwork', String(error?.name || 'network').slice(0, 80));
  }
  const raw = await response.text().catch(() => '');
  let json = null;
  try { json = raw ? JSON.parse(raw) : {}; } catch { json = null; }
  if (response.ok && json && typeof json === 'object') return json.data && typeof json.data === 'object' ? json.data : json;
  // Never log raw bodies: they may echo prompts or media links.
  const message = String(json?.message || json?.error || '').replaceAll(apiKey, '[redacted]').slice(0, 300);
  const detail = [`HTTP ${response.status}`, json?.code || '', message].filter(Boolean).join(' · ');
  const code = response.status === 401 || response.status === 403 ? 'wavespeedKey'
    : response.status === 402 || Number(json?.code) === 1407 ? 'wavespeedBalance'
      : response.status === 429 ? 'wavespeedRateLimit'
        : response.status >= 500 || !json ? 'wavespeedNetwork' : 'wavespeedRequest';
  throw Object.assign(wavespeedError(code, detail), { status: response.status });
}

// Local files and data URIs go through WaveSpeed's upload API; its download_url is what models read.
export async function uploadWaveSpeedMedia({ apiKey, endpoint, source, kind, index, fetchImpl = fetch }) {
  if (/^https:\/\//.test(source)) return source;
  let buffer, mime, ext;
  const inline = /^data:([^;,]+);base64,([\s\S]+)$/.exec(String(source));
  if (inline) {
    mime = inline[1].toLowerCase();
    ext = Object.entries(MIME).find(([, type]) => type === mime)?.[0];
    buffer = Buffer.from(inline[2], 'base64');
  } else {
    ext = path.extname(String(source)).toLowerCase();
    mime = MIME[ext];
    buffer = mime ? await fs.readFile(source) : null;
  }
  if (!mime?.startsWith(`${kind}/`) || !ext || !buffer?.length) throw wavespeedError('wavespeedReferences');
  if (buffer.length > MAX_UPLOAD) throw wavespeedError('wavespeedReferences', 'file over 200 MB');
  const ticket = await wavespeedFetch(apiKey, `${wavespeedBase(endpoint)}/media/uploads`, { fetchImpl, method: 'POST',
    body: { filename: `manifestador-${kind}-${index + 1}${ext}`, size: buffer.length, content_type: mime } });
  if (!ticket?.upload?.url || !ticket.download_url) throw wavespeedError('wavespeedUpload', 'missing upload ticket');
  let put;
  try {
    // The presigned URL is a credential of its own: no Authorization header goes there.
    put = await fetchImpl(ticket.upload.url, { method: ticket.upload.method || 'PUT', headers: ticket.upload.headers || { 'Content-Type': mime }, body: buffer, signal: AbortSignal.timeout(600000) });
  } catch (error) {
    throw wavespeedError('wavespeedUpload', String(error?.name || 'network').slice(0, 80));
  }
  if (!put.ok) throw wavespeedError('wavespeedUpload', `HTTP ${put.status}`);
  return ticket.download_url;
}

export function buildMagiRequest({ model, prompt, mode = 'reference', media = [], aspectRatio, duration, audio = true }) {
  const text = String(prompt || '').trim();
  if (model?.provider !== 'wavespeed' || !text || text.length > 15000 || !model.modes.includes(mode)) throw wavespeedError('wavespeedParameters');
  const seconds = Number(duration);
  if (!model.durations.includes(seconds)) throw wavespeedError('wavespeedParameters', 'duration');
  const counts = { image: 0, video: 0, audio: 0 };
  for (const item of media) {
    if (!(item.kind in counts) || !/^https:\/\//.test(item.url)) throw wavespeedError('wavespeedReferences');
    counts[item.kind]++;
  }
  const common = { prompt: text, duration: seconds, generate_audio: audio !== false };
  const urls = (kind) => media.filter((item) => item.kind === kind).map((item) => item.url);
  if (mode === 'first' || mode === 'frames') {
    if (counts.video || counts.audio || counts.image !== (mode === 'first' ? 1 : 2)) throw wavespeedError('wavespeedFrames');
    const [first, last] = urls('image');
    return { route: 'sand-ai/magi-2/image-to-video', body: { ...common, image: first, ...(last ? { last_image: last } : {}),
      ...(FRAME_RATIOS.has(aspectRatio) ? { aspect_ratio: aspectRatio } : {}) } };
  }
  const limits = model.mediaLimits;
  if (counts.image > limits.image || counts.video > limits.video || counts.audio > limits.audio) throw wavespeedError('wavespeedReferences');
  const ratio = model.aspectRatios.includes(aspectRatio) ? aspectRatio : model.aspectRatios[0];
  if (!media.length) return { route: 'sand-ai/magi-2/text-to-video', body: { ...common, aspect_ratio: ratio } };
  return { route: 'sand-ai/magi-2/reference-to-video', body: { ...common, aspect_ratio: ratio,
    ...(counts.image ? { images: urls('image') } : {}), ...(counts.video ? { videos: urls('video') } : {}), ...(counts.audio ? { audios: urls('audio') } : {}) } };
}

function outputUrl(output) {
  return typeof output === 'string' ? output : output?.url || output?.output_url || output?.download_url || '';
}

export async function generateMagi({
  apiKey, endpoint, taskId, onTask, onFailed, fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), timeoutMs = 60 * 60 * 1000,
  model, prompt, mode, mediaRefs = [], aspectRatio, duration, audio
}) {
  if (!apiKey) throw wavespeedError('wavespeedKey');
  const base = wavespeedBase(endpoint);
  if (!taskId) {
    const media = [];
    for (const [index, ref] of mediaRefs.entries()) {
      media.push({ kind: ref.kind, url: await uploadWaveSpeedMedia({ apiKey, endpoint: base, source: ref.path, kind: ref.kind, index, fetchImpl }) });
    }
    const { route, body } = buildMagiRequest({ model, prompt, mode, media, aspectRatio, duration, audio });
    // Submitting is never retried: a second POST would be a second billed task.
    const created = await wavespeedFetch(apiKey, `${base}/${route}`, { fetchImpl, method: 'POST', body });
    taskId = typeof created?.id === 'string' ? created.id.trim() : '';
    if (!taskId) throw wavespeedError('wavespeedMissingTask', JSON.stringify({ fields: Object.keys(created || {}), status: created?.status }).slice(0, 300));
    await onTask?.(taskId);
  }
  const deadline = Date.now() + timeoutMs;
  let misses = 0;
  while (Date.now() < deadline) {
    let result;
    try {
      result = await wavespeedFetch(apiKey, `${base}/predictions/${encodeURIComponent(taskId)}/result`, { fetchImpl });
      misses = 0;
    } catch (error) {
      if (['wavespeedKey', 'wavespeedBalance'].includes(error.localizationCode) || error.status === 404 || ++misses >= 10) throw error;
      await sleep(Math.min(60000, 5000 * misses));
      continue;
    }
    if (TERMINAL_FAILURES.has(result.status)) {
      await onFailed?.(taskId);
      const reason = String(result.error || result.status).replaceAll(apiKey, '[redacted]').slice(0, 300);
      const code = Number(result.code) === 1200 || /moderat|policy|sensitive/i.test(reason) ? 'wavespeedModeration'
        : Number(result.code) === 1407 ? 'wavespeedBalance' : 'wavespeedFailed';
      throw wavespeedError(code, `${taskId} · ${reason}`);
    }
    if (result.status === 'completed') {
      const url = (result.outputs || []).map(outputUrl).find((value) => /^https:\/\//.test(value));
      if (!url) throw wavespeedError('wavespeedDownload', `${taskId} · no output`);
      // Output links are public storage URLs: the API key never goes there.
      let response;
      try { response = await fetchImpl(url, { signal: AbortSignal.timeout(600000) }); } catch (error) { throw wavespeedError('wavespeedDownload', `${taskId} · ${error?.name || 'network'}`); }
      if (!response.ok) throw wavespeedError('wavespeedDownload', `${taskId} · HTTP ${response.status}`);
      return { buffer: Buffer.from(await response.arrayBuffer()), mime: 'video/mp4', taskId, inferenceMs: Number(result.timings?.inference) || null };
    }
    await sleep(5000);
  }
  throw wavespeedError('wavespeedPending', taskId);
}
