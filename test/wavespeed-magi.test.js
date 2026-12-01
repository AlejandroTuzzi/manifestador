import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildMagiRequest, uploadWaveSpeedMedia, generateMagi, wavespeedFetch, WAVESPEED_VIDEO_MODELS } from '../lib/wavespeed-magi.js';
import { VIDEO_MODELS } from '../lib/models.js';
import { DEFAULT_PRICING } from '../lib/pricing.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const model = WAVESPEED_VIDEO_MODELS[0];
const url = (name) => `https://cdn.example/${name}`;
const json = (body, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

test('the request picks text, reference or frame mode with the documented fields', () => {
  const base = { model, prompt: ' Shot 1: Image 1 walks in ', aspectRatio: '9:16', duration: 12, audio: true };
  assert.deepEqual(buildMagiRequest(base), { route: 'sand-ai/magi-2/text-to-video', body: { prompt: 'Shot 1: Image 1 walks in', duration: 12, generate_audio: true, aspect_ratio: '9:16' } });
  const refs = buildMagiRequest({ ...base, audio: false, media: [{ kind: 'image', url: url('a.png') }, { kind: 'video', url: url('b.mp4') }, { kind: 'audio', url: url('c.mp3') }, { kind: 'image', url: url('d.png') }] });
  assert.equal(refs.route, 'sand-ai/magi-2/reference-to-video');
  assert.deepEqual(refs.body, { prompt: 'Shot 1: Image 1 walks in', duration: 12, generate_audio: false, aspect_ratio: '9:16',
    images: [url('a.png'), url('d.png')], videos: [url('b.mp4')], audios: [url('c.mp3')] });
  assert.deepEqual(buildMagiRequest({ ...base, mode: 'first', media: [{ kind: 'image', url: url('a.png') }] }).body,
    { prompt: 'Shot 1: Image 1 walks in', duration: 12, generate_audio: true, image: url('a.png'), aspect_ratio: '9:16' });
  const frames = buildMagiRequest({ ...base, mode: 'frames', aspectRatio: '21:9', media: [{ kind: 'image', url: url('a.png') }, { kind: 'image', url: url('z.png') }] });
  assert.equal(frames.route, 'sand-ai/magi-2/image-to-video');
  assert.equal(frames.body.last_image, url('z.png'));
  assert.equal('aspect_ratio' in frames.body, false);
  for (const change of [{ duration: 3 }, { duration: 31 }, { prompt: ' ' }, { prompt: 'a'.repeat(15001) }, { mode: 'edit' },
    { mode: 'first', media: [] }, { mode: 'frames', media: [{ kind: 'image', url: url('a.png') }] }, { mode: 'first', media: [{ kind: 'video', url: url('v.mp4') }] },
    { media: Array(11).fill({ kind: 'image', url: url('a.png') }) }, { media: [{ kind: 'image', url: 'http://insecure/a.png' }] }]) {
    assert.throws(() => buildMagiRequest({ ...base, ...change }), /WaveSpeed/);
  }
});

test('local references are uploaded with a ticket and the key never reaches storage', async () => {
  const calls = [];
  const fetchImpl = async (target, options = {}) => {
    calls.push({ target, options });
    if (target.endsWith('/media/uploads')) return json({ code: 200, data: { download_url: url('ref.png'), upload: { method: 'PUT', url: 'https://storage.example/put', headers: { 'Content-Type': 'image/png' } } } });
    return { ok: true, status: 200 };
  };
  const result = await uploadWaveSpeedMedia({ apiKey: 'secret', endpoint: 'https://api.wavespeed.ai/api/v3/', source: 'data:image/png;base64,AAAA', kind: 'image', index: 0, fetchImpl });
  assert.equal(result, url('ref.png'));
  assert.equal(calls[0].target, 'https://api.wavespeed.ai/api/v3/media/uploads');
  assert.deepEqual(JSON.parse(calls[0].options.body), { filename: 'manifestador-image-1.png', size: 3, content_type: 'image/png' });
  assert.equal(calls[1].target, 'https://storage.example/put');
  assert.equal(calls[1].options.headers.Authorization, undefined);
  assert.equal(await uploadWaveSpeedMedia({ apiKey: 'secret', source: url('public.png'), kind: 'image', index: 0, fetchImpl }), url('public.png'));
  await assert.rejects(uploadWaveSpeedMedia({ apiKey: 'secret', source: 'data:image/png;base64,AAAA', kind: 'audio', index: 0, fetchImpl }), { localizationCode: 'wavespeedReferences' });
});

test('a task is submitted once, persisted before polling and resumed without resubmitting', async () => {
  const calls = [];
  let polls = 0, persisted = '';
  const fetchImpl = async (target, options = {}) => {
    calls.push({ target, method: options.method || 'GET', auth: options.headers?.Authorization });
    if (target.endsWith('/media/uploads')) return json({ data: { download_url: url('r.png'), upload: { url: 'https://storage.example/put' } } });
    if (target === 'https://storage.example/put') return { ok: true, status: 200 };
    if (target.endsWith('/sand-ai/magi-2/reference-to-video')) return json({ code: 200, data: { id: 'task1', status: 'created' } });
    if (target.endsWith('/predictions/task1/result')) {
      assert.equal(persisted, 'task1');
      return json({ data: polls++ ? { status: 'completed', outputs: [url('out.mp4')], timings: { inference: 150000 } } : { status: 'processing' } });
    }
    if (target === url('out.mp4')) return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode('video').buffer };
    throw new Error(`unexpected ${target}`);
  };
  const options = { apiKey: 'secret', model, prompt: 'Image 1 smiles', mode: 'reference', mediaRefs: [{ kind: 'image', path: 'data:image/png;base64,AAAA' }], aspectRatio: '9:16', duration: 5, fetchImpl, sleep: async () => {} };
  const result = await generateMagi({ ...options, onTask: async (id) => { persisted = id; } });
  assert.equal(result.taskId, 'task1');
  assert.equal(Buffer.from(result.buffer).toString(), 'video');
  assert.equal(result.inferenceMs, 150000);
  assert.equal(calls.filter((call) => call.method === 'POST' && call.target.includes('magi-2')).length, 1);
  assert.equal(calls.find((call) => call.target === url('out.mp4')).auth, undefined);
  calls.length = 0; polls = 1;
  await generateMagi({ ...options, taskId: 'task1' });
  assert.equal(calls.some((call) => call.method === 'POST'), false);
});

