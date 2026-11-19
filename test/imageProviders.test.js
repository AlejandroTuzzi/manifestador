import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';

import fs from 'node:fs';
import * as providers from '../lib/providers.js';
import { IMAGE_MODELS } from '../lib/models.js';
import { DEFAULT_PRICING } from '../lib/pricing.js';

const { generateSeedream } = providers;

const originalFetch = global.fetch;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

afterEach(() => {
  global.fetch = originalFetch;
});

describe('proveedores de edición de imagen', () => {
  test('Seedream 5 Pro usa resolución nativa y conserva la proporción en el prompt', async () => {
    let requestBody;
    global.fetch = async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return jsonResponse({ data: [{ b64_json: Buffer.from('seedream-pro').toString('base64') }] });
    };

    const outputs = await generateSeedream({
      apiKey: 'ark-test',
      apiModel: 'dola-seedream-5-0-pro-260628',
      endpoint: 'https://ark.example/api/v3',
      prompt: 'A cinematic portrait',
      preface: '',
      refPaths: [],
      aspectRatio: '9:16',
      resolution: '2K',
      nativeResolutionLevels: true
    });

    assert.equal(requestBody.size, '2K');
    assert.match(requestBody.prompt, /9:16 aspect ratio/);
    assert.equal(requestBody.output_format, 'png');
    assert.equal(outputs[0].buffer.toString(), 'seedream-pro');
  });

  test('WaveSpeed and FireRed are gone from the catalog, settings, code and both languages', () => {
    assert.equal(IMAGE_MODELS.some((model) => model.provider === 'wavespeed' || /firered/i.test(model.id)), false);
    assert.equal('generateFireRed' in providers, false);
    assert.equal(Object.keys(DEFAULT_PRICING.image).some((id) => /firered/i.test(id)), false);
    for (const file of ['server.js', 'public/app.js', 'public/index.html', 'public/model-families.js', 'lib/providers.js', 'public/locales/es.js', 'public/locales/en.js']) {
      assert.doesNotMatch(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), /wavespeed|firered/i, file);
    }
  });
});
