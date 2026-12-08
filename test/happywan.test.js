import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { generateWanVideo, validateWanMedia, wanParameters } from '../lib/wan-video.js';
import { getVideoModel } from '../lib/models.js';
import { mergePricing, videoPrice } from '../lib/pricing.js';

const json = (body) => new Response(JSON.stringify(body));
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const image = { kind: 'image', path: 'data:image/png;base64,aW1hZ2U=' };
const base = { apiKey: 'secret-test-key', apiModel: 'happywan', prompt: 'She walks in', duration: 5, resolution: '720P', aspectRatio: '9:16', audio: true, sleep: async () => {} };

test('HappyWan and Prime share the Alibaba key, 45 s clips, five modes and their own limits', () => {
  for (const id of ['happywan', 'happywan-prime']) {
    const model = getVideoModel(id);
    assert.deepEqual([model.provider, model.apiModel, model.keyName, model.happywan], ['wan', id, 'qwen', true]);
    assert.deepEqual(model.modes, ['reference', 'first', 'frames', 'edit', 'extend']);
    assert.deepEqual(model.mediaLimits, { image: 50, video: 10, audio: 10, total: 70 });
    assert.equal(Math.max(...model.durations), 45);
    assert.ok(model.durationChips.every((value) => model.durations.includes(value)));
    for (const resolution of model.resolutions) for (const aspectRatio of model.aspectRatios) for (const duration of model.durations) {
      assert.doesNotThrow(() => wanParameters({ apiModel: id, resolution, aspectRatio, duration }));
    }
  }
  assert.equal(videoPrice(mergePricing(), 'happywan', '1080P'), 0.2);
  assert.ok(videoPrice(mergePricing(), 'happywan-prime', '720P') > 0);
});

test('HappyWan parameters name the task and drop Wan 3 only options', () => {
  const reference = wanParameters({ apiModel: 'happywan', mode: 'reference', mediaCount: 2, duration: 45, options: { seed: 7, promptExtend: true, returnLastFrame: true } });
  assert.deepEqual(reference, { reference_task_type: 'reference', resolution: '720P', ratio: '16:9', duration: 45, audio: true, return_last_frame: true, watermark: false });
  assert.equal(wanParameters({ apiModel: 'happywan', mode: 'reference', mediaCount: 0 }).reference_task_type, 'auto');
  assert.equal(wanParameters({ apiModel: 'happywan', mode: 'first', mediaCount: 1 }).reference_task_type, 'auto');
  const edit = wanParameters({ apiModel: 'happywan', mode: 'edit', aspectRatio: '9:16', duration: 8 });
  assert.deepEqual([edit.reference_task_type, edit.ratio, edit.duration], ['edit', 'adaptive', -1]);
  assert.deepEqual([wanParameters({ apiModel: 'happywan', mode: 'extend', duration: 6 }).ratio, wanParameters({ apiModel: 'happywan', mode: 'extend', duration: 6 }).duration], ['adaptive', 6]);
  assert.throws(() => wanParameters({ apiModel: 'happywan', duration: 46 }), { localizationCode: 'wanParameters' });
  // Wan 3.0 keeps its 30 s ceiling and its own options.
  assert.throws(() => wanParameters({ duration: 31 }), { localizationCode: 'wanParameters' });
  assert.equal(wanParameters({ options: { seed: 3 } }).seed, 3);
  assert.throws(() => wanParameters({ apiModel: 'unknown' }), { localizationCode: 'wanParameters' });
});