test('moderation, failures and HTTP errors become translatable codes without leaking the key', async () => {
  let failed = false;
  const failing = (data) => async () => json({ data });
  await assert.rejects(generateMagi({ apiKey: 'secret', model, taskId: 't', onFailed: async () => { failed = true; }, fetchImpl: failing({ status: 'failed', code: 1200, error: 'content moderation secret' }), sleep: async () => {} }),
    (error) => error.localizationCode === 'wavespeedModeration' && !error.message.includes('secret'));
  assert.ok(failed);
  await assert.rejects(generateMagi({ apiKey: 'k', model, taskId: 't', fetchImpl: failing({ status: 'timeout' }), sleep: async () => {} }), { localizationCode: 'wavespeedFailed' });
  await assert.rejects(wavespeedFetch('k', 'https://x/y', { fetchImpl: async () => json({ code: 401, message: 'bad' }, 401) }), { localizationCode: 'wavespeedKey' });
  await assert.rejects(wavespeedFetch('k', 'https://x/y', { fetchImpl: async () => json({ code: 1407, message: 'insufficient_credits' }, 400) }), { localizationCode: 'wavespeedBalance' });
  await assert.rejects(wavespeedFetch('k', 'https://x/y', { fetchImpl: async () => json({}, 429) }), { localizationCode: 'wavespeedRateLimit' });
  await assert.rejects(generateMagi({ apiKey: '', model }), { localizationCode: 'wavespeedKey' });
});

test('MAGI-2 is wired through the catalog, pricing, server recovery, settings and both languages', () => {
  const catalog = VIDEO_MODELS.find((item) => item.id === 'wavespeed-magi-2');
  assert.deepEqual([catalog.provider, catalog.family, catalog.resolutions[0], catalog.durations[0], catalog.durations.at(-1)], ['wavespeed', 'MAGI', '1080p', 4, 30]);
  assert.ok(catalog.aspectRatios.includes('9:16') && catalog.modes.includes('first'));
  assert.equal(DEFAULT_PRICING.video['wavespeed-magi-2']['1080p'], 0.08);
  const server = read('server.js'), app = read('public/app.js'), html = read('public/index.html'), providers = read('lib/providers.js');
  assert.match(server, /if \(model\.provider === 'wavespeed'\) \{\s*if \(!cfg\.keys\.wavespeed\) throw wavespeedError\('wavespeedKey'\);/);
  assert.match(server, /\['wan', 'siray', 'wavespeed'\]\.includes\(model\.provider\) && requestedMode === 'first'/);
  assert.match(server, /setInterval\(\(\) => recoverWaveSpeedTasks\(\)/);
  assert.match(server, /p === '\/api\/generate\/wavespeed\/status'/);
  assert.match(server, /\['sirayTaskId', 'nezhagateTaskId', 'wavespeedTaskId'\]/);
  assert.match(server, /wavespeed: WAVESPEED_ENDPOINT/);
  assert.match(providers, /case 'wavespeed': \{/);
  assert.match(html, /name="key_wavespeed"/);
  assert.match(html, /name="endpoint_wavespeed"/);
  assert.match(app, /wavespeed: f\.key_wavespeed\.value\.trim\(\)/);
  assert.match(app, /if \(model\?\.provider === 'wavespeed'\) job\.body\.wavespeedClientId = job\.id;/);
  assert.match(app, /setInterval\(syncWaveSpeedGenerationJobs, 10000\);/);
  assert.match(read('public/model-families.js'), /'wavespeed'\]\);/);
  const codes = new Set([...read('lib/wavespeed-magi.js').matchAll(/'(wavespeed[A-Z][a-zA-Z]+)'/g)].map((match) => match[1]));
  assert.ok(codes.size >= 12);
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    for (const key of [...[...codes].map((code) => `errors.${code}`), 'magi.refsHint', 'magi.firstHint', 'magi.framesHint', 'models.wavespeed-magi-2.notes', 'config.placeholders.wavespeedKey']) {
      assert.ok(text.includes(`"${key}"`), `${locale}: ${key}`);
    }
  }
});
