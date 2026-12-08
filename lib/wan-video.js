// Alibaba Model Studio, direct asynchronous Wan 3 and HappyWan API (no intermediary).
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { qwenEndpoint } from './qwen-image.js';

export function wanError(code, detail = '') {
  return Object.assign(new Error(`Wan: ${detail || code}`), { localizationCode: code, localizationDetails: { detail } });
}

// What each Model Studio video model accepts. HappyWan adds edit and extend, 45 s clips and
// larger reference sets, and has no seed, prompt rewriting or context documents.
export const WAN_PROFILES = {
  'wan3.0-video': { maxDuration: 30, promptMax: 20000, modes: ['reference', 'first', 'frames'], counts: { image: 10, video: 5, audio: 5 },
    clip: { min: 1, max: 15 }, totals: { video: 15, audio: 15 }, combinedMax: 30, minFps: 16, maxFps: Infinity, maxMb: { image: 20, video: 100, audio: 15 } },
  happywan: { happywan: true, maxDuration: 45, promptMax: 25000, modes: ['reference', 'first', 'frames', 'edit', 'extend'], counts: { image: 50, video: 10, audio: 10 },
    clip: { min: 2, max: 45 }, totals: { video: 45, audio: 45 }, combinedMax: Infinity, minFps: 24, maxFps: 60, maxMb: { image: 30, video: 200, audio: 15 } }
};
WAN_PROFILES['wan3.0-video-prime'] = WAN_PROFILES['wan3.0-video'];
WAN_PROFILES['happywan-prime'] = WAN_PROFILES.happywan;

export function wanProfile(apiModel = 'wan3.0-video') {
  const profile = Object.hasOwn(WAN_PROFILES, apiModel) ? WAN_PROFILES[apiModel] : null;
  if (!profile) throw wanError('wanParameters');
  return profile;
}

// HappyWan names the task: plain text and frames are "auto"; edit and extend take the source video as is.
function happyWanTask(mode, mediaCount) {
  if (mode === 'edit' || mode === 'extend') return mode;
  return mode === 'reference' && mediaCount ? 'reference' : 'auto';
}

export function wanParameters({ apiModel = 'wan3.0-video', mode = 'reference', mediaCount = 0, resolution = '720P', aspectRatio = '16:9', duration = 5, audio = true, options = {} } = {}) {
  const profile = wanProfile(apiModel);
  const seed = options.seed === '' || options.seed == null ? -1 : Number(options.seed);
  if (!['480P', '720P', '1080P'].includes(resolution)
    || !['adaptive', '21:9', '16:9', '4:3', '1:1', '3:4', '9:16'].includes(aspectRatio)
    || !Number.isInteger(duration) || (duration !== -1 && (duration < 2 || duration > profile.maxDuration))
    || !Number.isInteger(seed) || seed < -1 || seed > 2147483647) throw wanError('wanParameters');
  if (!profile.happywan) {
    return { resolution, ratio: aspectRatio, duration, audio: Boolean(audio), seed,
      prompt_extend: options.promptExtend !== false, watermark: options.watermark === true };
  }
  const editing = mode === 'edit' || mode === 'extend';
  return { reference_task_type: happyWanTask(mode, mediaCount), resolution, ratio: editing ? 'adaptive' : aspectRatio,
    duration: mode === 'edit' ? -1 : duration, audio: Boolean(audio), return_last_frame: options.returnLastFrame === true,
    watermark: options.watermark === true };
}

const FORMATS = { image: ['.jpg', '.jpeg', '.png', '.webp', '.bmp'], video: ['.mp4', '.mov'], audio: ['.mp3', '.wav'] };