test('HappyWan media rules: larger sets, 45 s sources, and edit or extend need a video', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'happywan-'));
  try {
    const clip = path.join(dir, 'clip.mp4');
    await writeFile(clip, 'video');
    const video = { kind: 'video', path: clip };
    const probes = { probeDuration: async () => 40, probeDimensions: async () => ({ width: 1080, height: 1920, fps: 24 }) };
    await validateWanMedia(Array(50).fill(image), { apiModel: 'happywan' });
    await assert.rejects(validateWanMedia(Array(51).fill(image), { apiModel: 'happywan' }), { localizationCode: 'wanReferences' });
    assert.equal((await validateWanMedia([video], { apiModel: 'happywan', mode: 'edit', duration: -1, ...probes })).video, 40);
    await assert.rejects(validateWanMedia([video], { mode: 'reference', ...probes }), { localizationCode: 'wanDuration' });
    await assert.rejects(validateWanMedia([image], { apiModel: 'happywan', mode: 'edit' }), { localizationCode: 'wanEditSource' });
    await validateWanMedia([video, image], { apiModel: 'happywan', mode: 'edit', duration: -1, ...probes });
    await validateWanMedia([video], { apiModel: 'happywan', mode: 'extend', duration: 5, ...probes });
    await assert.rejects(validateWanMedia([video, image], { apiModel: 'happywan', mode: 'extend', ...probes }), { localizationCode: 'wanExtendSource' });
    await assert.rejects(validateWanMedia([video], { apiModel: 'happywan', mode: 'extend', ...probes, probeDimensions: async () => ({ width: 1080, height: 1920, fps: 16 }) }), { localizationCode: 'wanVideoDimensions' });
    // Wan 3.0 has no edit mode.
    await assert.rejects(validateWanMedia([image], { mode: 'edit' }), { localizationCode: 'wanReferences' });
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('HappyWan submits typed media, skips context documents and keeps the last frame', async () => {
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.endsWith('/video-synthesis')) return json({ output: { task_id: 'hw-1', task_status: 'PENDING' } });
    if (url.includes('/tasks/')) return json({ output: { task_status: 'SUCCEEDED', video_url: 'https://out.example/v.mp4', last_frame_url: 'https://out.example/last.jpg' }, usage: { output_video_duration: 5 } });
    return new Response(url.endsWith('last.jpg') ? 'jpeg bytes' : 'video bytes');
  };
  const result = await generateWanVideo({ ...base, endpoint: 'https://ws1.ap-southeast-1.maas.aliyuncs.com', mode: 'reference', mediaRefs: [image, image],
    options: { returnLastFrame: true, contextUrl: 'https://example.com/story.pdf', seed: 4 }, fetchImpl });
  assert.equal(calls[0].url, 'https://ws1.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis');
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.model, 'happywan');
  assert.deepEqual(body.input.media.map((item) => item.type), ['reference_image', 'reference_image']);
  assert.equal(body.parameters.reference_task_type, 'reference');
  assert.equal(body.parameters.return_last_frame, true);
  assert.equal('seed' in body.parameters || 'prompt_extend' in body.parameters, false);
  assert.deepEqual([result.buffer.toString(), result.lastFrame.toString()], ['video bytes', 'jpeg bytes']);
  // A broken last frame never fails the video.
  const broken = await generateWanVideo({ ...base, mode: 'first', mediaRefs: [image], fetchImpl: async (url) => url.endsWith('/video-synthesis')
    ? json({ output: { task_id: 'hw-2' } }) : url.includes('/tasks/') ? json({ output: { task_status: 'SUCCEEDED', video_url: 'https://out.example/v.mp4', last_frame_url: 'http://insecure.example/x.jpg' } })
    : new Response('video bytes') });
  assert.equal(broken.lastFrame, null);
});

test('the server, Create view and history are wired for HappyWan in both languages', () => {
  const server = read('server.js'), app = read('public/app.js'), html = read('public/index.html');
  assert.match(server, /\|\| \(model\.happywan && model\.modes\.includes\(requestedMode\)\)/);
  assert.match(server, /endpoint: \(model\.endpointKey && cfg\.endpoints\[model\.endpointKey\]\) \|\| cfg\.endpoints\.qwen/);
  assert.match(server, /validateWanMedia\(mediaRefs, \{ apiModel: model\.apiModel, mode, duration,/);
  assert.match(server, /lastFrame \? \{ lastFrame \} : \{\}/);
  assert.match(server, /model\.happywan && mode === 'extend' \? outputSeconds/);
  assert.match(app, /Boolean\(model\?\.multimediaModes\?\.includes\(mode\)\)/);
  assert.match(app, /if \(model\.happywan && mode === 'edit'\) return \[-1\];/);
  assert.match(app, /\$\{happyWanHistoryActions\(entry\)\}/);
  assert.match(app, /returnLastFrame: Boolean\(model\.returnsLastFrame\) && \$\('#wanLastFrame'\)\.checked/);
  assert.match(app, /f\.endpoint_happywan\.value = c\.endpoints\.happywan \|\| '';/);
  assert.ok(app.includes('el.textContent = p ? `≈ $${p.toFixed(3)} (${videoDurationLabel(model, state.video.duration)})`'));
  assert.match(app, /if \(m\.happywan && \(v === 'edit' \|\| state\.video\.mode === 'edit'\) && v !== state\.video\.mode\)/);
  for (const id of ['wanSeedRow', 'wanPromptExtendOption', 'wanContextRow', 'wanContextHint', 'wanLastFrameOption', 'wanPriceHint']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /name="endpoint_happywan"/);
  const messages = {};
  for (const lang of ['es', 'en']) vm.runInNewContext(read(`public/locales/${lang}.js`), { window: { ManifestadorI18n: { register: (locale, values) => { messages[locale] = values; } } } });
  const keys = ['models.happywan.notes', 'models.happywan-prime.notes', 'happywan.refsHint', 'happywan.editHint', 'happywan.extendHint', 'happywan.smartDuration',
    'happywan.sameDuration', 'happywan.lastFrame', 'happywan.priceHint', 'happywan.endpoint', 'happywan.endpointHint', 'errors.wanEditSource', 'errors.wanExtendSource',
    'create.history.happywanEdit', 'create.history.happywanExtend', 'create.history.happywanContinue', 'create.history.happywanEditReady',
    'create.history.happywanExtendReady', 'create.history.happywanContinueReady'];
  for (const lang of ['es', 'en']) for (const key of keys) assert.ok(messages[lang][key], `${lang}: ${key}`);
  const context = {};
  vm.runInNewContext(read('public/model-families.js'), context);
  const family = context.ManifestadorModelFamilies(['wan-3', 'happywan', 'wan-3-prime', 'happywan-prime'].map(getVideoModel))[0];
  assert.deepEqual([family.name, ...family.models.map((model) => model.id)], ['Wan', 'happywan-prime', 'happywan', 'wan-3', 'wan-3-prime']);
});
