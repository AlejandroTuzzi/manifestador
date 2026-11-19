import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { minimaxImageBody, minimaxImageUsageCost, minimaxImageErrorCode, generateMiniMaxImage, normalizeMiniMaxImageOptions } from '../lib/minimax-image.js';
import { IMAGE_MODELS } from '../lib/models.js';
import { DEFAULT_PRICING } from '../lib/pricing.js';
import { generationSettings } from '../lib/generation-settings.js';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const base = { apiModel: 'MiniMax-H3-Image', prompt: 'A portrait', aspectRatio: '9:16', resolution: '2K' };

test('the request body follows the H3-Image schema for generation and editing', () => {
  assert.deepEqual(minimaxImageBody({ ...base, count: 3 }), {
    model: 'MiniMax-H3-Image', prompt: 'A portrait', n: 3, area: '2K', aspect_ratio: '9:16', output_format: 'jpeg', response_format: 'url', output_compression: 95
  });
  const off = minimaxImageBody({ ...base, options: { promptEnhance: false, format: 'png' } });
  assert.equal(off.disable_prompt_enhanced, true);
  assert.equal('output_compression' in off, false);
  const edit = minimaxImageBody({ ...base, prompt: 'Put @image2 next to @image1', images: ['data:image/png;base64,AA=='], options: { promptEnhance: false } });
  assert.deepEqual(edit.images, [{ image_url: 'data:image/png;base64,AA==' }]);
  assert.equal(edit.prompt, 'Put Image 2 next to Image 1');
  assert.equal('disable_prompt_enhanced' in edit, false);
  assert.equal(minimaxImageBody({ ...base, aspectRatio: 'auto' }).aspect_ratio, 'auto');
  assert.equal(minimaxImageBody({ ...base, aspectRatio: 'auto', images: ['data:image/png;base64,AA=='], options: { promptEnhance: false } }).aspect_ratio, 'auto');
  for (const change of [{ count: 0 }, { count: 11 }, { resolution: '8K' }, { aspectRatio: '4:1' }, { aspectRatio: '301:300' }, { prompt: ' ' }, { prompt: 'a'.repeat(32001) },
    { apiModel: 'image-01' }, { aspectRatio: 'auto', options: { promptEnhance: false } }, { images: Array(17).fill('x') }, { options: { compression: 101 } }]) {
    assert.throws(() => minimaxImageBody({ ...base, ...change }), /MiniMax/);
  }
  assert.deepEqual(normalizeMiniMaxImageOptions({ format: 'gif', compression: '' }), { promptEnhance: true, format: 'jpeg', compression: 95 });
});

test('cost comes from the returned token usage at the published rates', () => {
  const usage = { input_tokens: 3174, input_tokens_details: { text_tokens: 3174, image_tokens: 0 }, output_tokens: 4080, output_tokens_details: { image_tokens: 4080 } };
  assert.ok(Math.abs(minimaxImageUsageCost(usage, 'MiniMax-H3-Image') - (3174 * 2.3 + 4080 * 3.8) / 1e6) < 1e-12);
  assert.ok(Math.abs(minimaxImageUsageCost(usage, 'MiniMax-H3-Image-Highspeed') - (3174 * 2.3 + 4080 * 7.6) / 1e6) < 1e-12);
  assert.ok(Number.isNaN(minimaxImageUsageCost(null, 'MiniMax-H3-Image')));
  assert.equal(minimaxImageErrorCode(200, ['1027']), 'minimaxImageModeration');
  assert.equal(minimaxImageErrorCode(422), 'minimaxImageModeration');
  assert.equal(minimaxImageErrorCode(402), 'minimaxImageBalance');
  assert.equal(minimaxImageErrorCode(429, ['1002']), 'minimaxImageRateLimit');
  assert.equal(minimaxImageErrorCode(401, ['1004']), 'minimaxImageKeyRejected');
  assert.equal(minimaxImageErrorCode(500), 'minimaxImageRequest');
});

function fakeFetch(response, calls) {
  return async (url, options = {}) => {
    calls.push({ url, options });
    if (url.startsWith('https://cdn.example/')) return { ok: true, arrayBuffer: async () => new TextEncoder().encode('image').buffer };
    return { ok: response.status < 400, status: response.status, text: async () => JSON.stringify(response.body) };
  };
}