export async function validateWanMedia(refs, { apiModel = 'wan3.0-video', mode = 'reference', duration = 5, probeDuration, probeDimensions } = {}) {
  const profile = wanProfile(apiModel);
  const counts = { image: 0, video: 0, audio: 0 }, totals = { video: 0, audio: 0 };
  for (const ref of refs) {
    if (!(ref.kind in counts)) throw wanError('wanReferences');
    counts[ref.kind]++;
    if (String(ref.path).startsWith('data:')) {
      if (ref.kind !== 'image' || !/^data:image\/(jpeg|png|webp|bmp);base64,/.test(ref.path)
        || Buffer.from(ref.path.split(',')[1] || '', 'base64').length > profile.maxMb.image * 1024 * 1024) throw wanError('wanReferences');
      continue;
    }
    if (!FORMATS[ref.kind].includes(path.extname(ref.path).toLowerCase())) throw wanError('wanFormat');
    const info = await stat(ref.path);
    if (!info.isFile() || !info.size || info.size > profile.maxMb[ref.kind] * 1024 * 1024) throw wanError('wanSize');
    if (ref.kind !== 'image') {
      const seconds = await probeDuration?.(ref.path);
      if (!Number.isFinite(seconds) || seconds < profile.clip.min - 0.05 || seconds > profile.clip.max + 0.01) throw wanError('wanDuration');
      totals[ref.kind] += seconds;
    }
    if (ref.kind === 'video') {
      const dims = await probeDimensions?.(ref.path);
      if (!dims || dims.width < 240 || dims.height < 240 || dims.width > 4096 || dims.height > 4096
        || dims.width / dims.height < 1 / 8 || dims.width / dims.height > 8 || !dims.fps || dims.fps < profile.minFps - 0.5 || dims.fps > profile.maxFps + 0.5) throw wanError('wanVideoDimensions');
    }
  }
  if (counts.image > profile.counts.image || counts.video > profile.counts.video || counts.audio > profile.counts.audio) throw wanError('wanReferences');
  if (!profile.modes.includes(mode)) throw wanError('wanReferences');
  if (['first', 'frames'].includes(mode) && (counts.video || counts.audio || counts.image !== (mode === 'first' ? 1 : 2))) throw wanError('wanFrames');
  // Edit needs the source video (images and audio may guide it); extend takes exactly one video and nothing else.
  if (mode === 'edit' && !counts.video) throw wanError('wanEditSource');
  if (mode === 'extend' && (counts.video !== 1 || counts.image || counts.audio)) throw wanError('wanExtendSource');
  if (totals.video > profile.totals.video + 0.01 || totals.audio > profile.totals.audio + 0.01
    || (duration !== -1 && totals.video + duration > profile.combinedMax + 0.01)) throw wanError('wanDuration');
  return totals;
}

