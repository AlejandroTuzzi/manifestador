import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('failed queue jobs offer the full error message with links and copy', () => {
  const app = read('public/app.js'), html = read('public/index.html');
  assert.match(app, /job\.status === 'error' && job\.error \? `<button class="mini-btn" data-job-act="error">/);
  assert.match(app, /dataset\.jobAct === 'error' && job\?\.error\) openErrorDetail\(/);
  assert.match(app, /function linkifiedText\(text\)/);
  for (const id of ['errorDetailModal', 'errorDetailText', 'errorDetailCopy', 'errorDetailClose', 'errorDetailDone']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(read('public/style.css'), /\.error-detail-text \{[\s\S]*?white-space: pre-wrap;/);
  for (const locale of ['es', 'en']) {
    const text = read(`public/locales/${locale}.js`);
    for (const key of ['errorDetails', 'errorTitle', 'errorCopy', 'errorCopied']) assert.equal(text.split(`'create.queue.${key}'`).length - 1, 1, `${locale}: ${key}`);
  }
});