test('editing sends references inline, keeps partial results and never forwards the key to downloads', async () => {
  const calls = [];
  const outputs = await generateMiniMaxImage({ ...base, apiKey: 'secret-key', count: 2, refPaths: ['data:image/PNG;base64,AAAA'],
    fetchImpl: fakeFetch({ status: 200, body: { output_format: 'png', data: [{ url: 'https://cdn.example/1.png' }, { error: { code: '1027', message: 'output image failed content safety check' } }],
      usage: { input_tokens: 100, input_tokens_details: { text_tokens: 40, image_tokens: 60 }, output_tokens: 1000, output_tokens_details: { image_tokens: 1000 } } } }, calls) });
  assert.equal(calls[0].url, 'https://api.minimax.io/v1/images/edits');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer secret-key');
  assert.deepEqual(JSON.parse(calls[0].options.body).images, [{ image_url: 'data:image/png;base64,AAAA' }]);
  assert.equal(calls[1].url, 'https://cdn.example/1.png');
  assert.equal(calls[1].options.headers, undefined);
  assert.equal(outputs.length, 1);
  assert.equal(outputs[0].mime, 'image/png');
  assert.ok(outputs.usageCost > 0);
  assert.match(outputs.partialErrors[0], /#2: output image failed content safety check \(1027\)/);
});

test('rejections become translatable errors without leaking the key', async () => {
  const run = (response) => generateMiniMaxImage({ ...base, apiKey: 'secret-key', fetchImpl: fakeFetch(response, []) });
  await assert.rejects(run({ status: 422, body: { type: 'error', error: { message: 'input prompt failed safety check secret-key (1026)' } } }),
    (error) => error.localizationCode === 'minimaxImageModeration' && !error.message.includes('secret-key'));
  await assert.rejects(run({ status: 200, body: { data: [{ error: { code: '1027', message: 'blocked' } }] } }), { localizationCode: 'minimaxImageModeration' });
  await assert.rejects(run({ status: 200, body: { data: [] } }), { localizationCode: 'minimaxImageEmpty' });
  await assert.rejects(run({ status: 402, body: { type: 'error', error: { message: 'insufficient balance (1008)' } } }), { localizationCode: 'minimaxImageBalance' });
  const calls = [];
  await generateMiniMaxImage({ ...base, apiKey: 'k', endpoint: 'https://api.minimax.io/', fetchImpl: fakeFetch({ status: 200, body: { data: [{ url: 'https://cdn.example/a.jpg' }] } }, calls) });
  assert.equal(calls[0].url, 'https://api.minimax.io/v1/images/generations');
  await assert.rejects(generateMiniMaxImage({ ...base, apiKey: '' }), { localizationCode: 'minimaxImageKey' });
});

test('both models are wired through Create, history, regeneration, pricing and both languages', () => {
  const models = IMAGE_MODELS.filter((model) => model.id.startsWith('minimax-h3-image'));
  assert.deepEqual(models.map((model) => [model.apiModel, model.provider, model.keyName, model.maxRefs, model.maxBatch]),
    [['MiniMax-H3-Image', 'minimax', 'minimax', 16, 10], ['MiniMax-H3-Image-Highspeed', 'minimax', 'minimax', 16, 10]]);
  for (const model of models) {
    assert.ok(model.aspectRatios.includes('9:16') && model.aspectRatios.includes('auto'));
    assert.ok(DEFAULT_PRICING.image[model.id]['2K'] > 0);
  }
  assert.deepEqual(generationSettings('image', { minimaxImage: { format: 'png' } }).request, { minimaxImage: { format: 'png' } });
  const server = read('server.js'), app = read('public/app.js'), html = read('public/index.html');
  assert.match(server, /case 'minimax':\s*return generateMiniMaxImage\(/);
  assert.match(server, /errors\.push\(\.\.\.\(r\.value\.partialErrors \|\| \[\]\)\)/);
  assert.match(server, /\.\.\.\(minimaxImage \? \{ minimaxImage \} : \{\}\)/);
  assert.match(server, /\.\.\.\(entry\.minimaxImage \? \{ minimaxImage: entry\.minimaxImage \} : \{\}\)/);
  assert.match(html, /id="minimaxImageOptions"/);
  assert.match(app, /minimaxImage: readMinimaxImageOptions\(\$\('#minimaxImageOptions'\)\)/);
  assert.equal(app.split('state.minimaxImage = entry.minimaxImage || {}').length - 1, 2);
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    const keys = [...new Set([...app.matchAll(/tr\('(minimaxImage\.[a-zA-Z]+|create\.aspect\.auto)'\)/g)].map((match) => match[1]))];
    assert.ok(keys.length >= 7);
    for (const key of [...keys, ...models.map((model) => `models.${model.id}.notes`)]) assert.ok(text.includes(`"${key}"`), `${locale}: ${key}`);
    for (const code of new Set([...read('lib/minimax-image.js').matchAll(/'(minimaxImage[A-Z][a-zA-Z]+)'/g)].map((match) => match[1]))) {
      assert.ok(text.includes(`"errors.${code}"`), `${locale}: errors.${code}`);
    }
  }
});