export async function generateWanVideo({ apiKey, endpoint, apiModel = 'wan3.0-video', prompt,
  mediaRefs = [], mode = 'reference', aspectRatio, resolution, duration, audio, options = {},
  taskId: existingTaskId, onTask, onFailed, fetchImpl = fetch, sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms)), maxPolls = 240 }) {
  if (!apiKey) throw wanError('qwenKey');
  const profile = wanProfile(apiModel);
  const base = qwenEndpoint(endpoint);
  const parameters = wanParameters({ apiModel, mode, mediaCount: mediaRefs.length, aspectRatio, resolution, duration, audio, options });
  if (!String(prompt || '').trim() || prompt.length > profile.promptMax) throw wanError('wanPrompt');
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
  const request = async (url, init = {}) => {
    const response = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(120000), ...init });
    let body;
    try { body = await response.json(); } catch { throw wanError('wanRequest', `HTTP ${response.status}`); }
    if (!response.ok || body.code) throw Object.assign(wanError('wanRequest', String(body.message || body.code || response.status).replaceAll(apiKey, '[redacted]').slice(0, 500)), { httpStatus: response.status });
    return body;
  };
  let taskId = existingTaskId;
  if (taskId && !/^[a-zA-Z0-9_-]+$/.test(taskId)) throw wanError('wanParameters');
  if (!taskId) {
    const media = [];
    let usesOss = false;
    for (const [index, ref] of mediaRefs.entries()) {
      let url = ref.path;
      if (ref.kind === 'image' && !url.startsWith('data:')) {
        const mime = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp', '.bmp': 'bmp' }[path.extname(url).toLowerCase()];
        url = `data:image/${mime};base64,${(await readFile(url)).toString('base64')}`;
      } else if (ref.kind !== 'image') {
        // Private, model-bound temporary OSS upload. Never send the API key to OSS.
        const policy = (await request(`${base}/api/v1/uploads?action=getPolicy&model=${encodeURIComponent(apiModel)}`, { headers })).data;
        let host;
        try { host = new URL(policy?.upload_host); } catch { throw wanError('wanUpload'); }
        if (host.protocol !== 'https:' || !host.hostname.endsWith('.aliyuncs.com') || host.username || host.password || host.port) throw wanError('wanUpload');
        const key = `${policy.upload_dir}/${randomUUID()}${path.extname(ref.path).toLowerCase()}`;
        const form = new FormData();
        for (const [k, v] of Object.entries({ OSSAccessKeyId: policy.oss_access_key_id, Signature: policy.signature,
          policy: policy.policy, 'x-oss-object-acl': policy.x_oss_object_acl, 'x-oss-forbid-overwrite': policy.x_oss_forbid_overwrite,
          key, success_action_status: '200' })) {
          if (v == null) throw wanError('wanUpload');
          form.append(k, v);
        }
        form.append('file', new Blob([await readFile(ref.path)]), path.basename(key));
        const uploaded = await fetchImpl(host.href, { method: 'POST', body: form, redirect: 'error', signal: AbortSignal.timeout(300000) });
        if (!uploaded.ok) throw wanError('wanUpload');
        url = `oss://${key}`;
        usesOss = true;
      }
      media.push({ type: ['first', 'frames'].includes(mode) ? (index === 0 ? 'first_frame' : 'last_frame') : `reference_${ref.kind}`, url });
    }
    const context = profile.happywan ? '' : String(options.contextUrl || '').trim();
    if (context) {
      let url;
      try { url = new URL(context); } catch { throw wanError('wanContext'); }
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || mode !== 'reference') throw wanError('wanContext');
      media.push({ type: options.contextType === 'file' ? 'file' : 'link', url: url.href });
      parameters.prompt_extend = true;
    }
    const created = await request(`${base}/api/v1/services/aigc/video-generation/video-synthesis`, {
      method: 'POST', headers: { ...headers, 'X-DashScope-Async': 'enable', ...(usesOss ? { 'X-DashScope-OssResourceResolve': 'enable' } : {}) },
      body: JSON.stringify({ model: apiModel, input: { prompt, ...(media.length ? { media } : {}) }, parameters })
    });
    taskId = created.output?.task_id;
    if (!taskId) throw wanError('wanRequest', 'Missing task_id');
    await onTask?.(taskId);
  }
  for (let poll = 0; poll < maxPolls; poll++) {
    let result;
    try { result = await request(`${base}/api/v1/tasks/${encodeURIComponent(taskId)}`, { headers }); }
    catch (error) { if ([400, 401, 403, 404].includes(error.httpStatus) || poll === maxPolls - 1) throw error; await sleep(15000); continue; }
    const status = result.output?.task_status;
    if (status === 'SUCCEEDED') {
      const rawUrl = result.output.video_url;
      let url;
      try { url = new URL(rawUrl); } catch { throw wanError('wanRequest', 'Missing video_url'); }
      if (url.protocol !== 'https:' || url.username || url.password) throw wanError('wanRequest', 'Invalid video_url');
      const downloaded = await fetchImpl(url.href, { redirect: 'error', signal: AbortSignal.timeout(300000) });
      if (!downloaded.ok) throw wanError('wanRequest', `Download HTTP ${downloaded.status}`);
      const buffer = Buffer.from(await downloaded.arrayBuffer());
      return { buffer, taskId, usage: result.usage || {}, finalPrompt: prompt, lastFrame: await downloadLastFrame(result.output.last_frame_url, fetchImpl) };
    }
    if (['FAILED', 'CANCELED', 'UNKNOWN'].includes(status)) {
      await onFailed?.(taskId);
      throw wanError('wanFailed', String(result.output?.message || status).replaceAll(apiKey, '[redacted]').slice(0, 500));
    }
    await sleep(15000);
  }
  throw wanError('wanPending', taskId);
}

// The last frame is a convenience: a missing or broken one never fails the finished video.
async function downloadLastFrame(rawUrl, fetchImpl) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    const response = await fetchImpl(url.href, { redirect: 'error', signal: AbortSignal.timeout(120000) });
    if (!response.ok) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer.length ? buffer : null;
  } catch { return null; }
}
