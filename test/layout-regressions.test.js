import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
const rule = (selector) => {
  const match = new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(match, `missing rule ${selector}`);
  return match[1];
};

test('main can shrink beside the sidebar instead of pushing the page sideways', () => {
  assert.match(rule('main'), /min-width:\s*0/);
});

test('sticky search bars start at the scroller edge so rows never show above them', () => {
  assert.match(rule('.prompts-panel'), /padding:\s*0 12px/);
  assert.match(rule('.vocabulary-quick-panel'), /padding-top:\s*0/);
  assert.match(rule('.prompts-quick-tools'), /position:\s*sticky;\s*top:\s*0/);
  // The head grew by the 12px moved off the scroller, so the tools bar sits 12px lower.
  assert.match(rule('.vocabulary-quick-head'), /padding:\s*14px 0 10px/);
  assert.match(css, /\.vocabulary-quick-tools \{ position: sticky; top: 55px;/);
  assert.match(css, /\.vocabulary-quick-tools \{ grid-template-columns: 1fr; top: 55px; \}/);
});

test('phone and sidebar-width layouts wrap instead of overflowing', () => {
  assert.match(css, /@media \(max-width: 600px\) \{\s*\.mode-switch \{ display: flex; flex-wrap: wrap; width: 100%;/);
  assert.match(css, /\.hist-actions \{ max-width: none; width: 100%;/);
  assert.match(css, /@media \(min-width: 901px\) and \(max-width: 1280px\) \{\s*\.subtitler-project-panel \{ grid-template-columns: 1fr 1fr; \}/);
  assert.match(rule('.poser-capture-group'), /flex-wrap:\s*wrap/);
});

test('the quick prompt counter is translated', () => {
  const app = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /tr\('create\.prompts\.count', \{ visible: filtered\.length, total: visiblePromptTotal \}\)/);
  assert.doesNotMatch(app, /`\$\{filtered\.length\} de \$\{visiblePromptTotal\}`/);
  for (const locale of ['es', 'en']) {
    assert.match(fs.readFileSync(new URL(`../public/locales/${locale}.js`, import.meta.url), 'utf8'), /'create\.prompts\.count': '\{visible\} (?:de|of) \{total\}'/);
  }
});

test('short desktop windows compact the sidebar so the whole menu stays visible', () => {
  assert.match(css, /@media \(min-width: 901px\) and \(max-height: 980px\) \{[^}]*\.sidebar \{ padding: 14px 12px; gap: 12px; \}[\s\S]*?\.nav-btn \{ padding: 8px 14px; \}/);
  assert.match(css, /@media \(min-width: 901px\) and \(max-height: 820px\) \{[\s\S]*?\.nav-btn \{ padding: 6px 14px; font-size: 13px; \}[\s\S]*?\.pinned-card \{ padding: 8px 10px; \}/);
  assert.match(css, /@media \(min-width: 901px\) and \(max-height: 700px\) \{[\s\S]*?\.nav-btn \{ padding: 5px 14px; \}/);
  // Nav scrolling stays as the last resort for very short windows.
  assert.match(css, /\.sidebar > nav \{ min-height: 0; overflow-y: auto; \}/);
});
