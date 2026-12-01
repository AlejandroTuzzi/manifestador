import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { IMAGE_MODELS, VIDEO_MODELS, AUDIO_MODELS, AUDIO_MODEL, MUSIC_MODEL, getImageModel } from '../lib/models.js';
import { DEFAULT_PRICING, mergePricing, imagePrice } from '../lib/pricing.js';
import { generateGeminiInteraction, geminiInteractionImages, generateSeedream, seedreamPixelSize } from '../lib/providers.js';
import { buildSirayRequest } from '../lib/siray.js';
import { SIRAY_IMAGE_MODELS, SIRAY_VIDEO_MODELS } from '../lib/siray-models.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const png = 'data:image/png;base64,aGVsbG8=';
const image = (id) => IMAGE_MODELS.find((model) => model.id === id);
const video = (id) => VIDEO_MODELS.find((model) => model.id === id);

test('the catalog carries the November 2026 versions and keeps the older ones reachable', () => {
  assert.deepEqual([image('nano-banana-2-1').apiModel, image('nano-banana-2-1').geminiApi], ['gemini-nano-banana-2.1', 'interactions']);
  assert.ok(['1:4', '4:1', '1:8', '8:1', '9:16'].every((ratio) => image('nano-banana-2-1').aspectRatios.includes(ratio)));
  assert.equal(image('nano-banana-2').deprecated, true);
  assert.deepEqual([image('seedream-5-5').apiModel, image('seedream-5-5').resolutions], ['dola-seedream-5-5-261028', ['1K', '1.5K', '2K']]);
  // Seedream "Lite" keeps its id for history and saved prices, but now points to 5.0 Flash.
  assert.deepEqual([getImageModel('seedream-5-lite').name, getImageModel('seedream-5-lite').apiModel], ['Seedream 5.0 Flash', 'dola-seedream-5-0-flash-260915']);
  assert.deepEqual(video('seedance-2-5').resolutions, ['480p', '720p', '1080p', '4k']);
  const flash = video('seedance-2-5-flash');
  assert.deepEqual([flash.apiModel, flash.seedance25, flash.resolutions, flash.mediaLimits], ['dreamina-seedance-2-5-flash-261115', true, ['480p', '720p'], { image: 10, video: 5, audio: 5, total: 20 }]);
  assert.deepEqual(['heygen-avatar-6', 'heygen-avatar-6-turbo'].map((id) => [video(id).engine, video(id).resolutions.join('/')]), [['heygen-avatar-6', '1080p/2k'], ['heygen-avatar-6-turbo', '1080p/2k']]);
  assert.deepEqual(AUDIO_MODELS.slice(0, 2).map((model) => model.apiModel), ['eleven_v4', 'eleven_v4_turbo']);
  assert.equal(AUDIO_MODEL.id, 'eleven-v3');
  assert.equal(MUSIC_MODEL.defaultVersion, 'V6');
  assert.ok(['V6', 'V6_WILD', 'V6_MINI', 'V5_5'].every((version) => MUSIC_MODEL.versions.includes(version)));
});

test('prices exist for every new model and saved prices still win', () => {
  assert.deepEqual(DEFAULT_PRICING.image['nano-banana-2-1'], { '1K': 0.0336, '2K': 0.0504, '4K': 0.113 });
  assert.deepEqual(DEFAULT_PRICING.image['siray-seedream-5-5-spicy'], { '1K': 0.02, '2K': 0.028 });
  for (const id of ['seedream-5-5', 'seedream-5-lite']) assert.ok(DEFAULT_PRICING.image[id]['1.5K'] > 0);
  assert.ok(DEFAULT_PRICING.video['seedance-2-5']['4k'] > DEFAULT_PRICING.video['seedance-2-5']['1080p']);
  assert.ok(DEFAULT_PRICING.video['seedance-2-5-flash']['720p'] > 0 && DEFAULT_PRICING.video['siray-seedance-2-5-flash-spicy']['480p'] > 0);
  assert.deepEqual([DEFAULT_PRICING.audio['eleven-v4'].per1kChars, DEFAULT_PRICING.audio['eleven-v4-turbo'].per1kChars], [0.08, 0.04]);
  const merged = mergePricing({ image: { 'seedream-5-lite': { '1K': 0.035, '2K': 0.035 } } });
  assert.equal(imagePrice(merged, 'seedream-5-lite', '1.5K'), 0.035);
});

test('Nano Banana 2.1 uses the Interactions API with images before the request', async () => {
  let sent;
  const fetchImpl = async (url, options) => {
    sent = { url, options };
    return new Response(JSON.stringify({ id: 'i1', steps: [{ type: 'thought', summary: 'x' }, { type: 'model_output', content: [{ type: 'text', text: 'Here' }, { type: 'image', mime_type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==' }] }] }), { status: 200 });
  };
  const images = await generateGeminiInteraction({ apiKey: 'secret', apiModel: 'gemini-nano-banana-2.1', prompt: 'A lighthouse', preface: 'Labels note', refPaths: [png], aspectRatio: '9:16', resolution: '2K', fetchImpl });
  assert.equal(sent.url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
  assert.equal(sent.options.headers['x-goog-api-key'], 'secret');
  const body = JSON.parse(sent.options.body);
  assert.equal(body.model, 'gemini-nano-banana-2.1');
  assert.deepEqual(body.input.map((block) => block.type), ['text', 'image', 'text']);
  assert.deepEqual([body.input[1].mime_type, body.input[2].text], ['image/png', 'A lighthouse']);
  assert.deepEqual(body.response_format, { type: 'image', mime_type: 'image/jpeg', aspect_ratio: '9:16', image_size: '2K' });
  assert.equal(images.length, 1);
  assert.equal(images[0].mime, 'image/png');
  assert.equal(geminiInteractionImages({ output_image: { data: 'A'.repeat(40), mime_type: 'image/jpeg' } })[0].mime, 'image/jpeg');
  assert.equal(geminiInteractionImages({ input: [{ type: 'image', data: 'A'.repeat(40) }] }).length, 0);
  await assert.rejects(generateGeminiInteraction({ apiKey: 'k', apiModel: 'm', prompt: 'p', fetchImpl: async () => new Response('{"status":"completed"}', { status: 200 }) }), /no devolvió imagen/);
});

test('Seedream 5.5 and Flash request exact sizes inside their pixel range, with background', async () => {
  const range = image('seedream-5-5').pixelArea;
  for (const resolution of ['1K', '1.5K', '2K']) for (const ratio of image('seedream-5-5').aspectRatios) {
    const [w, h] = seedreamPixelSize(ratio, resolution, range).split('x').map(Number);
    assert.ok(w * h >= range.min && w * h <= range.max && w % 8 === 0 && h % 8 === 0, `${ratio} ${resolution}`);
    const [rw, rh] = ratio.split(':').map(Number);
    assert.ok(Math.abs(w / h - rw / rh) < 0.02, `${ratio} ${resolution}`);
  }
  const flash = image('seedream-5-lite').pixelArea;
  assert.ok(seedreamPixelSize('21:9', '2K', flash).split('x').reduce((a, b) => a * b) <= flash.max);
  const saved = globalThis.fetch;
  let body;
  globalThis.fetch = async (url, options) => { body = JSON.parse(options.body); return new Response(JSON.stringify({ data: [{ b64_json: 'iVBORw0KGgo=' }] }), { status: 200 }); };
  try {
    await generateSeedream({ apiKey: 'k', apiModel: 'dola-seedream-5-5-261028', prompt: 'A logo', refPaths: [], aspectRatio: '9:16', resolution: '2K', pixelArea: range, background: 'transparent' });
  } finally { globalThis.fetch = saved; }
  assert.deepEqual([body.size, body.background, body.output_format, body.watermark], ['1536x2728', 'transparent', 'png', false]);
});

test('Siray adds Seedream 5.5 Spicy and Seedance 2.5 Flash Spicy from their published schemas', async () => {
  const spicy = SIRAY_IMAGE_MODELS.find((model) => model.id === 'siray-seedream-5-5-spicy');
  assert.deepEqual(Object.keys(spicy.sirayFields), ['output_format', 'background']);
  const edit = await buildSirayRequest({ model: spicy, prompt: 'Product shot', resolution: '2K', aspectRatio: '9:16', mediaRefs: [{ kind: 'image', path: png }], options: { output_format: 'jpg', background: 'transparent' } });
  assert.deepEqual([edit.body.model, edit.body.size, edit.body.background, edit.body.output_format], ['bytedance/seedream-5.5-i2i-spicy', '1584x2816', 'transparent', 'png']);
  const flash = SIRAY_VIDEO_MODELS.find((model) => model.id === 'siray-seedance-2-5-flash-spicy');
  assert.deepEqual([flash.resolutions, flash.mediaLimits], [['720p', '480p'], { image: 10, video: 5, audio: 5, total: 20 }]);
  const first = await buildSirayRequest({ model: flash, prompt: 'Walks in', mode: 'first', resolution: '720p', aspectRatio: '9:16', duration: 5, mediaRefs: [{ kind: 'image', path: png }] });
  assert.deepEqual([first.body.model, first.body.aspect_ratio], ['bytedance/seedance-2.5-flash-i2v-spicy', 'adaptive']);
});

test('the server, settings and both languages are wired for the upgrades', () => {
  const server = read('server.js'), app = read('public/app.js'), html = read('public/index.html');
  assert.match(server, /if \(model\.geminiApi === 'interactions'\) \{\s*return generateGeminiInteraction\(/);
  assert.match(server, /pixelArea: model\.pixelArea \|\| null, background: seedreamImage\?\.background \|\| ''/);
  assert.match(server, /if \(model\.seedance25\) \{/);
  assert.doesNotMatch(server, /model\.id === 'seedance-2-5'/);
  assert.match(server, /if \(\/\^seedream-5-0-lite\/\.test\(merged\.seedreamModelId \|\| ''\)\) merged\.seedreamModelId = DEFAULT_CONFIG\.seedreamModelId;/);
  assert.match(server, /seedreamModelId: 'dola-seedream-5-0-flash-260915'/);
  assert.match(read('lib/generation-settings.js'), /'seedreamImage'/);
  assert.match(app, /seedreamImage: readSeedreamImageOptions\(\$\('#seedreamImageOptions'\)\)/);
  assert.doesNotMatch(app, /id === 'seedance-2-5'/);
  assert.match(html, /<div id="seedreamImageOptions" hidden><\/div>/);
  const keys = ['models.nano-banana-2-1.notes', 'models.nano-banana-2.notes', 'models.seedream-5-5.notes', 'models.seedream-5-lite.notes',
    'models.seedance-2-5.notes', 'models.seedance-2-5-flash.notes', 'models.heygen-avatar-6.notes', 'models.heygen-avatar-6-turbo.notes',
    'models.eleven-v4.notes', 'models.eleven-v4-turbo.notes', 'siray.background', 'siray.background.auto', 'siray.background.transparent',
    'siray.background.opaque', 'siray.reference', 'seedreamImage.options', 'seedreamImage.background', 'seedreamImage.backgroundHint',
    'errors.seedanceModelRefCount', 'create.validation.seedanceModelLimits', 'create.video.refsSeedanceModel'];
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    for (const key of keys) assert.equal(text.split(`"${key}"`).length - 1, 1, `${locale}: ${key}`);
  }
});
