/* Manifestador — frontend · vistas, features y arranque.
   Requiere app-core.js cargado antes (estado y helpers compartidos). */

// ---------------------------------------------------------------------------
// navegación
// ---------------------------------------------------------------------------

$$('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.nav-btn').forEach((b) => b.classList.toggle('active', b === btn));
    const view = btn.dataset.view;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    if (view === 'assets') refreshAssets();
    if (view === 'projects') renderProjects();
    if (view === 'characters') renderCharacters();
    if (view === 'series') renderSeries();
    if (view === 'subtitler') {
      const ready = (state.assets.video || []).length ? Promise.resolve() : refreshAssets().catch(() => undefined);
      ready.then(renderSubtitler);
    }
    if (view === 'elements') renderElements();
    if (view === 'poser') window.poserEnter?.();
    if (view === 'prompts') renderPromptLibrary();
    if (view === 'vocabulary') renderVocabularyLibrary();
    if (view === 'snippets') renderSnippetLibrary();
    if (view === 'costs') loadCosts();
  });
});

function goToCreate() {
  $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === 'create'));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-create'));
}

// ---------------------------------------------------------------------------
// modo imagen / audio
// ---------------------------------------------------------------------------

function setMode(mode) {
  state.mode = mode;
  $('#btnQuickHistory').hidden = !['image', 'video', 'audio'].includes(mode);
  window.closeQuickHistory?.();
  $('#referenceTagsControl').hidden = mode !== 'image' && mode !== 'video';
  $('#referenceTagsEnabled').checked = state.referenceTagsEnabled === true;
  $('#btnDistinctive').hidden = mode !== 'image' && mode !== 'video';
  $('#btnCamera').hidden = !['image', 'video', 'comfyui'].includes(mode);
  $('#modeImage').classList.toggle('active', mode === 'image');
  $('#modeVideo').classList.toggle('active', mode === 'video');
  $('#modeAudio').classList.toggle('active', mode === 'audio');
  $('#modeMusic').classList.toggle('active', mode === 'music');
  $('#modeComfyUI').classList.toggle('active', mode === 'comfyui');
  $('#imageControls').hidden = mode !== 'image';
  $('#videoControls').hidden = mode !== 'video';
  $('#audioControls').hidden = mode !== 'audio';
  $('#musicControls').hidden = mode !== 'music';
  $('#comfyuiControls').hidden = mode !== 'comfyui';
  const audioModel = (state.audioModels || []).find((model) => model.id === state.audioModelId);
  $('#tagPalette').hidden = mode !== 'audio' || audioModel?.supportsAudioTags === false;
  // el armador de tomas es propio del video
  $('#btnShotList').hidden = mode !== 'video';
  if (mode !== 'video') $('#shotListPanel').hidden = true;
  $('.editor-wrap').classList.toggle('tags-on', mode === 'image' || (mode === 'audio' && audioModel?.supportsAudioTags !== false) || mode === 'video');
  $('#promptBox').placeholder = mode === 'audio'
    ? (audioModel?.supportsAudioTags === false
      ? tr('create.placeholder.audioStable', {}, 'Escribí el texto a locutar… Multilingual v2 prioriza una narración estable')
      : tr('create.placeholder.audio', {}, 'Escribí el texto a locutar… usá [risas] o [whispers] para expresiones'))
    : mode === 'video'
    ? tr('create.placeholder.video', {}, 'Describí la escena en movimiento: acción, cámara, ambiente…')
    : mode === 'music'
    ? (state.music.customMode
      ? tr('create.placeholder.musicLyrics', {}, 'Escribí la LETRA de la canción (versos, estribillo)…')
      : tr('create.placeholder.musicSimple', {}, 'Describí la canción: género, ánimo, instrumentos, tema…'))
    : mode === 'comfyui'
    ? tr('create.placeholder.comfyui', {}, 'Escribí el prompt que va a recibir tu workflow de ComfyUI…')
    : tr('create.placeholder.image', {}, 'Escribí lo que querés manifestar…');
  const generateAction = mode === 'audio'
    ? [IC('mic'), tr('create.generate.audio', {}, 'Dar voz')]
    : mode === 'video'
      ? [IC('film'), tr('create.generate.video', {}, 'Manifestar video')]
      : mode === 'music'
        ? [IC('music'), tr('create.generate.music', {}, 'Componer')]
        : mode === 'comfyui'
          ? [IC('layers'), tr('create.generate.comfyui', {}, 'Manifestar (ComfyUI)')]
          : [IC('spark'), tr('create.generate.image', {}, 'Manifestar')];
  $('#btnGenerate').innerHTML = `${generateAction[0]} ${esc(generateAction[1])}`;
  if (mode === 'audio' && state.voices === null) loadVoices(false);
  if (mode === 'audio') renderAudioModelSelect();
  if (mode === 'video') renderVideoControls();
  if (mode === 'music') renderMusicControls();
  if (mode === 'image') renderRefs();
  if (mode === 'comfyui') { renderComfyControls(); refreshComfySlots(); }
  renderHighlight();
  updateEstimate();
}

$('#modeImage').addEventListener('click', () => setMode('image'));
$('#modeVideo').addEventListener('click', () => setMode('video'));
$('#modeAudio').addEventListener('click', () => setMode('audio'));
$('#modeMusic').addEventListener('click', () => setMode('music'));
$('#modeComfyUI').addEventListener('click', () => setMode('comfyui'));

// ---------------------------------------------------------------------------
// controles de música (Suno)
// ---------------------------------------------------------------------------

function renderMusicControls() {
  const m = state.musicModel;
  if (!m) return;
  chipRow($('#musicModelChips'), m.versions, state.music.version, (v) => { state.music.version = v; renderMusicControls(); });
  $('#musicCustom').checked = state.music.customMode;
  $('#musicInstrumental').checked = state.music.instrumental;
  $('#musicStyle').value = state.music.style;
  $('#musicTitle').value = state.music.title;
  // en modo simple no hay estilo/título; en instrumental no hay letra en la caja
  $('#musicStyleRow').hidden = !state.music.customMode;
  $('#musicTitleRow').hidden = !state.music.customMode;
  $('#musicHint').textContent = state.music.customMode
    ? (state.music.instrumental ? tr('create.music.hintInstrumental') : tr('create.music.hintCustom'))
    : tr('create.music.hintSimple');
  $('#promptBox').placeholder = state.music.customMode
    ? tr('create.placeholder.musicLyrics')
    : tr('create.placeholder.musicSimple');
}

$('#musicCustom').addEventListener('change', (e) => { state.music.customMode = e.target.checked; renderMusicControls(); updateEstimate(); });
$('#musicInstrumental').addEventListener('change', (e) => { state.music.instrumental = e.target.checked; renderMusicControls(); });
$('#musicStyle').addEventListener('input', (e) => { state.music.style = e.target.value; });
$('#musicTitle').addEventListener('input', (e) => { state.music.title = e.target.value; });

// ---------------------------------------------------------------------------
// controles de ComfyUI (puente a un workflow externo)
// ---------------------------------------------------------------------------

const COMFY_ASPECT_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
const COMFY_RESOLUTIONS = ['1K', '2K', '4K'];
const COMFY_REF_SLOTS = {
  reference: { strip: '#comfyRefReference', titleKey: 'create.comfy.chooseReference' },
  poseControlNet: { strip: '#comfyRefPoseControlNet', titleKey: 'create.comfy.choosePose' },
  poseIpAdapter: { strip: '#comfyRefPoseIpAdapter', titleKey: 'create.comfy.chooseFace' }
};
const COMFY_SLOT_LABEL_KEYS = {
  prompt: 'create.comfy.slot.prompt', reference: 'create.comfy.slot.reference', poseControlNet: 'create.comfy.slot.pose', poseIpAdapter: 'create.comfy.slot.face',
  resolution: 'create.comfy.slot.resolution', outputImage: 'create.comfy.slot.imageOutput', outputVideo: 'create.comfy.slot.videoOutput', outputAudio: 'create.comfy.slot.audioOutput',
  customValues: 'create.comfy.slot.customValues'
};
const comfySlotLabel = (slot) => COMFY_SLOT_LABEL_KEYS[slot] ? tr(COMFY_SLOT_LABEL_KEYS[slot]) : slot;

function renderComfyControls() {
  if (state.comfyuiWorkflows.length && !state.comfyuiWorkflows.some((w) => w.id === state.comfyui.workflowId)) {
    state.comfyui.workflowId = state.comfyuiWorkflows[0].id;
  }
  $('#comfyLoopToggle').checked = state.comfyui.loop;
  chipRow($('#comfyWorkflowChips'), state.comfyuiWorkflows.map((w) => w.id), state.comfyui.workflowId,
    (id) => { state.comfyui.workflowId = id; renderComfyControls(); refreshComfySlots(); },
    (id) => state.comfyuiWorkflows.find((w) => w.id === id)?.name || id);
  const current = state.comfyuiWorkflows.find((w) => w.id === state.comfyui.workflowId);
  $('#comfyWorkflowDesc').textContent = current?.description || '';
  $('#comfyWorkflowEmpty').hidden = Boolean(state.comfyuiWorkflows.length);
  chipRow($('#comfyArChips'), COMFY_ASPECT_RATIOS, state.comfyui.aspectRatio,
    (v) => { state.comfyui.aspectRatio = v; renderComfyControls(); });
  chipRow($('#comfyResChips'), COMFY_RESOLUTIONS, state.comfyui.resolution,
    (v) => { state.comfyui.resolution = v; renderComfyControls(); });
  for (const slot of Object.keys(COMFY_REF_SLOTS)) renderComfyRefSlot(slot);
  $('#comfyReqReference').hidden = !current?.requiredRefs?.reference;
  $('#comfyReqPoseControlNet').hidden = !current?.requiredRefs?.poseControlNet;
  $('#comfyReqPoseIpAdapter').hidden = !current?.requiredRefs?.poseIpAdapter;
  renderComfyCustomValues();
  renderComfySlotsHint();
}

function missingComfyRequiredRefs() {
  const wf = state.comfyuiWorkflows.find((w) => w.id === state.comfyui.workflowId);
  return Object.entries(wf?.requiredRefs || {})
    .filter(([slot, required]) => required && !state.comfyui.refs[slot])
    .map(([slot]) => comfySlotLabel(slot));
}

const COMFY_CV_MODES = [['fixed', 'create.comfy.mode.fixed'], ['increment', 'create.comfy.mode.increment'], ['random', 'create.comfy.mode.random']];

function renderComfyCustomValues() {
  const box = $('#comfyCustomValuesRow');
  const wf = state.comfyuiWorkflows.find((w) => w.id === state.comfyui.workflowId);
  const enabled = (wf?.customValues || []).map((cv, i) => ({ ...cv, i })).filter((cv) => cv.enabled);
  if (!enabled.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = enabled.map((cv) => {
    const st = state.comfyui.customValues[cv.i] || (state.comfyui.customValues[cv.i] = { mode: 'fixed', value: '' });
    return `<div class="comfy-cv-item">
      <label>${esc(cv.label || tr('create.comfy.value', { number: cv.i + 1 }))}</label>
      <input type="number" class="text-input" step="any" data-cv-value="${cv.i}" value="${esc(st.value)}" placeholder="0">
      <div class="chips comfy-cv-mode" data-cv-mode-group="${cv.i}">
        ${COMFY_CV_MODES.map(([mode, labelKey]) => `<button type="button" class="chip${st.mode === mode ? ' active' : ''}" data-mode="${mode}">${esc(tr(labelKey))}</button>`).join('')}
      </div>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-cv-value]').forEach((inp) => {
    inp.addEventListener('input', () => { state.comfyui.customValues[inp.dataset.cvValue].value = inp.value; });
  });
  box.querySelectorAll('[data-cv-mode-group]').forEach((group) => {
    const idx = group.dataset.cvModeGroup;
    group.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.comfyui.customValues[idx].mode = btn.dataset.mode;
        group.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
  });
}

// Resuelve fijo/autoincremental/random a un número final por slot activo,
// justo antes de encolar. Random: entero entre 1 y el valor escrito (tope
// inclusive). Autoincremental: se manda el valor actual y se suma 1 después
// de encolar, para la próxima generación.
function resolveComfyCustomValues() {
  const wf = state.comfyuiWorkflows.find((w) => w.id === state.comfyui.workflowId);
  const values = {};
  const postIncrement = [];
  (wf?.customValues || []).forEach((cv, i) => {
    if (!cv.enabled) return;
    const st = state.comfyui.customValues[i];
    if (!st || st.value === '' || st.value === undefined) return;
    const typed = Number(st.value);
    if (!Number.isFinite(typed)) return;
    if (st.mode === 'random') {
      const bound = Math.max(1, Math.floor(typed));
      values[i] = Math.floor(Math.random() * bound) + 1;
    } else {
      values[i] = typed;
      if (st.mode === 'increment') postIncrement.push(i);
    }
  });
  return { values, postIncrement };
}

function applyComfyPostIncrement(postIncrement) {
  if (!postIncrement?.length) return;
  for (const i of postIncrement) {
    const st = state.comfyui.customValues[i];
    st.value = String((Number(st.value) || 0) + 1);
  }
  renderComfyCustomValues();
}

// Arma el body de una generación ComfyUI a partir del estado actual de la
// pestaña (no depende de state.mode) — lo usan tanto el botón "Manifestar"
// como la generación ininterrumpida, para no duplicar la lógica.
function buildComfyGenerationBody(prompt) {
  const comfyResolved = resolveComfyCustomValues();
  const body = {
    workflowId: state.comfyui.workflowId, prompt,
    aspectRatio: state.comfyui.aspectRatio, resolution: state.comfyui.resolution,
    refs: { ...state.comfyui.refs }, customValues: comfyResolved.values,
    genId: `comfyui-${Date.now()}-${Math.random().toString(16).slice(2)}`
  };
  return { body, postIncrement: comfyResolved.postIncrement };
}

function comfyJobLabel() {
  return `ComfyUI · ${state.comfyuiWorkflows.find((w) => w.id === state.comfyui.workflowId)?.name || 'workflow'} · ${state.comfyui.aspectRatio} · ${state.comfyui.resolution}`;
}

// Encola la siguiente vuelta de la generación ininterrumpida, con el mismo
// prompt de la vuelta anterior. Se llama sola cuando termina cada job
// marcado comfyLoop, mientras state.comfyui.loop siga activo.
function queueComfyLoopJob(prompt) {
  const { body, postIncrement } = buildComfyGenerationBody(prompt);
  applyComfyPostIncrement(postIncrement);
  const job = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    status: 'queued', prompt, createdAt: Date.now(),
    label: `${comfyJobLabel()} · ininterrumpida`,
    path: '/api/generate/comfyui', body,
    comfyLoop: true, loopPrompt: prompt
  };
  state.generationJobs.unshift(job);
  renderGenerationQueue();
  pumpGenerationQueue();
}

$('#comfyLoopToggle').addEventListener('change', (e) => {
  state.comfyui.loop = e.target.checked;
  if (!state.comfyui.loop) toast(tr('create.comfy.disabled'));
});

function renderComfyRefSlot(slot) {
  const el = $(COMFY_REF_SLOTS[slot].strip);
  const key = state.comfyui.refs[slot];
  el.innerHTML = '';
  if (key) {
    const d = document.createElement('div');
    d.className = 'ref-thumb ref-image';
    d.innerHTML = `<img src="${fileUrl(key)}" alt=""><button class="rm" title="Quitar">×</button>`;
    d.querySelector('img').addEventListener('click', () => openLightbox(key, null, {
      refRemover: () => { state.comfyui.refs[slot] = null; renderComfyRefSlot(slot); return true; }
    }));
    d.querySelector('.rm').addEventListener('click', () => { state.comfyui.refs[slot] = null; renderComfyRefSlot(slot); });
    el.appendChild(d);
  } else {
    const add = document.createElement('button');
    add.className = 'ref-add';
    add.textContent = '+';
    add.title = tr('create.comfy.addImage');
    add.addEventListener('click', () => openComfyPicker(slot));
    el.appendChild(add);
  }
}

function openComfyPicker(slot) {
  state.comfyPickerSlot = slot;
  openPicker(null);
  $('#pickerTitle').textContent = tr(COMFY_REF_SLOTS[slot].titleKey);
}

function renderComfySlotsHint() {
  const hint = $('#comfySlotsHint');
  if (!state.comfyui.workflowId) { hint.textContent = tr('create.comfy.chooseWorkflow'); return; }
  const slots = state.comfyui.slots;
  if (!slots) { hint.textContent = tr('create.comfy.readFailed'); return; }
  const found = Object.entries(slots).filter(([, n]) => n > 0).map(([k]) => comfySlotLabel(k));
  hint.textContent = found.length ? tr('create.comfy.nodes', { nodes: found.join(', ') }) : tr('create.comfy.noNodes');
}

async function refreshComfySlots() {
  if (!state.comfyui.workflowId) { state.comfyui.slots = null; renderComfySlotsHint(); return; }
  try {
    const r = await api(`/api/comfyui/scan?id=${encodeURIComponent(state.comfyui.workflowId)}`, { task: false });
    state.comfyui.slots = r.slots;
  } catch {
    state.comfyui.slots = null;
  }
  renderComfySlotsHint();
}

// --- biblioteca de workflows (Configuración → ComfyUI) ---

function renderComfyWorkflowsList() {
  const box = $('#comfyWorkflowsList');
  if (!state.comfyuiWorkflows.length) {
    box.innerHTML = `<div class="empty-note">${esc(tr('config.comfy.none'))}</div>`;
    return;
  }
  box.innerHTML = state.comfyuiWorkflows.map((wf) => `<div class="comfy-wf-item" data-id="${esc(wf.id)}">
    <div class="comfy-wf-main">
      <strong>${esc(wf.name)}</strong>
      ${wf.description ? `<span class="hint">${esc(wf.description)}</span>` : ''}
      <span class="hint">${esc(wf.path)}</span>
      <span class="hint comfy-wf-slots"></span>
    </div>
    <div class="comfy-wf-actions">
      <button type="button" class="mini-btn" data-act="scan">${esc(tr('config.comfy.detectNodes'))}</button>
      <button type="button" class="mini-btn" data-act="edit">${esc(tr('common.edit'))}</button>
      <button type="button" class="mini-btn danger" data-act="delete">${esc(tr('common.delete'))}</button>
    </div>
  </div>`).join('');
  box.querySelectorAll('.comfy-wf-item').forEach((row) => {
    const id = row.dataset.id;
    const wf = state.comfyuiWorkflows.find((w) => w.id === id);
    row.querySelector('[data-act="scan"]').addEventListener('click', async () => {
      const slotsEl = row.querySelector('.comfy-wf-slots');
      slotsEl.textContent = tr('config.comfy.scanning');
      try {
        const r = await api(`/api/comfyui/scan?id=${encodeURIComponent(id)}`, { task: false });
        const found = Object.entries(r.slots).filter(([, n]) => n > 0).map(([k]) => comfySlotLabel(k));
        slotsEl.textContent = found.length ? tr('config.comfy.nodesFound', { nodes: found.join(', ') }) : tr('config.comfy.noTuzziNodes');
      } catch (e) {
        slotsEl.textContent = `Error: ${e.message}`;
      }
    });
    row.querySelector('[data-act="edit"]').addEventListener('click', () => openComfyWorkflowForm(wf));
    row.querySelector('[data-act="delete"]').addEventListener('click', async () => {
      if (!confirm(tr('config.comfy.deleteConfirm', { name: wf.name }))) return;
      await api(`/api/comfyui/workflows/${wf.id}`, { method: 'DELETE' });
      state.comfyuiWorkflows = state.comfyuiWorkflows.filter((x) => x.id !== wf.id);
      renderComfyWorkflowsList();
      if (state.comfyui.workflowId === wf.id) { state.comfyui.workflowId = ''; renderComfyControls(); }
    });
  });
}

let comfyWorkflowEditingId = null;

function renderComfyWorkflowCvForm(customValues = []) {
  const box = $('#comfyWorkflowCvRows');
  box.innerHTML = Array.from({ length: 5 }, (_, i) => {
    const cv = customValues[i] || {};
    return `<label class="comfy-cv-form-row">
      <input type="checkbox" data-cv-enabled="${i}" ${cv.enabled ? 'checked' : ''}>
      <input type="text" class="text-input" data-cv-label="${i}" maxlength="60" placeholder="${esc(tr('config.comfy.customValuePlaceholder'))}" value="${esc(cv.label || '')}" ${cv.enabled ? '' : 'disabled'}>
    </label>`;
  }).join('');
  box.querySelectorAll('[data-cv-enabled]').forEach((chk) => {
    chk.addEventListener('change', () => {
      box.querySelector(`[data-cv-label="${chk.dataset.cvEnabled}"]`).disabled = !chk.checked;
    });
  });
}

function readComfyWorkflowCvForm() {
  const box = $('#comfyWorkflowCvRows');
  return Array.from({ length: 5 }, (_, i) => ({
    enabled: box.querySelector(`[data-cv-enabled="${i}"]`).checked,
    label: box.querySelector(`[data-cv-label="${i}"]`).value.trim()
  }));
}

function openComfyWorkflowForm(wf = null) {
  comfyWorkflowEditingId = wf?.id || null;
  $('#comfyWorkflowFormName').value = wf?.name || '';
  $('#comfyWorkflowFormDesc').value = wf?.description || '';
  $('#comfyWorkflowFormPath').value = wf?.path || '';
  renderComfyWorkflowCvForm(wf?.customValues || []);
  $('#comfyWorkflowReqReference').checked = Boolean(wf?.requiredRefs?.reference);
  $('#comfyWorkflowReqPoseControlNet').checked = Boolean(wf?.requiredRefs?.poseControlNet);
  $('#comfyWorkflowReqPoseIpAdapter').checked = Boolean(wf?.requiredRefs?.poseIpAdapter);
  $('#comfyWorkflowFormRow').hidden = false;
  $('#comfyWorkflowCvFormRow').hidden = false;
  $('#comfyWorkflowReqRefsRow').hidden = false;
  $('#comfyWorkflowFormActions').hidden = false;
  $('#comfyWorkflowFormName').focus();
}
function closeComfyWorkflowForm() {
  comfyWorkflowEditingId = null;
  $('#comfyWorkflowFormRow').hidden = true;
  $('#comfyWorkflowCvFormRow').hidden = true;
  $('#comfyWorkflowReqRefsRow').hidden = true;
  $('#comfyWorkflowFormActions').hidden = true;
}
$('#btnAddComfyWorkflow').addEventListener('click', () => openComfyWorkflowForm());
$('#comfyWorkflowFormCancel').addEventListener('click', closeComfyWorkflowForm);
$('#comfyWorkflowFormSave').addEventListener('click', async () => {
  const name = $('#comfyWorkflowFormName').value.trim();
  const description = $('#comfyWorkflowFormDesc').value.trim();
  const path = $('#comfyWorkflowFormPath').value.trim();
  if (!path) return toast(tr('config.comfy.pathMissing'), 'err');
  try {
    const body = {
      name, description, path, customValues: readComfyWorkflowCvForm(),
      requiredRefs: {
        reference: $('#comfyWorkflowReqReference').checked,
        poseControlNet: $('#comfyWorkflowReqPoseControlNet').checked,
        poseIpAdapter: $('#comfyWorkflowReqPoseIpAdapter').checked
      }
    };
    const saved = comfyWorkflowEditingId
      ? await api(`/api/comfyui/workflows/${comfyWorkflowEditingId}`, { method: 'PUT', body })
      : await api('/api/comfyui/workflows', { method: 'POST', body });
    state.comfyuiWorkflows = comfyWorkflowEditingId
      ? state.comfyuiWorkflows.map((w) => (w.id === saved.id ? saved : w))
      : [saved, ...state.comfyuiWorkflows];
    closeComfyWorkflowForm();
    renderComfyWorkflowsList();
    renderComfyControls();
    toast(tr('config.comfy.saved'));
  } catch (e) {
    toast(e.message, 'err');
  }
});

// ---------------------------------------------------------------------------
// resaltado de corchetes (modo audio)
// ---------------------------------------------------------------------------

const promptBox = $('#promptBox');
const highlighter = $('#highlighter');

function highlightReferenceMentions(text, mentions) {
  const values = [...new Set(mentions.map((value) => String(value || '').trim()).filter(Boolean))]
    .sort((left, right) => right.length - left.length);
  if (!values.length) return esc(text);
  const pattern = values.map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const matcher = new RegExp(`(${pattern})`, 'giu');
  const wanted = new Set(values.map((value) => value.toLocaleLowerCase(i18n.localeTag())));
  return text.split(matcher).map((part) => wanted.has(part.toLocaleLowerCase(i18n.localeTag()))
    ? `<span class="tag">${esc(part)}</span>`
    : esc(part)).join('');
}

function updateCharCount() {
  const el = $('#promptCharCount');
  if (!el) return;
  const n = promptBox.value.length;
  const count = i18n?.formatNumber(n) ?? n.toLocaleString(document.documentElement.lang || 'es-AR');
  el.textContent = tr(n === 1 ? 'create.characters.one' : 'create.characters.many', { count }, `${count} ${n === 1 ? 'carácter' : 'caracteres'}`);
}

function renderHighlight() {
  const text = promptBox.value;
  updateCharCount();
  if (state.mode === 'audio') {
    highlighter.innerHTML = esc(text).replace(/\[([^\]\n]{1,60})\]/g, '<span class="tag">[$1]</span>') + '\n';
  } else if (state.mode === 'image') {
    const mentions = state.refs.map((ref, index) => {
      const label = state.referenceTagsEnabled ? normalizeReferenceLabel(ref.label) : '';
      return label ? `@${label}` : `@image${index + 1}`;
    });
    highlighter.innerHTML = highlightReferenceMentions(text, mentions) + '\n';
  } else if (state.mode === 'video' && videoModeAllowsMultimedia()) {
    const pattern = currentVideoModel()?.provider === 'omni'
      ? /\b(?:image|video) \d+\b/gi
      : /@(image|video|audio)\d+/gi;
    highlighter.innerHTML = esc(text).replace(pattern, '<span class="tag">$&</span>') + '\n';
  } else if (state.mode === 'video') {
    highlighter.innerHTML = esc(text) + '\n';
  } else {
    return;
  }
  highlighter.scrollTop = promptBox.scrollTop;
}

promptBox.addEventListener('input', () => { renderHighlight(); if (state.mode === 'audio') updateEstimate(); });
promptBox.addEventListener('scroll', () => { highlighter.scrollTop = promptBox.scrollTop; });
new ResizeObserver(() => {
  highlighter.style.height = promptBox.offsetHeight + 'px';
}).observe(promptBox);

function insertAtCursor(text) {
  const start = promptBox.selectionStart ?? promptBox.value.length;
  promptBox.setRangeText(text, start, promptBox.selectionEnd ?? start, 'end');
  promptBox.focus();
  renderHighlight();
}

function renderTagPalette() {
  const custom = state.config?.customAudioTags || [];
  const tags = [...AUDIO_TAGS, ...custom.filter((tag) => !AUDIO_TAGS.some((base) => base.toLowerCase() === tag.toLowerCase()))];
  $('#tagPalette').innerHTML = tags
    .map((t) => custom.includes(t)
      ? `<span class="tag-chip custom"><button data-tag="${esc(t)}" title="${esc(tr('create.audio.insertExpression'))}">[${esc(t)}]</button><button class="tag-remove" data-remove-tag="${esc(t)}" title="${esc(tr('create.audio.deleteExpression'))}">×</button></span>`
      : `<button class="tag-chip" data-tag="${esc(t)}" title="${esc(tr('create.audio.nativeExpression'))}">[${esc(t)}]</button>`)
    .join('') + `<button class="tag-chip" data-tag="__custom">${esc(tr('create.audio.custom'))}</button>`;
  $$('#tagPalette [data-tag]').forEach((b) => {
    b.addEventListener('click', async () => {
      let tag = b.dataset.tag;
      if (tag === '__custom') {
        tag = window.prompt(tr('create.audio.customPrompt'), '');
        if (!tag) return;
        tag = cleanAudioTag(tag);
        if (!tag) return;
        await saveCustomAudioTag(tag);
      }
      insertAtCursor(`[${tag}] `);
    });
  });
  $$('#tagPalette [data-remove-tag]').forEach((b) => {
    b.addEventListener('click', () => removeCustomAudioTag(b.dataset.removeTag));
  });
}

async function copyPrompt(text) {
  if (!text) return toast(tr('clipboard.promptMissing', {}, 'Este asset no tiene un prompt guardado'), 'err');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
    document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
  }
  toast(tr('clipboard.promptCopied', {}, 'Prompt copiado'));
}

function assetInfo(key) {
  for (const zone of Object.values(state.assets)) {
    const found = zone.find((item) => item.key === key);
    if (found) return found;
  }
  const entry = state.history.find((item) => (item.outputs || []).includes(key));
  return entry ? { prompt: entry.prompt } : null;
}

function showLogin() {
  $('#loginModal').hidden = false;
  setTimeout(() => $('#loginPassword').focus(), 0);
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const error = $('#loginError');
  error.textContent = '';
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: $('#loginPassword').value })
    });
    const body = await res.json();
    const localizedError = i18n.errorMessage(body);
    if (!res.ok) throw new Error(localizedError || tr('login.failed', {}, 'No se pudo acceder'));
    $('#loginModal').hidden = true;
    $('#loginPassword').value = '';
    await init();
  } catch (err) { error.textContent = err.message; }
});

function cleanAudioTag(tag) {
  return String(tag || '').trim().replace(/^\[+|\]+$/g, '').trim().slice(0, 60);
}

async function saveCustomAudioTag(tag) {
  const current = state.config.customAudioTags || [];
  if (AUDIO_TAGS.some((x) => x.toLowerCase() === tag.toLowerCase())
    || current.some((x) => x.toLowerCase() === tag.toLowerCase())) return;
  const customAudioTags = [...current, tag];
  try {
    state.config = await api('/api/config', { method: 'PUT', body: { customAudioTags } });
    renderTagPalette();
    renderConfigAudioTags();
    toast(tr('create.audio.added', { tag }));
  } catch (e) {
    toast(tr('create.audio.saveFailed', { error: e.message }), 'err');
  }
}

async function removeCustomAudioTag(tag) {
  const customAudioTags = (state.config.customAudioTags || []).filter((x) => x !== tag);
  try {
    state.config = await api('/api/config', { method: 'PUT', body: { customAudioTags } });
    renderTagPalette();
    renderConfigAudioTags();
    toast(tr('create.audio.removed', { tag }));
  } catch (e) {
    toast(e.message, 'err');
  }
}

function renderConfigAudioTags() {
  const box = $('#configAudioTags');
  if (!box || !state.config) return;
  const custom = state.config.customAudioTags || [];
  box.innerHTML = AUDIO_TAGS.map((tag) => `<span class="manager-tag native" title="${esc(tr('config.audioExpressions.native'))}">[${esc(tag)}]</span>`).join('')
    + custom.map((tag) => `<span class="manager-tag custom">[${esc(tag)}]<button type="button" data-config-remove="${esc(tag)}" title="${esc(tr('common.delete'))}">×</button></span>`).join('');
  box.querySelectorAll('[data-config-remove]').forEach((button) => {
    button.addEventListener('click', () => removeCustomAudioTag(button.dataset.configRemove));
  });
}

async function addAudioTagFromConfig() {
  const input = $('#newAudioTag');
  const tag = cleanAudioTag(input.value);
  if (!tag) return;
  await saveCustomAudioTag(tag);
  input.value = '';
  input.focus();
}

$('#btnAddAudioTag').addEventListener('click', addAudioTagFromConfig);
$('#newAudioTag').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); addAudioTagFromConfig(); }
});

// ---------------------------------------------------------------------------
// traducción
// ---------------------------------------------------------------------------

async function translate(target) {
  const text = promptBox.value.trim();
  if (!text) return toast(tr('create.translate.empty'), 'err');
  const btn = target === 'en' ? $('#btnToEn') : $('#btnToEs');
  btn.disabled = true;
  const prev = btn.textContent;
  btn.textContent = '…';
  try {
    const { text: out } = await api('/api/translate', { method: 'POST', body: { text, target } });
    promptBox.value = out;
    renderHighlight();
    toast(tr(target === 'en' ? 'create.translate.englishDone' : 'create.translate.spanishDone'));
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = prev;
  }
}

$('#btnToEn').addEventListener('click', () => translate('en'));
$('#btnToEs').addEventListener('click', () => translate('es'));

// ---------------------------------------------------------------------------
// controles de imagen
// ---------------------------------------------------------------------------

document.addEventListener('pointerdown', event => {
  document.querySelectorAll('.model-family[open]').forEach(menu => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll('.model-family[open]').forEach(menu => {
    menu.open = false;
    if (menu.contains(document.activeElement)) menu.querySelector('summary').focus();
  });
});

function sortedResolutions(values) {
  const rank = value => {
    const text = String(value).trim();
    const match = /^(\d+(?:\.\d+)?)\s*([pk])?$/i.exec(text);
    if (match) return Number(match[1]) * (match[2]?.toLowerCase() === 'k' ? 1024 : 1);
    const dimensions = /^(\d+)\s*[x×]\s*(\d+)$/i.exec(text);
    return dimensions ? Math.min(Number(dimensions[1]), Number(dimensions[2])) : Infinity;
  };
  return [...values].sort((a, b) => rank(a) - rank(b));
}

function chipRow(container, values, active, onPick, labelFn = (v) => v) {
  const models = container.id === 'modelChips' ? state.models : container.id === 'videoModelChips' ? state.videoModels : container.id === 'audioModelChips' ? state.audioModels : container.id === 'musicModelChips' ? values.map(id => ({ id, name: id.replaceAll('_', '.'), provider: 'suno' })) : null;
  if (models) {
    const opened = new Map([...container.querySelectorAll('details')].map(node => [node.dataset.family, node.open]));
    container.innerHTML = '';
    container.classList.add('model-families');
    for (const family of ManifestadorModelFamilies(models)) {
      const details = document.createElement('details');
      details.className = 'model-family'; details.dataset.family = family.name;
      const selected = family.models.find(model => model.id === active);
      // Same model from several providers: name each provider so the choices are distinguishable.
      const vendor = model => ManifestadorModelVendor(model);
      const mixed = new Set(family.models.map(model => vendor(model).name)).size > 1;
      const vendorLabel = model => vendor(model).official ? tr('models.officialProvider', { vendor: vendor(model).name }) : vendor(model).name;
      const familyLabel = mixed ? id => `${labelFn(id)} · ${vendorLabel(family.models.find(model => model.id === id))}` : labelFn;
      details.open = opened.get(family.name) ?? false;
      const summary = document.createElement('summary');
      summary.addEventListener('click', () => {
        document.querySelectorAll('.model-family[open]').forEach(menu => { if (menu !== details) menu.open = false; });
      });
      summary.textContent = family.name + ' · ' + familyLabel((selected || family.models[0]).id);
      details.classList.toggle('selected', Boolean(selected));
      const list = document.createElement('div'); list.className = 'chips';
      chipRow(list, family.models.map(model => model.id), active, id => { details.open = false; onPick(id); }, familyLabel);
      details.append(summary, list); container.appendChild(details);
    }
    return;
  }
  container.innerHTML = '';
  for (const v of values) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (container.id === 'modelChips' ? ' model-chip' : '');
    b.textContent = labelFn(v);
    b.classList.toggle('active', v === active);
    b.addEventListener('click', () => onPick(v));
    container.appendChild(b);
  }
}

function localizedModelNote(model) {
  if (model?.provider === 'nezhagate') return tr('nezhagate.notes');
  return model?.provider === 'siray' ? tr('siray.notes') + (model.availabilityUnverified ? ' ' + tr('siray.availability') : '') : model ? tr(`models.${model.id}.notes`, {}, model.notes || '') : '';
}

// Siray options shown in Creation for image and video models.
function renderSirayOptions(model, parent) {
  let root = parent.querySelector('[data-siray-options]');
  if (!root) { root = document.createElement('div'); root.dataset.sirayOptions = ''; parent.append(root); }
  root.hidden = model?.provider !== 'siray';
  if (root.hidden) return;
  state.sirayOptions ||= {};
  const values = state.sirayOptions[model.id] || {};
  root.innerHTML = `<details class="qwen-options"><summary>${esc(tr('siray.options'))}</summary><div class="cfg-grid">${Object.entries(model.sirayFields || {}).map(([key, spec]) => {
    if (spec.type === 'boolean') return `<label class="check-row"><input data-siray="${key}" type="checkbox"${(values[key] ?? spec.default) ? ' checked' : ''}> ${esc(tr(`siray.${key}`))}</label>`;
    if (spec.enum) return `<label>${esc(tr(`siray.${key}`))}<select class="select" data-siray="${key}">${spec.enum.map(value => `<option value="${value}"${value === values[key] ? ' selected' : ''}>${esc(key === 'task_type' ? tr(`siray.${value}`) : key === 'background' ? tr(`siray.background.${value}`) : value)}</option>`).join('')}</select></label>`;
    return `<label>${esc(tr(`siray.${key}`))}<input type="number" data-siray="${key}" min="${spec.minimum}" max="${spec.maximum}" step="1" value="${esc(values[key] ?? '')}"></label>`;
  }).join('')}</div></details>`;
  const read = () => {
    state.sirayOptions[model.id] = Object.fromEntries([...root.querySelectorAll('[data-siray]')].filter(input => input.type !== 'number' || input.value !== '').map(input => [input.dataset.siray, input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value]));
  };
  root.oninput = read; read();
}

function qwenOptionsMarkup(value = {}) {
  return `<details class="qwen-options"><summary>${esc(tr('qwen.options'))}</summary>
    <div class="cfg-grid">
      <label><span>${esc(tr('qwen.negativePrompt'))}</span><textarea data-qwen="negativePrompt" rows="2">${esc(value?.negativePrompt || '')}</textarea></label>
      <label><span>${esc(tr('qwen.seed'))}</span><input data-qwen="seed" type="number" min="0" max="2147483647" step="1" value="${esc(value?.seed ?? '')}" placeholder="${esc(tr('qwen.random'))}"></label>
      <label class="check-row"><input data-qwen="promptExtend" type="checkbox"${value?.promptExtend !== false ? ' checked' : ''}> ${esc(tr('qwen.promptExtend'))}</label>
      <label class="check-row"><input data-qwen="thinking" type="checkbox"${value?.thinking !== false ? ' checked' : ''}> ${esc(tr('qwen.thinking'))}</label>
      <label><span>${esc(tr('qwen.enhancement'))}</span><select class="select" data-qwen="promptExtendMode"><option value="direct">${esc(tr('qwen.direct'))}</option><option value="agent"${value?.promptExtendMode === 'agent' ? ' selected' : ''}>${esc(tr('qwen.agent'))}</option></select></label>
    </div><p class="hint">${esc(tr('qwen.optionsHint'))}</p>
  </details>`;
}

function readQwenOptions(root) {
  if (!root) return {};
  return Object.fromEntries([...root.querySelectorAll('[data-qwen]')].map((input) => [input.dataset.qwen, input.type === 'checkbox' ? input.checked : input.value]));
}

function openaiOptionsMarkup(value = {}, model = null, { edit = false } = {}) {
  const latest = model?.openaiLatest === true;
  const selectedOption = (option, current) => `<option value="${option}"${current === option ? ' selected' : ''}>${esc(tr(`openaiImage.${option}`))}</option>`;
  const format = value.format || 'png';
  return `<details class="qwen-options"${edit ? ' open' : ''}><summary>${esc(tr('openaiImage.options'))}</summary><div class="cfg-grid">
    <label><span>${esc(tr('openaiImage.quality'))}</span><select class="select" data-openai="quality">${['auto','low','medium','high','xhigh','max'].map(option => `<option value="${option}"${(value.quality || 'auto') === option ? ' selected' : ''}>${esc(tr(`openaiImage.${option}`))}</option>`).join('')}</select></label>
    ${latest ? `<label><span>${esc(tr('openaiImage.complexity'))}</span><select class="select" data-openai="complexity">${['low', 'medium', 'high'].map(option => selectedOption(option, value.complexity || 'high')).join('')}</select></label>` : ''}
    ${latest && !edit ? `<label><span>${esc(tr('openaiImage.format'))}</span><select class="select" data-openai="format">${[['png', 'formatPng'], ['svg', 'formatSvg'], ['gif', 'formatGif']].map(([option, label]) => `<option value="${option}"${format === option ? ' selected' : ''}>${esc(tr(`openaiImage.${label}`))}</option>`).join('')}</select></label>
    <label data-openai-gif><span>${esc(tr('openaiImage.frameCount'))}</span><input type="number" data-openai="frameCount" min="2" max="16" step="1" value="${esc(value.frameCount ?? 9)}"></label>
    <label data-openai-gif><span>${esc(tr('openaiImage.frameDuration'))}</span><input type="number" data-openai="frameDurationMs" min="20" max="2000" step="10" value="${esc(value.frameDurationMs ?? 200)}"></label>` : ''}
    <label class="poser-toggle" data-openai-raster><input type="checkbox" data-openai="transparent"${value.background === 'transparent' ? ' checked' : ''}>${esc(tr('openaiImage.transparent'))}</label>
    </div>${latest ? `<p class="hint">${esc(tr('openaiImage.complexityHint'))}</p>` : ''}${latest && !edit ? `<p class="hint">${esc(tr('openaiImage.formatHint'))}</p>` : ''}<p class="hint">${esc(tr('openaiImage.hint'))}</p></details>`;
}
function syncOpenaiOptions(root) {
  const format = root.querySelector('[data-openai="format"]')?.value || 'png';
  root.querySelectorAll('[data-openai-gif]').forEach(field => { field.hidden = format !== 'gif'; });
  root.querySelector('[data-openai-raster]').hidden = format !== 'png';
}
function readOpenaiOptions(root) {
  const field = name => root?.querySelector(`[data-openai="${name}"]`);
  return { quality: field('quality')?.value || 'auto', background: field('transparent')?.checked ? 'transparent' : 'opaque',
    ...(field('complexity') ? { complexity: field('complexity').value } : {}),
    ...(field('format') ? { format: field('format').value, frameCount: Number(field('frameCount').value), frameDurationMs: Number(field('frameDurationMs').value) } : {}) };
}

// MiniMax H3-Image: prompt enhancement only switches off for text-to-image; edits always enhance.
const imageAspectLabel = (value) => value === 'auto' ? tr('create.aspect.auto') : value;

function minimaxImageOptionsMarkup(value = {}) {
  const format = ['jpeg', 'png', 'webp'].includes(value?.format) ? value.format : 'jpeg';
  return `<details class="qwen-options"><summary>${esc(tr('minimaxImage.options'))}</summary><div class="cfg-grid">
    <label class="check-row"><input data-minimax-image="promptEnhance" type="checkbox"${value?.promptEnhance !== false ? ' checked' : ''}> ${esc(tr('minimaxImage.promptEnhance'))}</label>
    <label><span>${esc(tr('minimaxImage.format'))}</span><select class="select" data-minimax-image="format">${[['jpeg', 'JPEG'], ['png', 'PNG'], ['webp', 'WEBP']].map(([option, label]) => `<option value="${option}"${format === option ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
    <label data-minimax-compression><span>${esc(tr('minimaxImage.compression'))}</span><input data-minimax-image="compression" type="number" min="0" max="100" step="1" value="${esc(value?.compression ?? 95)}"></label>
  </div><p class="hint" data-minimax-edit-hint>${esc(tr('minimaxImage.editHint'))}</p><p class="hint">${esc(tr('minimaxImage.optionsHint'))}</p></details>`;
}

function readMinimaxImageOptions(root) {
  const field = (name) => root?.querySelector(`[data-minimax-image="${name}"]`);
  if (!field('format')) return {};
  return { promptEnhance: field('promptEnhance').checked, format: field('format').value, compression: field('compression').value };
}

function syncMinimaxImageOptions(root) {
  const enhance = root?.querySelector('[data-minimax-image="promptEnhance"]');
  if (!enhance) return;
  const edit = state.refs.length > 0;
  enhance.disabled = edit;
  root.querySelector('[data-minimax-edit-hint]').hidden = !edit;
  root.querySelector('[data-minimax-compression]').hidden = root.querySelector('[data-minimax-image="format"]').value === 'png';
}

function seedreamImageOptionsMarkup(model, value = {}) {
  const background = model.backgrounds.includes(value?.background) ? value.background : model.backgrounds[0];
  return `<details class="qwen-options"><summary>${esc(tr('seedreamImage.options'))}</summary><div class="cfg-grid">
    <label><span>${esc(tr('seedreamImage.background'))}</span><select class="select" data-seedream-image="background">${model.backgrounds.map((option) => `<option value="${option}"${background === option ? ' selected' : ''}>${esc(tr(`siray.background.${option}`))}</option>`).join('')}</select></label>
  </div><p class="hint">${esc(tr('seedreamImage.backgroundHint'))}</p></details>`;
}

function readSeedreamImageOptions(root) {
  const field = root?.querySelector('[data-seedream-image="background"]');
  return field ? { background: field.value } : {};
}

function syncQwenOptions(root) {
  const enabled = root.querySelector('[data-qwen="promptExtend"]').checked;
  root.querySelector('[data-qwen="thinking"]').disabled = !enabled;
  root.querySelector('[data-qwen="promptExtendMode"]').disabled = !enabled;
}

function renderImageControls() {
  const m = currentModel();
  if (!m) return;
  state.modelId = m.id;
  if (!m.aspectRatios.includes(state.aspectRatio)) state.aspectRatio = m.aspectRatios[0];
  if (!m.resolutions.includes(state.resolution)) state.resolution = m.resolutions[0];
  if (state.refs.length > m.maxRefs) state.refs = state.refs.slice(0, m.maxRefs);

  chipRow($('#modelChips'), state.models.map((x) => x.id), m.id,
    (id) => { state.modelId = id; renderImageControls(); },
    (id) => state.models.find((x) => x.id === id).name);
  chipRow($('#arChips'), m.aspectRatios, state.aspectRatio,
    (v) => { state.aspectRatio = v; renderImageControls(); },
    imageAspectLabel);
  chipRow($('#resChips'), sortedResolutions(m.resolutions), state.resolution,
    (v) => { state.resolution = v; renderImageControls(); });
  state.batch = Math.min(state.batch, m.maxBatch || 4);
  chipRow($('#batchChips'), Array.from({ length: m.maxBatch || 4 }, (_, index) => index + 1), state.batch,
    (v) => { state.batch = v; renderImageControls(); },
    (v) => `×${v}`);

  const qwenRoot = $('#qwenImageOptions');
  renderSirayOptions(m, $('#imageControls'));
  const openaiRoot = $('#openaiImageOptions');
  openaiRoot.hidden = !m.openaiExtended;
  openaiRoot.innerHTML = openaiOptionsMarkup(state.openaiImage, m);
  syncOpenaiOptions(openaiRoot);
  openaiRoot.oninput = () => { state.openaiImage = readOpenaiOptions(openaiRoot); syncOpenaiOptions(openaiRoot); };
  qwenRoot.hidden = m.provider !== 'qwen';
  qwenRoot.innerHTML = qwenOptionsMarkup(state.qwenImage);
  syncQwenOptions(qwenRoot);
  qwenRoot.oninput = () => { state.qwenImage = readQwenOptions(qwenRoot); syncQwenOptions(qwenRoot); };
  const minimaxRoot = $('#minimaxImageOptions');
  minimaxRoot.hidden = m.provider !== 'minimax';
  minimaxRoot.innerHTML = m.provider === 'minimax' ? minimaxImageOptionsMarkup(state.minimaxImage) : '';
  syncMinimaxImageOptions(minimaxRoot);
  minimaxRoot.oninput = () => { state.minimaxImage = readMinimaxImageOptions(minimaxRoot); syncMinimaxImageOptions(minimaxRoot); };
  const seedreamRoot = $('#seedreamImageOptions');
  seedreamRoot.hidden = !m.backgrounds;
  seedreamRoot.innerHTML = m.backgrounds ? seedreamImageOptionsMarkup(m, state.seedreamImage) : '';
  seedreamRoot.oninput = () => { state.seedreamImage = readSeedreamImageOptions(seedreamRoot); };
  const batchHint = $('#batchChips').nextElementSibling;
  batchHint.dataset.i18n = m.nativeBatch ? 'qwen.nativeBatch' : 'create.controls.parallel';
  batchHint.textContent = tr(batchHint.dataset.i18n);
  $('#modelNote').textContent = localizedModelNote(m);
  renderRefs();
  updateEstimate();
}

function referenceKind(ref) {
  if (['image', 'video', 'audio'].includes(ref?.kind)) return ref.kind;
  const key = String(ref?.key || '');
  return key.startsWith('video/') ? 'video' : key.startsWith('audio/') ? 'audio' : 'image';
}

function supportsMultimediaVideoRefs(model = currentVideoModel()) {
  return Boolean(model?.supportsMultimediaReferences || model?.provider === 'minimax');
}

function videoModeAllowsMultimedia(model = currentVideoModel(), mode = state.video.mode) {
  if (!supportsMultimediaVideoRefs(model)) return false;
  return mode === 'reference' || (model?.provider === 'omni' && ['edit', 'extend'].includes(mode)) || Boolean(model?.multimediaModes?.includes(mode));
}

function typedVideoReferenceMention(model, kind, number) {
  const type = `${kind[0].toUpperCase()}${kind.slice(1)}`;
  if (model?.provider === 'heygen-scene') return `<${kind === 'image' ? 'Picture' : type} ${number}>`;
  return model?.seedance25 || model?.provider === 'nezhagate' ? `@${type}${number}` : `${type} ${number}`;
}

function availableVideoDurations(model, mode = state.video.mode) {
  if (model.happywan && mode === 'edit') return [-1];
  if (model.durationChips) {
    const chips = model.durationChips.filter((value) => model.durations.includes(value));
    const extra = model.durations.includes(state.video.duration) && !chips.includes(state.video.duration) ? [state.video.duration] : [];
    return [...chips, ...extra].sort((a, b) => (a === -1) - (b === -1) || a - b);
  }
  if (model.provider === 'omni' && mode === 'edit' && state.video.omniPreviousInteractionId) {
    const source = Math.round(state.video.omniCumulativeDuration);
    if (model.durations.includes(source)) return [source];
  }
  const maximum = model.modeMaxDuration?.[mode];
  return maximum ? model.durations.filter((value) => value <= maximum) : model.durations;
}

function videoDurationLabel(model, value, mode = state.video.mode) {
  if (value !== -1) return `${value}s`;
  if (!model?.happywan) return tr('wan.smartDuration');
  return tr(mode === 'edit' ? 'happywan.sameDuration' : 'happywan.smartDuration');
}

// HappyWan's own hints per mode; first and last frame share Wan's.
function happyWanHint(mode) {
  return tr({ reference: 'happywan.refsHint', first: 'wan.firstHint', frames: 'create.video.framesHint', edit: 'happywan.editHint', extend: 'happywan.extendHint' }[mode] || 'happywan.refsHint');
}

function renderVideoControls() {
  const m = currentVideoModel();
  if (!m) return;
  const isHeyGen = m.provider === 'heygen';
  const scene = m.provider === 'heygen-scene';
  let sceneControls = $('#heygenSceneControls');
  if (!sceneControls) { sceneControls=document.createElement('div'); sceneControls.id='heygenSceneControls'; sceneControls.className='control-row'; $('#videoControls').append(sceneControls); }
  sceneControls.hidden=!scene;
  if(scene) {
    const opts=state.video.heygenSceneOptions || {};
    sceneControls.innerHTML=`<label>${esc(tr('heygenScene.enhancement'))}<select class="select" id="heygenSceneEnhancement">${['disabled','turbo','quality'].map(v=>`<option value="${v}"${(opts.promptEnhancement || 'disabled')===v?' selected':''}>${esc(tr(`heygenScene.${v}`))}</option>`).join('')}</select></label><label>${esc(tr('heygenScene.seed'))}<input class="select" id="heygenSceneSeed" type="number" min="0" max="4294967295" step="1" value="${esc(opts.seed ?? '')}"></label><p class="hint">${esc(tr('heygenScene.hint'))}</p>`;
    sceneControls.onchange=()=>{state.video.heygenSceneOptions={seed:$('#heygenSceneSeed').value,promptEnhancement:$('#heygenSceneEnhancement').value};};
    if(['1080p','2k'].includes(state.video.resolution) && !['16:9','9:16'].includes(state.video.aspectRatio))state.video.aspectRatio='16:9';
  }
  const isH3 = m.provider === 'minimax';
  const isOmni = m.provider === 'omni';
  const isSeedance25 = Boolean(m.seedance25);
  const multimediaRefs = supportsMultimediaVideoRefs(m);
  renderSirayOptions(m, $('#videoControls'));
  state.video.modelId = m.id;
  if (!m.aspectRatios.includes(state.video.aspectRatio)) state.video.aspectRatio = m.aspectRatios[0];
  if (!m.resolutions.includes(state.video.resolution)) state.video.resolution = m.resolutions[0];
  const videoDurations = availableVideoDurations(m);
  if (!videoDurations.includes(state.video.duration)) state.video.duration = isOmni ? videoDurations.at(-1) : videoDurations.includes(m.defaultDuration) ? m.defaultDuration : videoDurations[0];
  // Edit and extend keep the source framing, so HappyWan only takes "adaptive" there.
  const videoRatios = m.happywan && ['edit', 'extend'].includes(state.video.mode) ? ['adaptive'] : m.aspectRatios;
  if (!videoRatios.includes(state.video.aspectRatio)) state.video.aspectRatio = videoRatios[0];
  if (state.refs.length > activeRefLimit()) state.refs = state.refs.slice(0, activeRefLimit());

  chipRow($('#videoModelChips'), state.videoModels.map((x) => x.id), m.id,
    (id) => {
      state.video.modelId = id;
      const next = state.videoModels.find((model) => model.id === id);
      if (['edit', 'extend'].includes(state.video.mode) && next?.provider !== 'omni' && !next?.modes?.includes(state.video.mode)) state.video.mode = 'reference';
      if (!supportsMultimediaVideoRefs(next)) state.refs = state.refs.filter((ref) => referenceKind(ref) === 'image');
      else if (next.mediaLimits) state.refs = state.refs.filter((ref) => next.mediaLimits[referenceKind(ref)] !== 0);
      renderVideoControls();
    },
    (id) => state.videoModels.find((x) => x.id === id).name);
  const videoModes = m.modes || (isOmni ? ['reference', 'frames', 'edit', 'extend'] : m.provider === 'wan' ? ['reference', 'first', 'frames'] : ['reference', 'frames']);
  if (!videoModes.includes(state.video.mode)) state.video.mode = 'reference';
  chipRow($('#videoModeChips'), videoModes, state.video.mode,
    (v) => {
      // A HappyWan edit forces "same as the video"; leaving it goes back to a normal length.
      if (m.happywan && (v === 'edit' || state.video.mode === 'edit') && v !== state.video.mode) state.video.duration = v === 'edit' ? -1 : m.defaultDuration;
      state.video.mode = v;
      if (!['edit', 'extend'].includes(v)) {
        state.video.omniPreviousInteractionId = '';
        state.video.omniSourceHistoryId = '';
        state.video.omniChainDepth = 0;
        state.video.omniCumulativeDuration = 0;
      }
      renderVideoControls();
    },
    (v) => tr(`create.video.mode.${v}`));
  $('#videoRefsHint').textContent = scene ? tr('heygenScene.hint') : isHeyGen
    ? tr('create.video.refsHeygen')
    : m.happywan
    ? happyWanHint(state.video.mode)
    : m.provider === 'wan'
    ? tr(state.video.mode === 'first' ? 'wan.firstHint' : state.video.mode === 'frames' ? 'create.video.framesHint' : 'wan.refsHint')
    : isH3 && state.video.mode === 'reference'
    ? tr('create.video.refsH3')
    : isSeedance25 && state.video.mode === 'reference'
    ? tr('create.video.refsSeedanceModel', { total: m.mediaLimits.total })
    : m.provider === 'nezhagate'
    ? tr('nezhagate.refsHint')
    : m.provider === 'wavespeed'
    ? tr(state.video.mode === 'first' ? 'magi.firstHint' : state.video.mode === 'frames' ? 'magi.framesHint' : 'magi.refsHint')
    : isOmni && state.video.mode === 'reference'
    ? tr('create.video.refsOmni')
    : isOmni && state.video.mode === 'edit'
    ? (state.video.omniPreviousInteractionId ? tr('create.video.editLinked') : tr('create.video.editNew'))
    : isOmni && state.video.mode === 'extend'
    ? (state.video.omniPreviousInteractionId ? tr('create.video.extendLinked') : tr('create.video.extendNew'))
    : state.video.mode === 'reference'
    ? tr('create.video.refsDefault')
    : tr('create.video.framesHint');
  $('#videoRefsLabel').textContent = multimediaRefs ? tr('create.controls.references') : tr('create.controls.images');
  chipRow($('#videoArChips'), scene && ['1080p','2k'].includes(state.video.resolution) ? ['16:9','9:16'] : videoRatios, state.video.aspectRatio,
    (v) => { state.video.aspectRatio = v; renderVideoControls(); });
  chipRow($('#videoResChips'), sortedResolutions(m.resolutions), state.video.resolution,
    (v) => { state.video.resolution = v; renderVideoControls(); });
  chipRow($('#videoDurChips'), videoDurations, state.video.duration,
    (v) => {
      state.video.duration = v;
      // al cambiar la duración del clip, las tomas se re-reparten solas
      if (state.shotList.length) state.shotList = shotListEven(state.shotList.length);
      renderVideoControls();
      if (!$('#shotListPanel').hidden) renderShotList();
    },
    (v) => videoDurationLabel(m, v));

  if (isH3) state.video.audio = true;
  $('#videoGenerateAudioOption').hidden = !m.audio;
  $('#videoAudio').checked = m.audio && state.video.audio;
  $('#videoAudio').disabled = isH3 || m.alwaysAudio;
  if (m.alwaysAudio) { state.video.audio = true; $('#videoAudio').checked = true; }
  $('#videoDurationRow').hidden = isHeyGen;
  $('#videoModeRow').hidden = isHeyGen;
  $('#videoAudioRow').hidden = isHeyGen;
  $('#videoAvoidMusic').checked = state.video.avoidMusic !== false;
  $('#heygenVideoControls').hidden = !isHeyGen;
  $('#h3VideoControls').hidden = !isH3;
  $('#wanVideoControls').hidden = m.provider !== 'wan';
  $('#wanContextUrl').disabled = m.provider === 'wan' && state.video.mode !== 'reference';
  // HappyWan has no seed, prompt rewriting or context documents, and can return the last frame.
  for (const id of ['#wanSeedRow', '#wanPromptExtendOption', '#wanContextRow', '#wanContextHint']) $(id).hidden = Boolean(m.happywan);
  $('#wanLastFrameOption').hidden = !m.returnsLastFrame;
  $('#wanPriceHint').dataset.i18n = m.happywan ? 'happywan.priceHint' : 'wan.priceHint';
  $('#wanPriceHint').textContent = tr($('#wanPriceHint').dataset.i18n);
  $('#omniVideoControls').hidden = !isOmni;
  if (isOmni) {
    const linked = ['edit', 'extend'].includes(state.video.mode) && Boolean(state.video.omniPreviousInteractionId);
    $('#omniChainHint').textContent = linked
      ? tr('create.video.omniLinked', {
        turn: state.video.omniChainDepth + 1,
        duration: state.video.omniCumulativeDuration ? tr('create.video.omniDuration', { seconds: state.video.omniCumulativeDuration }) : ''
      })
      : tr('create.video.omniNew');
    $('#omniClearConversation').hidden = !linked;
  }
  $('#h3ContextIr').checked = isH3 && state.video.h3ContextIr;
  $('#videoRefsStrip').closest('.control-row').hidden = isHeyGen && m.requiresRegisteredCharacter;
  $('#btnShotList').hidden = isHeyGen;
  if (isHeyGen) {
    state.video.mode = 'reference';
    $('#heygenAvatarRow').hidden = !m.requiresRegisteredCharacter;
    $('#heygenAvatarId').value = state.video.heygenAvatarId || '';
    $('#heygenVoiceRow').hidden = false;
    $('#heygenMotionRow').hidden = !m.supportsMotion;
    $('#heygenAuthMode').value = state.video.heygenAuthMode;
    $('#heygenVoiceId').value = state.video.heygenVoiceId;
    $('#heygenMotionPrompt').value = state.video.heygenMotionPrompt;
    $('#heygenExpressiveness').value = state.video.heygenExpressiveness;
    $('#heygenVideoAuthStatus').textContent = state.video.heygenAuthMode === 'oauth'
      ? (state.heygenOAuth.connected ? tr('create.video.oauthConnected') : tr('create.video.oauthMissing'))
      : (state.config?.keys?.heygen ? tr('create.video.apiConfigured') : tr('create.video.apiMissing'));
    $('#promptBox').placeholder = tr('create.video.avatarPlaceholder');
  } else if (state.mode === 'video') {
    $('#promptBox').placeholder = tr('create.video.promptPlaceholder');
  }
  $('#videoModelNote').textContent = localizedModelNote(m);
  renderRefs();
  updateEstimate();
}

$('#videoAudio').addEventListener('change', (e) => { state.video.audio = e.target.checked; });
$('#videoAvoidMusic').addEventListener('change', (e) => { state.video.avoidMusic = e.target.checked; });
$('#h3ContextIr').addEventListener('change', (e) => { state.video.h3ContextIr = e.target.checked; });
$('#omniClearConversation').addEventListener('click', () => {
  state.video.omniPreviousInteractionId = '';
  state.video.omniSourceHistoryId = '';
  state.video.omniChainDepth = 0;
  state.video.omniCumulativeDuration = 0;
  renderVideoControls();
});
$('#heygenAuthMode').addEventListener('change', (e) => { state.video.heygenAuthMode = e.target.value; renderVideoControls(); });
$('#heygenAvatarId').addEventListener('input', (e) => { state.video.heygenAvatarId = e.target.value.trim(); });
$('#heygenVoiceId').addEventListener('input', (e) => { state.video.heygenVoiceId = e.target.value.trim(); });
$('#heygenMotionPrompt').addEventListener('input', (e) => { state.video.heygenMotionPrompt = e.target.value; });
$('#heygenExpressiveness').addEventListener('change', (e) => { state.video.heygenExpressiveness = e.target.value; });

function normalizeReferenceLabel(value) {
  return String(value || '').trim().replace(/^@+/, '').replace(/\s+/g, ' ').slice(0, 100);
}

$('#referenceTagsEnabled').addEventListener('change', (event) => {
  state.referenceTagsEnabled = event.target.checked;
  try { localStorage.setItem('manifestadorReferenceTags', String(state.referenceTagsEnabled)); } catch { /* Keep the choice for this session if storage is unavailable. */ }
  renderRefs();
  renderHighlight();
});

function creationReferencePrompt(text) {
  if (state.mode !== 'image' || state.referenceTagsEnabled) return text;
  // Existing/saved prompts may still cite names. Resolve those citations without
  // changing the user's text or stamping labels onto the reference images.
  const mentions = new Map();
  state.refs.forEach((ref, index) => {
    const label = normalizeReferenceLabel(ref.label);
    if (label && !mentions.has(`@${label}`.toLowerCase())) mentions.set(`@${label}`.toLowerCase(), `@image${index + 1}`);
  });
  if (!mentions.size) return text;
  const pattern = [...mentions.keys()].sort((a, b) => b.length - a.length)
    .map((value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}_@])(?:${pattern})(?![\\p{L}\\p{N}_])`, 'giu'), (match) => mentions.get(match.toLowerCase()));
}

async function buildCreationLabeledRefs(refs, model, isVideo) {
  if (!state.referenceTagsEnabled || supportsMultimediaVideoRefs(model) || (isVideo && state.video.mode === 'frames')) return {};
  return buildLabeledRefs(refs);
}

function renderRefs() {
  if (referenceAudioKey && !state.refs.some((ref) => ref.key === referenceAudioKey && referenceKind(ref) === 'audio')) closeAssetAudioPlayer();
  const isVideo = state.mode === 'video';
  const m = activeRefModel();
  if (!m) return;
  const maxRefs = activeRefLimit();
  const strip = $(isVideo ? '#videoRefsStrip' : '#refsStrip');
  strip.innerHTML = '';
  $(isVideo ? '#videoRefsCount' : '#refsCount').textContent = `${state.refs.length}/${maxRefs}`;
  const refMode = isVideo ? state.video.mode : null;
  state.refs.forEach((r, i) => {
    r.label = normalizeReferenceLabel(r.label);
    const label = state.referenceTagsEnabled ? r.label : '';
    const isAsset = r.key.startsWith('asset://');
    const kind = referenceKind(r);
    const videoModel = isVideo ? currentVideoModel() : null;
    const typedMultimedia = isVideo && videoModeAllowsMultimedia(videoModel, refMode);
    const typedRefMode = refMode === 'reference' || (Boolean(videoModel?.happywan) && refMode === 'edit');
    const typeNumber = state.refs.slice(0, i + 1).filter((ref) => referenceKind(ref) === kind).length;
    const d = document.createElement('div');
    d.className = `ref-thumb ref-${kind}` + (r.fromChar ? ' from-char' : '') + (isAsset ? ' verified-asset' : '');
    // cómo se cita esta ref en el prompt: en video Seedance exige @imageN;
    // en imagen se cita por su etiqueta (si tiene) para decirle quién es quién
    const typedMention = typedVideoReferenceMention(videoModel, kind, typeNumber);
    const mention = typedMultimedia && typedRefMode ? typedMention : refMode === 'reference' || !label ? `@image${i + 1}` : `@${label}`;
    const badge = typedMultimedia && typedRefMode ? `<button class="ref-at" title="${esc(tr('create.refs.insert', { mention: typedMention }))}">${kind === 'image' ? 'IMG' : kind === 'video' ? 'VID' : 'AUD'} ${typeNumber}</button>`
      : refMode === 'reference' ? `<button class="ref-at" title="${esc(tr('create.refs.insert', { mention: `@image${i + 1}` }))}">@${i + 1}</button>`
      : refMode === 'frames' ? `<span class="ref-badge">${esc(tr(i === 0 ? 'create.refs.start' : 'create.refs.end'))}</span>`
      : !isVideo && !isAsset ? `<button class="ref-at" title="${esc(tr('create.refs.insert', { mention }))}">${esc(mention)}</button>`
      : '';
    d.innerHTML = isAsset
      ? `<div class="asset-face" title="${esc(r.key)}">${IC('user', 'ic ic-lg')}<span>${esc(tr('create.refs.verified'))}</span></div>${badge}<button class="rm" title="${esc(tr('create.refs.remove'))}">×</button>`
      : `${kind === 'video' ? `<video src="${fileUrl(r.key)}" muted preload="metadata"></video>`
        : kind === 'audio' ? `<button type="button" class="asset-face ref-audio-play" data-ref-audio-key="${esc(r.key)}" title="${esc(tr('create.refs.playAudio'))}" aria-label="${esc(tr('create.refs.playAudio'))}" aria-pressed="false">${IC('play', 'ic ic-lg')}</button>`
          : `<img src="${fileUrl(r.key)}" alt="">`}${kind === 'image' && label ? `<span class="ref-label-tag" title="${esc(tr('create.refs.labelVisible'))}">${esc(label)}</span>` : ''}${badge}<button class="rm" title="${esc(tr('create.refs.remove'))}">×</button>${kind === 'image' ? `<button class="ref-replace" title="${esc(tr('create.refs.replace'))}">${IC('refresh')}</button>${state.referenceTagsEnabled ? `<button class="ref-label-btn${label ? ' on' : ''}" title="${esc(label ? tr('create.refs.label', { label }) : tr('create.refs.addLabel'))}">T</button>` : ''}` : ''}`;
    d.querySelector('.rm').addEventListener('click', () => {
      state.refs.splice(i, 1);
      renderRefs();
      renderHighlight();
    });
    d.querySelector('.ref-replace')?.addEventListener('click', () => openPicker(i));
    d.querySelector('video')?.addEventListener('loadedmetadata', (event) => {
      const seconds = Number(event.target.duration);
      if (Number.isFinite(seconds) && seconds > 0 && r.seconds !== seconds) { r.seconds = seconds; updateEstimate(); }
    });
    d.querySelector('.ref-label-btn')?.addEventListener('click', () => {
      const value = window.prompt(
        tr('create.refs.labelPrompt'),
        r.label || refLabelSuggestion(r.key)
      );
      if (value === null) return;
      r.label = normalizeReferenceLabel(value);
      renderRefs();
      renderHighlight();
    });
    d.querySelector('.ref-at')?.addEventListener('click', () => insertAtCursor(`${mention} `));
    d.querySelector('.ref-audio-play')?.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleReferenceAudio(r.key);
    });
    const refRemover = (key) => {
      const idx = state.refs.findIndex((ref) => ref.key === key);
      if (idx === -1) return false;
      state.refs.splice(idx, 1);
      renderRefs();
      renderHighlight();
      return true;
    };
    d.querySelector('img')?.addEventListener('click', () => openLightbox(r.key, state.refs.filter((ref) => !ref.key.startsWith('asset://')).map((ref) => ref.key), { refRemover }));
    d.querySelector('video')?.addEventListener('click', () => openLightbox(r.key, state.refs.filter((ref) => referenceKind(ref) === 'video').map((ref) => ref.key), { refRemover }));
    strip.appendChild(d);
  });
  if (state.refs.length < maxRefs) {
    const add = document.createElement('button');
    add.className = 'ref-add';
    add.textContent = '+';
    const allowsVideo = (currentVideoModel()?.mediaLimits?.video || 0) > 0;
    const allowsAudio = (currentVideoModel()?.mediaLimits?.audio || 0) > 0;
    const mediaKey = allowsAudio ? 'create.refs.mediaImageVideoAudio' : allowsVideo ? 'create.refs.mediaImageVideo' : 'create.refs.mediaImage';
    add.title = isVideo && videoModeAllowsMultimedia()
      ? tr('create.refs.addForModel', { media: tr(mediaKey), model: currentVideoModel().name })
      : tr('create.refs.addImage');
    add.addEventListener('click', () => openPicker());
    strip.appendChild(add);
  }
  syncReferenceAudioButtons();
  if (state.mode === 'image') { syncMinimaxImageOptions($('#minimaxImageOptions')); updateEstimate(); }
}

function addRef(key, fromChar = false, kind = 'image') {
  const m = activeRefModel();
  const maxRefs = activeRefLimit();
  const normalizedKind = ['image', 'video', 'audio'].includes(kind) ? kind : 'image';
  const isMultimediaReference = state.mode === 'video' && videoModeAllowsMultimedia();
  if (state.refs.some((r) => r.key === key)) return false;
  if (/\.(svg|gif)$/i.test(key)) {
    toast(tr('errors.openaiNotRaster'), 'err');
    return false;
  }
  if (normalizedKind !== 'image' && !isMultimediaReference) {
    toast(tr('create.refs.onlyImages'), 'err');
    return false;
  }
  if (state.refs.length >= maxRefs) {
    toast(tr('create.refs.modelLimit', { model: m.name, count: maxRefs }), 'err');
    return false;
  }
  if (isMultimediaReference) {
    const mediaLimit = m.mediaLimits?.[normalizedKind];
    const kindCount = state.refs.filter((ref) => referenceKind(ref) === normalizedKind).length;
    if (mediaLimit != null && kindCount >= mediaLimit) {
      const label = tr(normalizedKind === 'image' ? 'create.refs.images' : normalizedKind === 'video' ? 'create.refs.videos' : 'create.refs.audios');
      toast(tr(mediaLimit === 0 ? 'create.refs.mediaUnsupported' : 'create.refs.mediaLimit', { model: m.name, count: mediaLimit, media: label }), 'err');
      return false;
    }
  }
  // las fotos de personajes llevan siempre el nombre como etiqueta (editable con T)
  state.refs.push({ key, fromChar, kind: normalizedKind, label: normalizedKind === 'image' ? normalizeReferenceLabel(refLabelSuggestion(key)) : '' });
  renderRefs();
  return true;
}

// nombre sugerido para etiquetar una ref que viene de un personaje o elemento
function refLabelSuggestion(key) {
  const charMatch = /^characters\/([^/]+)(?:\/variants\/([^/]+))?\//.exec(key);
  if (charMatch) return state.characters.find((c) => c.id === charMatch[1])?.name || '';
  const elMatch = /^elements\/([^/]+)(?:\/variants\/([^/]+))?\//.exec(key);
  if (elMatch) {
    const el = state.elements.find((x) => x.id === elMatch[1]);
    if (!el) return '';
    const variant = elMatch[2] ? (el.variants || []).find((v) => v.id === elMatch[2]) : null;
    return variant ? `${el.name} · ${variant.name}` : el.name;
  }
  return '';
}

// Estampa el texto sobre una COPIA de la imagen: chapita centrada arriba, de
// media imagen de ancho y blanco semitransparente, para que la IA la lea sin
// tapar la escena. El archivo original no se toca: la copia va solo en la
// petición. Se dimensiona por el ANCHO (si se usara el alto, en una imagen
// vertical el cartel se comería media escena).
function stampLabel(key, text) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);

      const label = text.toUpperCase();
      const bannerW = Math.round(canvas.width * 0.5);
      let fontSize = Math.max(12, Math.round(canvas.width * 0.035));
      ctx.font = `bold ${fontSize}px Arial, sans-serif`;
      // si el texto no entra en la mitad del ancho, achicamos la tipografía
      const padding = Math.round(fontSize * 0.6);
      while (fontSize > 10 && ctx.measureText(label).width > bannerW - padding * 2) {
        fontSize -= 1;
        ctx.font = `bold ${fontSize}px Arial, sans-serif`;
      }
      const bannerH = Math.round(fontSize * 1.5);
      const x = Math.round((canvas.width - bannerW) / 2);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fillRect(x, 0, bannerW, bannerH);
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, canvas.width / 2, bannerH / 2, bannerW - padding * 2);
      resolve(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = () => reject(new Error(tr('errors.labelImageReadFailed')));
    img.src = fileUrl(key);
  });
}

async function buildLabeledRefs(refItems) {
  const out = {};
  for (const r of refItems) {
    const label = normalizeReferenceLabel(r.label);
    if (referenceKind(r) !== 'image' || !label || r.key.startsWith('asset://')) continue;
    try {
      out[r.key] = await stampLabel(r.key, label);
    } catch {
      toast(tr('create.refs.labelReadFailed'), 'err');
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// voces / controles de audio
// ---------------------------------------------------------------------------

async function loadVoices(showErrors = true) {
  try {
    const { voices } = await api('/api/voices');
    // alfabético por nombre, para encontrarlas más fácil en el selector
    state.voices = (voices || []).sort((a, b) => byName(a.name, b.name));
  } catch (e) {
    state.voices = [];
    $('#voiceHint').textContent = tr('create.voice.loadFailed');
    if (showErrors) toast(e.message, 'err');
  }
  renderVoiceSelect();
  if (state.editingCharId !== null) renderCharModal();
}

function renderVoiceSelect() {
  const sel = $('#voiceSelect');
  const voices = state.voices || [];
  sel.innerHTML = `<option value="">${esc(tr('create.voice.choose'))}</option>` + voices
    .map((v) => `<option value="${v.id}">${esc(v.name)}${v.category ? ` · ${esc(v.category)}` : ''}</option>`)
    .join('');
  if (state.voiceId && voices.some((v) => v.id === state.voiceId)) {
    sel.value = state.voiceId;
  }
}

function renderAudioModelSelect() {
  const select = $('#audioModelSelect');
  if (!select) return;
  const models = state.audioModels || [];
  const selected = models.find((model) => model.id === state.audioModelId) || models[0];
  if (selected) state.audioModelId = selected.id;
  select.innerHTML = models.map((model) =>
    `<option value="${esc(model.id)}"${model.id === state.audioModelId ? ' selected' : ''}>${esc(model.name)}</option>`
  ).join('');
  $('#audioModelHint').textContent = localizedModelNote(selected);
  chipRow($('#audioModelChips'), models.map(model => model.id), state.audioModelId, id => {
    select.value = id; select.dispatchEvent(new Event('change'));
  }, id => models.find(model => model.id === id).name);
}

$('#voiceSelect').addEventListener('change', (e) => { state.voiceId = e.target.value; });
$('#btnReloadVoices').addEventListener('click', () => loadVoices(true));
$('#audioModelSelect').addEventListener('change', async (event) => {
  const previous = state.audioModelId;
  state.audioModelId = event.target.value;
  setMode('audio');
  try {
    state.config = await api('/api/config', { method: 'PUT', body: { audioModelId: state.audioModelId } });
    updateEstimate();
  } catch (error) {
    state.audioModelId = previous;
    setMode('audio');
    toast(error.message, 'err');
  }
});

// ---------------------------------------------------------------------------
// lista de tomas para video: arma el esqueleto "Shot N:" con sus tiempos
//
// La forma documentada para Seedance 2.0 es la toma numerada ("Shot 1: …"),
// con marca de tiempo de INICIO entre corchetes ("[0s]", "[3s]"). Los rangos
// tipo "[00-03s]" no son el formato documentado y fijar segundos exactos puede
// degradar el resultado, por eso las marcas son opcionales.
// ---------------------------------------------------------------------------

function videoMaxDuration() {
  return state.video.duration === -1 ? 30 : state.video.duration || currentVideoModel()?.durations?.at(-1) || 10;
}

function shotListEven(count = state.shotList.length) {
  const total = videoMaxDuration();
  const n = Math.max(1, count);
  const base = Math.floor((total / n) * 10) / 10;
  const rows = Array.from({ length: n }, () => base);
  // el resto se lo lleva la última toma para cerrar justo en el total
  rows[n - 1] = Math.round((total - base * (n - 1)) * 10) / 10;
  return rows;
}

function renderShotList() {
  const total = videoMaxDuration();
  const used = Math.round(state.shotList.reduce((sum, d) => sum + d, 0) * 10) / 10;
  $('#shotListTotal').textContent = tr('create.shotList.summary', { count: state.shotList.length, used: fmtSec(used), total: fmtSec(total) });
  const warn = $('#shotListWarn');
  warn.textContent = used > total ? tr('create.shotList.over', { duration: fmtSec(Math.round((used - total) * 10) / 10) })
    : used < total ? tr('create.shotList.remaining', { duration: fmtSec(Math.round((total - used) * 10) / 10) }) : '';
  warn.className = 'hint' + (used > total ? ' warn' : '');

  let at = 0;
  $('#shotListRows').innerHTML = state.shotList.map((dur, i) => {
    const start = Math.round(at * 10) / 10;
    at = Math.round((at + dur) * 10) / 10;
    // los rangos se muestran tal cual son (sin recortarlos al clip): si una
    // toma queda fuera, se marca en rojo en vez de mostrar un rango invertido
    const over = at > total;
    return `<div class="shot-list-row${over ? ' over' : ''}">
      <span class="shot-list-n">Shot ${i + 1}</span>
      <span class="shot-list-range">${fmtSec(start)} → ${fmtSec(at)}${start >= total ? ` · ${esc(tr('create.shotList.outside'))}` : over ? ` · ${esc(tr('create.shotList.cut'))}` : ''}</span>
      <span class="num-field">
        <input type="number" min="0.5" max="${total}" step="0.5" value="${dur}" data-shotdur="${i}">
        <span class="num-steps">
          <button type="button" class="num-step" data-shotstep="${i}:1" title="${esc(tr('create.shotList.more'))}">${IC('right')}</button>
          <button type="button" class="num-step" data-shotstep="${i}:-1" title="${esc(tr('create.shotList.less'))}">${IC('right')}</button>
        </span>
      </span> s
      <button class="mini-btn danger" data-shotdel="${i}" title="${esc(tr('create.refs.remove'))}">×</button>
    </div>`;
  }).join('');
  $('#shotListRows').querySelectorAll('[data-shotdur]').forEach((input) => input.addEventListener('change', () => {
    const i = Number(input.dataset.shotdur);
    state.shotList[i] = Math.max(0.5, Math.min(total, Number(input.value) || 0.5));
    renderShotList();
  }));
  $('#shotListRows').querySelectorAll('[data-shotstep]').forEach((b) => b.addEventListener('click', () => {
    const [i, dir] = b.dataset.shotstep.split(':').map(Number);
    state.shotList[i] = Math.max(0.5, Math.min(total, Math.round((state.shotList[i] + dir * 0.5) * 10) / 10));
    renderShotList();
  }));
  $('#shotListRows').querySelectorAll('[data-shotdel]').forEach((b) => b.addEventListener('click', () => {
    state.shotList.splice(Number(b.dataset.shotdel), 1);
    if (!state.shotList.length) state.shotList = shotListEven(1);
    renderShotList();
  }));
  $('#shotListPreview').textContent = shotListText();
}

const fmtSec = (s) => `${Number.isInteger(s) ? s : s.toFixed(1)}s`;

function shotListText() {
  const marks = $('#shotListMarks').checked;
  let at = 0;
  return state.shotList.map((dur, i) => {
    const line = `${marks ? `[${fmtSec(at)}] ` : ''}Shot ${i + 1}: `;
    at = Math.round((at + dur) * 10) / 10;
    return line;
  }).join('\n');
}

function openShotList() {
  if (!state.shotList.length) state.shotList = shotListEven(3);
  $('#shotListPanel').hidden = false;
  renderShotList();
}

$('#btnShotList').addEventListener('click', () => {
  const panel = $('#shotListPanel');
  if (panel.hidden) openShotList(); else panel.hidden = true;
});
$('#shotListClose').addEventListener('click', () => { $('#shotListPanel').hidden = true; });
$('#shotListMarks').addEventListener('change', renderShotList);
$('#shotListAdd').addEventListener('click', () => {
  // la toma nueva ocupa lo que quede libre del clip: así no se pasa sola
  const total = videoMaxDuration();
  const used = state.shotList.reduce((sum, d) => sum + d, 0);
  const free = Math.round((total - used) * 10) / 10;
  if (free < 0.5) {
    // ya no entra: se reparte todo de nuevo entre una toma más
    state.shotList = shotListEven(state.shotList.length + 1);
    toast(tr('create.shotList.redistributed'));
  } else {
    state.shotList.push(Math.min(free, 2));
  }
  renderShotList();
});
$('#shotListEven').addEventListener('click', () => {
  state.shotList = shotListEven(state.shotList.length);
  renderShotList();
});
$('#shotListInsert').addEventListener('click', () => {
  const text = shotListText();
  const current = promptBox.value.trimEnd();
  promptBox.value = current ? `${current}\n\n${text}` : text;
  renderHighlight();
  $('#shotListPanel').hidden = true;
  // el cursor queda al final de la primera toma, listo para escribir
  const firstEnd = promptBox.value.indexOf('\n', promptBox.value.length - text.length);
  const pos = firstEnd === -1 ? promptBox.value.length : firstEnd;
  promptBox.focus();
  promptBox.setSelectionRange(pos, pos);
  toast(tr('create.shotList.inserted', { count: state.shotList.length }));
});

// ---------------------------------------------------------------------------
// panel "Toma del guion": consulta de qué hay que generar, sin salir de Crear
// ---------------------------------------------------------------------------

function shotPanelScripts() {
  return state.scripts.filter((sc) => sc.seriesId === $('#shotPanelSeries').value);
}

// recuerda en qué serie/guion/toma quedó el panel, para no re-navegar cada vez
function loadShotPanel() {
  try { return JSON.parse(localStorage.getItem('shotPanelState') || '{}'); } catch { return {}; }
}
function saveShotPanel() {
  try {
    localStorage.setItem('shotPanelState', JSON.stringify({
      seriesId: $('#shotPanelSeries').value,
      scriptId: $('#shotPanelScript').value,
      shot: $('#shotPanelShot').value
    }));
  } catch { /* localStorage no disponible */ }
}
function restoreSelect(sel, value) {
  if (value && [...sel.options].some((o) => o.value === value)) sel.value = value;
}

function shotPanelCurrent() {
  const sc = state.scripts.find((x) => x.id === $('#shotPanelScript').value);
  if (!sc) return null;
  const [si, hi] = String($('#shotPanelShot').value || '').split(':').map(Number);
  const scene = sc.scenes[si];
  const shot = scene?.shots[hi];
  return shot ? { script: sc, scene, shot, si, hi } : null;
}

function renderShotPanelSeries() {
  sortEntities();
  const sel = $('#shotPanelSeries');
  const withScripts = state.series.filter((s) => state.scripts.some((sc) => sc.seriesId === s.id));
  sel.innerHTML = withScripts.map((s) => `<option value="${s.id}">${esc(s.title)}</option>`).join('');
  restoreSelect(sel, loadShotPanel().seriesId);
  renderShotPanelScripts();
}

function renderShotPanelScripts() {
  const sel = $('#shotPanelScript');
  sel.innerHTML = shotPanelScripts().map((sc) => `<option value="${sc.id}">${esc(sc.title)}</option>`).join('');
  restoreSelect(sel, loadShotPanel().scriptId);
  renderShotPanelShots();
}

function renderShotPanelShots() {
  const sc = state.scripts.find((x) => x.id === $('#shotPanelScript').value);
  const options = [];
  (sc?.scenes || []).forEach((scene, si) => scene.shots.forEach((shot, hi) => {
    options.push(`<option value="${si}:${hi}">${esc(tr('create.shotPanel.option', { scene: si + 1, shot: hi + 1, location: (scene.location || tr('create.shotPanel.noLocation')).slice(0, 40) }))}</option>`);
  }));
  $('#shotPanelShot').innerHTML = options.join('');
  restoreSelect($('#shotPanelShot'), loadShotPanel().shot);
  renderShotPanelBody();
}

function renderShotPanelBody() {
  const body = $('#shotPanelBody');
  const current = shotPanelCurrent();
  if (!current) {
    body.innerHTML = `<div class="hint">${esc(tr('create.shotPanel.empty'))}</div>`;
    return;
  }
  const { script, scene, shot, si, hi } = current;
  saveShotPanel(); // recuerda esta serie/guion/toma para la próxima vez
  const serie = state.series.find((s) => s.id === script.seriesId);
  body.innerHTML = `
    <div class="shot-panel-head">
      <strong>${esc(tr('create.shotPanel.heading', { scene: si + 1, shot: hi + 1 }))}</strong>
      <span class="sb-slug">${esc(`${scene.intExt}. ${(scene.location || '').toUpperCase()} — ${scene.timeOfDay}`)}</span>
      <span class="sb-shot-specs">${esc(shot.size)} · ${esc(shot.lens)}${serie ? ` · ${esc(serie.format)}` : ''}</span>
    </div>
    ${shot.camera ? `<div class="sb-camera">${esc(shot.camera)}</div>` : ''}
    ${shot.items.length ? `<div class="sb-items">${shot.items.map(sbItemLine).join('')}</div>` : ''}
    ${sbPromptView(shot)}
    ${(shot.assetKeys || []).length ? `<div class="sb-assets" data-shotpanelstrip="1">${shot.assetKeys.map((k) =>
      `<button class="script-asset-thumb" data-k="${esc(k)}" title="${esc(k)}">${seriesAssetThumb(k)}</button>`).join('')}</div>` : ''}
    <div class="shot-panel-actions">
      ${shot.prompt ? `<button class="mini-btn" id="shotPanelUsePrompt">${IC('copy')} ${esc(tr('create.shotPanel.usePrompt'))}</button>` : ''}
      <button class="mini-btn" id="shotPanelCopyDesc">${IC('copy')} ${esc(tr('create.shotPanel.copyDescription'))}</button>
    </div>`;
  body.querySelectorAll('.script-asset-thumb').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.k;
    if (!key.startsWith('audio/')) openLightbox(key, (shot.assetKeys || []).filter((x) => !x.startsWith('audio/')));
  }));
  $('#shotPanelUsePrompt')?.addEventListener('click', () => {
    promptBox.value = shot.prompt;
    renderHighlight();
    promptBox.focus();
    toast(tr('create.shotPanel.loaded'));
  });
  $('#shotPanelCopyDesc')?.addEventListener('click', () => {
    const text = [
      `${scene.intExt}. ${(scene.location || '').toUpperCase()} — ${scene.timeOfDay}`,
      `${shot.size} · ${shot.lens}${shot.camera ? ` · ${shot.camera}` : ''}`,
      ...shot.items.map((item) => item.kind === 'dialogue' ? `${item.character}: ${item.text}` : item.text)
    ].join('\n');
    copyPrompt(text);
  });
}

function moveShotPanel(delta) {
  const sel = $('#shotPanelShot');
  const next = sel.selectedIndex + delta;
  if (next < 0 || next >= sel.options.length) return;
  sel.selectedIndex = next;
  renderShotPanelBody();
}

$('#btnShotPanel').addEventListener('click', () => {
  const panel = $('#shotPanel');
  const show = panel.hidden;
  panel.hidden = !show;
  $('#btnShotPanel').classList.toggle('active', show);
  if (show) renderShotPanelSeries();
});
$('#shotPanelSeries').addEventListener('change', renderShotPanelScripts);
$('#shotPanelScript').addEventListener('change', renderShotPanelShots);
$('#shotPanelShot').addEventListener('change', renderShotPanelBody);
$('#shotPanelPrev').addEventListener('click', () => moveShotPanel(-1));
$('#shotPanelNext').addEventListener('click', () => moveShotPanel(1));

// ---------------------------------------------------------------------------
// generación
// ---------------------------------------------------------------------------

async function generate() {
  const prompt = creationReferencePrompt(promptBox.value.trim());
  const isImage = state.mode === 'image';
  const isVideo = state.mode === 'video';
  const isMusic = state.mode === 'music';
  const isComfy = state.mode === 'comfyui';
  // validación del prompt según el modo (en música instrumental no hay letra)
  if (isMusic) {
    const mm = state.music;
    if (mm.customMode && !mm.style.trim()) return toast(tr('create.validation.musicStyle'), 'err');
    if (mm.customMode && !mm.title.trim()) return toast(tr('create.validation.musicTitle'), 'err');
    if (mm.customMode && !mm.instrumental && !prompt) return toast(tr('create.validation.musicLyrics'), 'err');
    if (!mm.customMode && !prompt) return toast(tr('create.validation.musicDescription'), 'err');
  } else if (!prompt) {
    return toast(tr('create.validation.prompt'), 'err');
  }
  if (isComfy && !state.comfyui.workflowId) return toast(tr('create.validation.workflow'), 'err');
  if (isComfy) {
    const missing = missingComfyRequiredRefs();
    if (missing.length) return toast(tr('create.validation.workflowRefs', { refs: missing.join(', ') }), 'err');
  }
  const voiceId = state.voiceId;
  const voice = (state.voices || []).find((v) => v.id === voiceId);
  const audioModel = (state.audioModels || []).find((candidate) => candidate.id === state.audioModelId) || state.audioModels?.[0];
  const model = isVideo ? currentVideoModel() : currentModel();
  const isHeyGen = isVideo && model?.provider === 'heygen';
  const isH3 = isVideo && model?.provider === 'minimax';
  const isOmni = isVideo && model?.provider === 'omni';
  const isSeedance25 = isVideo && Boolean(model?.seedance25);
  if (isImage && model?.openaiLatest && state.refs.length && ['svg', 'gif'].includes(readOpenaiOptions($('#openaiImageOptions')).format)) {
    return toast(tr('errors.openaiFormatNoReferences'), 'err');
  }
  if (isImage && state.refs.length < (model?.minRefs || 0)) {
    return toast(tr('create.validation.minImages', { model: model.name, count: model.minRefs }), 'err');
  }
  if (isHeyGen && model.requiresRegisteredCharacter && !state.video.heygenAvatarId) {
    return toast(tr('create.validation.heygenAvatar'), 'err');
  }
  if (isHeyGen && !model.requiresRegisteredCharacter) {
    if (state.refs.length !== 1 || state.refs[0].key.startsWith('asset://')) return toast(tr('create.validation.oneImage'), 'err');
    if (!state.video.heygenVoiceId.trim()) return toast(tr('create.validation.heygenVoice'), 'err');
  }
  if (isHeyGen && state.video.heygenAuthMode === 'oauth' && !state.heygenOAuth.connected) return toast(tr('create.validation.heygenOauth'), 'err');
  if (isHeyGen && state.video.heygenAuthMode === 'key' && !state.config?.keys?.heygen) return toast(tr('create.validation.heygenKey'), 'err');
  if (isVideo && model?.happywan) {
    if (!state.config?.keys?.qwen) return toast(tr('errors.qwenKey'), 'err');
    const counts = state.refs.reduce((n, ref) => (n[referenceKind(ref)]++, n), { image: 0, video: 0, audio: 0 });
    const limits = model.mediaLimits;
    if (counts.image > limits.image || counts.video > limits.video || counts.audio > limits.audio || state.refs.length > limits.total) {
      return toast(tr('create.validation.seedanceModelLimits', { model: model.name, ...limits }), 'err');
    }
    if (['first', 'frames'].includes(state.video.mode) && (counts.video || counts.audio || counts.image !== (state.video.mode === 'first' ? 1 : 2))) return toast(tr('errors.wanFrames'), 'err');
    if (state.video.mode === 'edit' && !counts.video) return toast(tr('errors.wanEditSource'), 'err');
    if (state.video.mode === 'extend' && (counts.video !== 1 || counts.image || counts.audio)) return toast(tr('errors.wanExtendSource'), 'err');
  } else if (isVideo && model?.provider === 'wan') {
    if (!state.config?.keys?.qwen) return toast(tr('errors.qwenKey'), 'err');
    const counts = state.refs.reduce((n, ref) => (n[referenceKind(ref)]++, n), { image: 0, video: 0, audio: 0 });
    if (counts.image > 10 || counts.video > 5 || counts.audio > 5) return toast(tr('errors.wanReferences'), 'err');
    if (state.video.mode !== 'reference' && (counts.video || counts.audio || counts.image !== (state.video.mode === 'first' ? 1 : 2))) return toast(tr('errors.wanFrames'), 'err');
  }
  if (isVideo && model?.provider === 'wavespeed') {
    if (!state.config?.keys?.wavespeed) return toast(tr('errors.wavespeedKey'), 'err');
    const counts = state.refs.reduce((n, ref) => (n[referenceKind(ref)]++, n), { image: 0, video: 0, audio: 0 });
    if (counts.image > 10 || counts.video > 5 || counts.audio > 5) return toast(tr('errors.wavespeedReferences'), 'err');
    if (state.video.mode !== 'reference' && (counts.video || counts.audio || counts.image !== (state.video.mode === 'first' ? 1 : 2))) return toast(tr('errors.wavespeedFrames'), 'err');
  }
  if (isVideo && model?.provider === 'heygen-scene' && !state.config?.keys?.heygen) return toast(tr('create.validation.heygenKey'),'err');
  if (isH3 && !state.config?.keys?.minimax) return toast(tr('create.validation.minimaxKey'), 'err');
  if (model?.provider === 'siray' && !state.config?.keys?.siray) return toast(tr('errors.sirayKey'), 'err');
  if (isOmni && !state.config?.keys?.gemini) return toast(tr('create.validation.geminiKey'), 'err');
  if (isSeedance25 && !state.config?.keys?.ark) return toast(tr('create.validation.arkKey'), 'err');
  if (isH3) {
    const counts = state.refs.reduce((out, ref) => {
      out[referenceKind(ref)] += 1;
      return out;
    }, { image: 0, video: 0, audio: 0 });
    if (state.video.mode === 'frames' && (counts.video || counts.audio)) return toast(tr('create.validation.framesImages'), 'err');
    if (counts.image > 9 || counts.video > 3 || counts.audio > 3 || state.refs.length > 12) return toast(tr('create.validation.h3Limits'), 'err');
    if (state.video.mode === 'reference' && counts.audio && !counts.image && !counts.video) return toast(tr('create.validation.h3Audio'), 'err');
  }
  if (isSeedance25) {
    const counts = state.refs.reduce((out, ref) => {
      out[referenceKind(ref)] += 1;
      return out;
    }, { image: 0, video: 0, audio: 0 });
    if (state.video.mode === 'frames' && (counts.video || counts.audio)) return toast(tr('create.validation.framesImages'), 'err');
    const limits = model.mediaLimits;
    if (counts.image > limits.image || counts.video > limits.video || counts.audio > limits.audio || state.refs.length > limits.total) {
      return toast(tr('create.validation.seedanceModelLimits', { model: model.name, ...limits }), 'err');
    }
  }
  if (isOmni) {
    const counts = state.refs.reduce((out, ref) => {
      out[referenceKind(ref)] += 1;
      return out;
    }, { image: 0, video: 0, audio: 0 });
    if (counts.audio) return toast(tr('create.validation.omniAudio'), 'err');
    if (counts.image > 6 || counts.video > 3 || state.refs.length > 9) return toast(tr('create.validation.omniLimits'), 'err');
    if (state.video.mode === 'frames' && (counts.image !== 2 || counts.video)) return toast(tr('create.validation.omniFrames'), 'err');
    const conversation = ['edit', 'extend'].includes(state.video.mode);
    const linked = Boolean(state.video.omniPreviousInteractionId);
    if (conversation && !linked && counts.video !== 1) {
      return toast(tr('create.validation.omniSource', { action: tr(state.video.mode === 'edit' ? 'create.validation.edit' : 'create.validation.extend') }), 'err');
    }
    if (conversation && linked && counts.video) return toast(tr('create.validation.omniConversationVideo'), 'err');
    if (state.video.mode === 'reference' && state.video.duration > model.omniLimits.shortClipSeconds && counts.video > model.omniLimits.longClipVideoRefs) {
      return toast(tr('create.validation.omniLongClipVideos'), 'err');
    }
    if (state.video.mode === 'extend' && linked
      && state.video.omniCumulativeDuration + state.video.duration > model.omniLimits.extendTotalSeconds) {
      return toast(tr('create.validation.omniDuration'), 'err');
    }
  }
  if (isVideo && !isHeyGen && state.video.mode === 'frames' && state.refs.length !== 2) {
    return toast(tr('create.validation.framesExact'), 'err');
  }
  // las etiquetas se estampan acá, sobre copias: el asset guardado queda limpio
  const refsUsed = isImage ? state.refs : isVideo ? state.refs.slice(0, activeRefLimit()) : [];
  const labeledRefs = await buildCreationLabeledRefs(refsUsed, model, isVideo);
  const comfyBuild = isComfy ? buildComfyGenerationBody(prompt) : null;
  const job = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    status: 'queued', prompt, createdAt: Date.now(),
    label: isImage ? `${model.name} · ${state.resolution} · ×${state.batch}`
      : isVideo ? `${model.name} · ${state.video.resolution}${isHeyGen ? '' : ` · ${videoDurationLabel(model, state.video.duration)}`}`
      : isMusic ? `Suno ${state.music.version}${state.music.instrumental ? ` · ${tr('create.queue.instrumental')}` : ''}`
      : isComfy ? comfyJobLabel()
      : `${audioModel?.name || 'ElevenLabs'} · ${voice?.name || tr('create.history.voiceFallback')}`,
    path: isImage ? '/api/generate/image' : isVideo ? '/api/generate/video' : isMusic ? '/api/generate/music' : isComfy ? '/api/generate/comfyui' : '/api/generate/audio',
    body: isImage ? {
      modelId: state.modelId, prompt, aspectRatio: state.aspectRatio,
      resolution: state.resolution, batch: state.batch,
      sirayOptions: model.provider === 'siray' ? state.sirayOptions?.[model.id] || {} : undefined,
      refs: state.refs.map((r) => r.key), labeledRefs,
      ...(model.openaiExtended ? { openaiImage: readOpenaiOptions($('#openaiImageOptions')) } : {}), ...(model.provider === 'qwen' ? { qwenImage: readQwenOptions($('#qwenImageOptions')) } : {}),
      ...(model.provider === 'minimax' ? { minimaxImage: readMinimaxImageOptions($('#minimaxImageOptions')) } : {}),
      ...(model.backgrounds ? { seedreamImage: readSeedreamImageOptions($('#seedreamImageOptions')) } : {})
    } : isVideo ? {
      modelId: state.video.modelId, prompt, mode: state.video.mode,
      heygenSceneOptions: model.provider === 'heygen-scene' ? state.video.heygenSceneOptions || {} : undefined,
      sirayOptions: model.provider === 'siray' ? state.sirayOptions?.[model.id] || {} : undefined,
      aspectRatio: state.video.aspectRatio, resolution: state.video.resolution,
      duration: state.video.duration, audio: state.video.audio,
      avoidMusic: state.video.avoidMusic !== false,
      ...(model.provider === 'wan' ? { wanOptions: { seed: $('#wanSeed').value,
        promptExtend: $('#wanPromptExtend').checked, watermark: $('#wanWatermark').checked,
        contextType: $('#wanContextType').value, contextUrl: state.video.mode === 'reference' && !model.happywan ? $('#wanContextUrl').value.trim() : '',
        returnLastFrame: Boolean(model.returnsLastFrame) && $('#wanLastFrame').checked } } : {}),
      refs: state.refs.slice(0, activeRefLimit()).map((r) => r.key), labeledRefs,
      refKinds: state.refs.slice(0, activeRefLimit()).map(referenceKind),
      h3ContextIr: isH3 && state.video.h3ContextIr,
      omniPreviousInteractionId: isOmni && ['edit', 'extend'].includes(state.video.mode) ? state.video.omniPreviousInteractionId : '',
      omniSourceHistoryId: isOmni && ['edit', 'extend'].includes(state.video.mode) ? state.video.omniSourceHistoryId : '',
      heygenAuthMode: state.video.heygenAuthMode,
      heygenAvatarId: state.video.heygenAvatarId,
      heygenVoiceId: state.video.heygenVoiceId,
      heygenMotionPrompt: state.video.heygenMotionPrompt,
      heygenExpressiveness: state.video.heygenExpressiveness
    } : isMusic ? {
      model: state.music.version, prompt,
      style: state.music.style, title: state.music.title,
      instrumental: state.music.instrumental, customMode: state.music.customMode
    } : isComfy ? comfyBuild.body : {
      text: prompt,
      audioModelId: audioModel?.id || state.audioModelId,
      voiceId,
      voiceName: voice?.name || ''
    }
  };
  job.body.referenceTagsEnabled = state.referenceTagsEnabled;
  job.body.referenceLabels = state.refs.map(ref => ref.label || '');
  if (isHeyGen) job.body.idempotencyKey = job.id;
  if (isVideo && model?.provider === 'wan') job.body.wanClientId = job.id;
  if (model?.provider === 'siray') job.body.sirayClientId = job.id;
  if (model?.provider === 'nezhagate') job.body.nezhagateClientId = job.id;
  if (model?.provider === 'wavespeed') job.body.wavespeedClientId = job.id;
  if (isComfy && state.comfyui.loop) { job.comfyLoop = true; job.loopPrompt = prompt; }
  state.generationJobs.unshift(job);
  renderGenerationQueue();
  pumpGenerationQueue();
  if (isComfy) applyComfyPostIncrement(comfyBuild.postIncrement);
  toast(tr('create.queue.added'));
}

let heygenSceneSyncBusy = false;
async function syncHeygenSceneJobs() {
  if(heygenSceneSyncBusy || document.hidden || !state.config?.keys?.heygen)return;
  heygenSceneSyncBusy=true;
  try {
    const result=await api('/api/generate/heygen-scene/status',{task:false});
    const local=state.generationJobs.some(job=>job.body?.modelId==='heygen-video-1' && job.status==='running');
    for(const pending of result.jobs || []) {
      let job=state.generationJobs.find(item=>item.id==='heygen-scene-'+pending.id);
      if(!job && (pending.failed || local))continue;
      if(!job){job={id:'heygen-scene-'+pending.id,recoveredHeygenScene:true,label:'HeyGen Video 1.0',mode:'video',prompt:pending.prompt,startedAt:pending.createdAt};state.generationJobs.unshift(job);}
      job.heygenSceneTaskId=pending.taskId;job.status=pending.failed?'error':'running';job.error=pending.failed?tr('errors.heygenSceneFailed'):'';
    }
    let changed=false;
    for(const entry of result.entries || []) {
      const job=state.generationJobs.find(item=>item.recoveredHeygenScene && item.heygenSceneTaskId===entry.heygenSceneTaskId);
      if(job){job.status='done';job.entry=entry;job.error='';}
      if(!local && !state.history.some(item=>item.id===entry.id)){state.history.unshift(entry);changed=true;}
    }
    if(changed){state.history.sort((a,b)=>b.ts-a.ts);renderHistory();} renderGenerationQueue();
  } catch {} finally {heygenSceneSyncBusy=false;}
}
setInterval(syncHeygenSceneJobs,10000);
let wanSyncBusy = false;
async function syncWanGenerationJobs() {
  if (wanSyncBusy || document.hidden || !state.config) return;
  wanSyncBusy = true;
  try {
    const result = await api('/api/generate/wan/status', { task: false });
    for (const pending of result.jobs || []) {
      const model = state.videoModels.find(model => model.id === pending.modelId);
      if (model?.provider !== 'wan' || !pending.taskId) continue;
      let job = state.generationJobs.find(item => item.recoveredWan
        ? item.wanTaskId === pending.taskId
        : item.body?.modelId === pending.modelId && (item.id === pending.clientId || item.wanTaskId === pending.taskId));
      // Old failures are not new jobs. Still report failure when a recovered
      // running task transitions to failed; dismissing it then stays dismissed.
      if (!job && pending.failed) continue;
      if (!job) {
        job = { id: 'wan-' + pending.id, recoveredWan: true, mode: 'video',
          label: model.name, prompt: pending.prompt,
          startedAt: pending.createdAt, status: 'running' };
        state.generationJobs.unshift(job);
      }
      job.wanTaskId = pending.taskId;
      if (job.recoveredWan) {
        job.status = pending.failed ? 'error' : 'running';
        job.error = pending.failed ? tr('wan.recoveryFailed') : '';
      }
    }
    let changed = false;
    for (const entry of result.entries || []) {
      if (!entry.wanTaskId || state.videoModels.find(model => model.id === entry.modelId)?.provider !== 'wan') continue;
      const job = state.generationJobs.find(item => item.wanTaskId === entry.wanTaskId);
      if (job?.recoveredWan) { job.entry = entry; job.status = 'done'; job.error = ''; }
      // Locally running requests insert their own history entry when they resolve.
      if (job && !job.recoveredWan) continue;
      if (!state.history.some(item => item.id === entry.id)) { state.history.unshift(entry); changed = true; }
    }
    if (changed) { state.history.sort((a, b) => b.ts - a.ts); renderHistory(); }
    renderGenerationQueue();
  } catch { /* A subsequent read-only poll retries; it never submits a generation. */ }
  finally { wanSyncBusy = false; }
}

let siraySyncBusy = false;
async function syncSirayGenerationJobs() {
  if (siraySyncBusy || document.hidden || !state.config?.keys?.siray) return;
  siraySyncBusy = true;
  try {
    const result = await api('/api/generate/siray/status', { task: false });
    for (const pending of result.jobs || []) {
      const model = [...state.models, ...state.videoModels].find(item => item.id === pending.modelId);
      if (model?.provider !== 'siray') continue;
      let job = state.generationJobs.find(item => item.sirayTaskId === pending.taskId || item.id === pending.clientId);
      if (!job && pending.failed) continue;
      if (!job) {
        job = { id: 'siray-' + pending.id, recoveredSiray: true, mode: model.durations ? 'video' : 'image',
          label: model.name, prompt: pending.prompt, startedAt: pending.createdAt, status: 'running' };
        state.generationJobs.unshift(job);
      }
      job.sirayTaskId = pending.taskId;
      if (job.recoveredSiray && pending.failed) { job.status = 'error'; job.error = tr('errors.sirayRequest', { detail: pending.taskId }); }
    }
    let changed = false;
    for (const entry of result.entries || []) {
      const job = state.generationJobs.find(item => item.sirayTaskId === entry.sirayTaskId);
      if (job && !job.recoveredSiray) continue;
      if (job) { job.status = 'done'; job.entry = entry; job.error = ''; }
      if (!state.history.some(item => item.id === entry.id)) { state.history.unshift(entry); changed = true; }
    }
    if (changed) { state.history.sort((a, b) => b.ts - a.ts); renderHistory(); }
    renderGenerationQueue();
  } catch { /* Read-only retry; never resubmit a generation. */ }
  finally { siraySyncBusy = false; }
}

let nezhagateSyncBusy = false;
async function syncNezhaGateGenerationJobs() {
  if (nezhagateSyncBusy || document.hidden || !state.config?.keys?.nezhagate) return;
  nezhagateSyncBusy = true;
  try {
    const result = await api('/api/generate/nezhagate/status', { task: false });
    for (const pending of result.jobs || []) {
      const model = state.videoModels.find(item => item.id === pending.modelId);
      if (model?.provider !== 'nezhagate') continue;
      let job = state.generationJobs.find(item => item.nezhagateTaskId === pending.taskId || item.id === pending.clientId);
      if (!job && pending.failed) continue;
      if (!job) {
        job = { id: 'nezhagate-' + pending.id, recoveredNezhaGate: true, mode: 'video',
          label: model.name, prompt: pending.prompt, startedAt: pending.createdAt, status: 'running' };
        state.generationJobs.unshift(job);
      }
      job.nezhagateTaskId = pending.taskId;
      if (job.recoveredNezhaGate && pending.failed) { job.status = 'error'; job.error = tr('errors.nezhagateRequest', { detail: pending.taskId }); }
    }
    let changed = false;
    for (const entry of result.entries || []) {
      const job = state.generationJobs.find(item => item.nezhagateTaskId === entry.nezhagateTaskId);
      if (job && !job.recoveredNezhaGate) continue;
      if (job) { job.status = 'done'; job.entry = entry; job.error = ''; }
      if (!state.history.some(item => item.id === entry.id)) { state.history.unshift(entry); changed = true; }
    }
    if (changed) { state.history.sort((a, b) => b.ts - a.ts); renderHistory(); }
    renderGenerationQueue();
  } catch { /* Read-only retry; never resubmit a generation. */ }
  finally { nezhagateSyncBusy = false; }
}

// MAGI-2 jobs that finished while the request was cut (reload or restart) show up from the server.
let wavespeedSyncBusy = false;
async function syncWaveSpeedGenerationJobs() {
  if (wavespeedSyncBusy || document.hidden || !state.config?.keys?.wavespeed) return;
  wavespeedSyncBusy = true;
  try {
    const result = await api('/api/generate/wavespeed/status', { task: false });
    for (const pending of result.jobs || []) {
      const model = state.videoModels.find(item => item.id === pending.modelId);
      if (model?.provider !== 'wavespeed') continue;
      let job = state.generationJobs.find(item => item.wavespeedTaskId === pending.taskId || item.id === pending.clientId);
      if (!job && pending.failed) continue;
      if (!job) {
        job = { id: 'wavespeed-' + pending.id, recoveredWaveSpeed: true, mode: 'video',
          label: model.name, prompt: pending.prompt, startedAt: pending.createdAt, status: 'running' };
        state.generationJobs.unshift(job);
      }
      job.wavespeedTaskId = pending.taskId;
      if (job.recoveredWaveSpeed && pending.failed) { job.status = 'error'; job.error = tr('errors.wavespeedFailed', { detail: pending.taskId }); }
    }
    let changed = false;
    for (const entry of result.entries || []) {
      const job = state.generationJobs.find(item => item.wavespeedTaskId === entry.wavespeedTaskId);
      if (job && !job.recoveredWaveSpeed) continue;
      if (job) { job.status = 'done'; job.entry = entry; job.error = ''; }
      if (!state.history.some(item => item.id === entry.id)) { state.history.unshift(entry); changed = true; }
    }
    if (changed) { state.history.sort((a, b) => b.ts - a.ts); renderHistory(); }
    renderGenerationQueue();
  } catch { /* Read-only retry; never resubmit a generation. */ }
  finally { wavespeedSyncBusy = false; }
}

function pumpGenerationQueue() {
  while (state.activeGenerations < 3) {
    const job = [...state.generationJobs].reverse().find((item) => item.status === 'queued');
    if (!job) break;
    runGenerationJob(job);
  }
}

async function runGenerationJob(job) {
  job.status = 'running';
  job.startedAt = Date.now();
  state.activeGenerations += 1;
  renderGenerationQueue();
  let progressTimer = null;
  if (job.body?.genId) {
    progressTimer = setInterval(async () => {
      try {
        const p = await api(`/api/generate/progress?id=${encodeURIComponent(job.body.genId)}`, { task: false });
        if (p.total > 0) { job.progress = p; renderGenerationQueue(); }
      } catch {}
    }, 700);
  }
  try {
    const entry = await api(job.path, { method: 'POST', body: job.body });
    job.status = 'done'; job.entry = entry; job.finishedAt = Date.now();
    // Un workflow de ComfyUI con más de un nodo de salida (ej. imagen + audio
    // en el mismo grafo) devuelve entradas hermanas ya guardadas en el
    // historial del servidor — hay que sumarlas acá también.
    if (entry.siblingEntries?.length) state.history.unshift(...entry.siblingEntries);
    state.history.unshift(entry);
    showEntry(entry);
    renderHistory();
    const costTxt = entry.cost ? ` — $${entry.cost.toFixed(3)}` : '';
    if (entry.errors?.length) toast(tr('create.queue.partial', { count: entry.errors.length, error: i18n.errorMessage(entry.errors[0]) }), 'err');
    else if (job.kind === 'h3-promotion') toast(tr('create.queue.promoted', { cost: costTxt }));
    else toast(tr('create.queue.generated', { cost: costTxt }));
  } catch (e) {
    job.status = 'error'; job.error = e.message; job.finishedAt = Date.now();
    if (job.kind === 'h3-promotion' && state.currentEntry?.id === job.body?.historyId) {
      showEntry(state.currentEntry);
    }
    toast(e.message, 'err');
    if (job.comfyLoop && state.comfyui.loop) {
      state.comfyui.loop = false;
      $('#comfyLoopToggle').checked = false;
      toast(tr('create.queue.loopStopped'), 'err');
    }
  } finally {
    if (progressTimer) clearInterval(progressTimer);
    job.progress = null;
    state.activeGenerations -= 1;
    renderGenerationQueue();
    pumpGenerationQueue();
    if (job.status === 'done' && job.comfyLoop && state.comfyui.loop) queueComfyLoopJob(job.loopPrompt);
  }
}

function renderGenerationQueue() {
  const box = $('#generationQueue');
  box.hidden = !state.generationJobs.length;
  if (box.hidden) return;
  const active = state.generationJobs.filter((j) => j.status === 'running').length;
  const queued = state.generationJobs.filter((j) => j.status === 'queued').length;
  box.innerHTML = `<div class="generation-queue-head"><span>${esc(tr('create.queue.title'))}</span><span>${esc(tr('create.queue.summary', { active, queued }))}</span></div>`
    + state.generationJobs.slice(0, 12).map((job) => `<div class="generation-job ${job.status}" data-job="${job.id}">
      <div class="job-status">${job.status === 'queued' ? 'Ⅱ' : job.status === 'running' ? '●' : job.status === 'done' ? '✓' : '!'}</div>
      <div class="job-main">
        <div class="job-title">${esc(job.label)}${job.progress?.total ? ` · ${esc(tr('create.queue.step', { current: job.progress.current, total: job.progress.total }))}` : ''}</div>
        ${job.progress?.total ? `<div class="job-progress-bar"><div style="width:${Math.min(100, Math.round(job.progress.current / job.progress.total * 100))}%"></div></div>` : ''}
        <div class="job-prompt ${job.status === 'error' ? 'job-error' : ''}">${esc(job.error ? i18n.errorMessage(job.error) : job.prompt)}</div>
      </div>
      <div class="job-actions">${job.status === 'error' && job.error ? `<button class="mini-btn" data-job-act="error">${esc(tr('create.queue.errorDetails'))}</button>` : ''}${job.body &&['image', 'video', 'audio', 'music', 'comfyui'].includes((job.path || '').split('/').pop()) ? `<button class="mini-btn" data-job-act="restore">${esc(tr('recovery.restore'))}</button>` : ''}${job.entry ? `<button class="mini-btn" data-job-act="view">${esc(tr('create.queue.view'))}</button>` : ''}${['done','error'].includes(job.status) ? '<button class="icon-btn" data-job-act="dismiss">×</button>' : ''}</div>
    </div>`).join('');
  box.querySelectorAll('[data-job]').forEach((row) => row.querySelectorAll('[data-job-act]').forEach((button) => button.addEventListener('click', () => {
    const job = state.generationJobs.find((item) => item.id === row.dataset.job);
    if (button.dataset.jobAct === 'error' && job?.error) openErrorDetail(job.label, i18n.errorMessage(job.error) || String(job.error));
    if (button.dataset.jobAct === 'view' && job?.entry) showEntry(job.entry);
    if (button.dataset.jobAct === 'restore' && job?.body) restoreGenerationSettings({ kind: job.path.split('/').pop(), request: job.body }).catch(error => toast(error.message, 'err'));
    if (button.dataset.jobAct === 'dismiss') { state.generationJobs = state.generationJobs.filter((item) => item.id !== row.dataset.job); renderGenerationQueue(); }
  })));
}

// The queue row cuts long errors with an ellipsis; this shows the whole text, with clickable links.
function linkifiedText(text) {
  return String(text).split(/(https?:\/\/[^\s"'<>]+)/g).map((part, index) => {
    if (index % 2 === 0) return esc(part);
    const url = part.replace(/[.,;:)\]]+$/, '');
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>${esc(part.slice(url.length))}`;
  }).join('');
}

function openErrorDetail(label, message) {
  $('#errorDetailLabel').textContent = label || '';
  $('#errorDetailText').innerHTML = linkifiedText(message);
  $('#errorDetailModal').dataset.message = message;
  $('#errorDetailModal').hidden = false;
  $('#errorDetailClose').focus();
}

function closeErrorDetail() { $('#errorDetailModal').hidden = true; }
$('#errorDetailClose').addEventListener('click', closeErrorDetail);
$('#errorDetailDone').addEventListener('click', closeErrorDetail);
$('#errorDetailModal').addEventListener('click', (event) => { if (event.target.id === 'errorDetailModal') closeErrorDetail(); });
$('#errorDetailModal').addEventListener('keydown', (event) => { if (event.key === 'Escape') closeErrorDetail(); });
$('#errorDetailCopy').addEventListener('click', async () => {
  const text = $('#errorDetailModal').dataset.message || '';
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text; area.style.position = 'fixed'; area.style.opacity = '0';
    document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove();
  }
  toast(tr('create.queue.errorCopied'));
});

$('#btnGenerate').addEventListener('click', generate);
promptBox.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') generate();
});

// ---------------------------------------------------------------------------
// vista grande + historial
// ---------------------------------------------------------------------------

function existingH3Promotion(sourceId) {
  return state.history.find((item) => (
    item.modelId === 'minimax-h3'
    && item.resolution === '2K'
    && item.h3RegeneratedFrom === sourceId
  ));
}

function activeH3PromotionJob(sourceId) {
  return state.generationJobs.find((job) => (
    job.kind === 'h3-promotion'
    && job.body?.historyId === sourceId
    && ['queued', 'running'].includes(job.status)
  ));
}

function h3PromotionAction(entry) {
  if (entry.modelId !== 'minimax-h3' || entry.resolution !== '768P') return '';
  if (existingH3Promotion(entry.id)) {
    return `<button class="mini-btn accent" data-act="h3-2k-view">${IC('spark')} ${esc(tr('create.history.h3View'))}</button>`;
  }
  if (activeH3PromotionJob(entry.id)) {
    return `<button class="mini-btn accent" disabled>${IC('spark')} ${esc(tr('create.history.h3Running'))}</button>`;
  }
  return `<button class="mini-btn accent" data-act="h3-2k">${IC('spark')} ${esc(tr('create.history.h3Promote'))}</button>`;
}

const OMNI_UPSCALE_PROMPT = 'Upscale this video. Keep every frame, the dialogue, the voice and the audio exactly the same. Change nothing.';

function omniModel() {
  return state.videoModels.find((model) => model.provider === 'omni');
}

function omniEntryLength(entry) {
  return Number(entry.omniCumulativeDuration) || Number(entry.duration) || 0;
}

// Google deletes stored conversations after the retention window; the file can still be uploaded.
function canContinueOmni(entry, model) {
  return Boolean(entry.omniInteractionId) && [model.id, model.replaces].includes(entry.modelId)
    && Date.now() - Number(entry.ts) < model.omniLimits.conversationRetentionDays * 86400000;
}

function omniHistoryActions(entry) {
  const model = omniModel();
  if (entry.type !== 'video' || !model) return '';
  const length = omniEntryLength(entry);
  const canEdit = length > 0 && length <= model.omniLimits.editSeconds + 0.01;
  const canExtend = length > 0 && length <= model.omniLimits.extendTotalSeconds - model.durations[0] + 0.01;
  const canUpscale = canEdit && canContinueOmni(entry, model) && ['360p', '720p'].includes(entry.resolution);
  const action = (act, icon, label) => `<button class="mini-btn accent" data-act="${act}">${IC(icon)} ${esc(tr(label))}</button>`;
  return [
    canEdit ? action('omni-edit', 'edit', 'create.history.omniEdit') : '',
    canExtend ? action('omni-extend', 'right', 'create.history.omniExtend') : '',
    canUpscale ? action('omni-upscale', 'spark', 'create.history.omniUpscale') : ''
  ].join('');
}

function happyWanModel() {
  const current = currentVideoModel();
  // Keep the HappyWan already chosen; otherwise the standard one, which costs less than Prime.
  return current?.happywan ? current : state.videoModels.find((model) => model.id === 'happywan') || state.videoModels.find((model) => model.happywan);
}

function happyWanHistoryActions(entry) {
  const model = happyWanModel();
  const source = entry.outputs?.[0];
  if (entry.type !== 'video' || !model || !/^video\//.test(String(source || ''))) return '';
  const fits = !(Number(entry.duration) > 45.01);
  const action = (act, icon, label) => `<button class="mini-btn accent" data-act="${act}">${IC(icon)} ${esc(tr(label))}</button>`;
  return [
    fits ? action('happywan-edit', 'edit', 'create.history.happywanEdit') : '',
    fits ? action('happywan-extend', 'right', 'create.history.happywanExtend') : '',
    entry.lastFrame ? action('happywan-continue', 'play', 'create.history.happywanContinue') : ''
  ].join('');
}

function loadVideoIntoHappyWan(entry, action) {
  const model = happyWanModel();
  if (!model) return;
  setMode('video');
  state.video.modelId = model.id;
  state.video.mode = action === 'continue' ? 'first' : action;
  const resolution = String(entry.resolution || '').toUpperCase();
  state.video.resolution = model.resolutions.includes(resolution) ? resolution : '720P';
  state.video.aspectRatio = action === 'continue' && model.aspectRatios.includes(entry.aspectRatio) ? entry.aspectRatio : 'adaptive';
  state.video.duration = action === 'edit' ? -1 : 5;
  state.video.audio = entry.audio !== false;
  state.refs = action === 'continue'
    ? [{ key: entry.lastFrame, fromChar: false, kind: 'image', label: '' }]
    : [{ key: entry.outputs[0], fromChar: false, kind: 'video', label: '', seconds: Number(entry.duration) || undefined }];
  promptBox.value = '';
  renderVideoControls();
  renderHighlight();
  goToCreate();
  promptBox.focus();
  toast(tr(`create.history.happywan${action[0].toUpperCase()}${action.slice(1)}Ready`, { model: model.name }));
}

function loadVideoIntoOmni(entry, action) {
  const model = omniModel();
  const canContinue = canContinueOmni(entry, model);
  const upscale = action === 'upscale';
  const mode = upscale ? 'edit' : action;
  setMode('video');
  state.video.modelId = model.id;
  state.video.mode = mode;
  state.video.aspectRatio = ['16:9', '9:16'].includes(entry.aspectRatio) ? entry.aspectRatio : '16:9';
  state.video.resolution = upscale ? '1080p' : model.resolutions.includes(entry.resolution) ? entry.resolution : '720p';
  state.video.duration = mode === 'extend' ? 10 : Math.max(3, Math.min(model.omniLimits.editSeconds, Math.round(omniEntryLength(entry)) || 5));
  state.video.audio = upscale ? entry.audio !== false : true;
  if (upscale) state.video.avoidMusic = entry.avoidMusic !== false;
  state.video.omniPreviousInteractionId = canContinue ? entry.omniInteractionId : '';
  state.video.omniSourceHistoryId = canContinue ? entry.id : '';
  state.video.omniChainDepth = Number(entry.omniChainDepth) || 0;
  state.video.omniCumulativeDuration = omniEntryLength(entry);
  state.refs = canContinue ? [] : [{ key: entry.outputs[0], fromChar: false, kind: 'video', label: '' }];
  promptBox.value = upscale ? OMNI_UPSCALE_PROMPT : '';
  renderVideoControls();
  renderHighlight();
  goToCreate();
  promptBox.focus();
  toast(tr(upscale ? 'create.history.omniUpscaleReady' : mode === 'edit' ? 'create.history.omniEditReady' : 'create.history.omniExtendReady'));
}

function queueH3Promotion(entry) {
  const existing = existingH3Promotion(entry.id);
  if (existing) {
    showEntry(existing);
    toast(tr('create.history.h3Exists'));
    return;
  }
  if (activeH3PromotionJob(entry.id)) {
    toast(tr('create.history.h3Queued'));
    return;
  }
  if (!confirm(tr('create.history.h3Confirm'))) return;
  // La confirmación puede dejar pasar tiempo suficiente para que otra vista o
  // acción haya encolado la misma promoción; comprobamos una vez más.
  if (existingH3Promotion(entry.id) || activeH3PromotionJob(entry.id)) {
    toast(tr('create.history.h3Queued'));
    return;
  }

  const jobId = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  state.generationJobs.unshift({
    id: jobId,
    kind: 'h3-promotion',
    status: 'queued',
    prompt: entry.prompt,
    createdAt: Date.now(),
    label: `MiniMax H3 · ${entry.resolution} → 2K`,
    path: '/api/generate/video/h3-regenerate-2k',
    body: { historyId: entry.id, idempotencyKey: jobId }
  });
  renderGenerationQueue();
  pumpGenerationQueue();
  showEntry(entry);
  toast(tr('create.history.h3Added'));
}

function showEntry(entry, outputIdx = 0) {
  state.currentEntry = entry;
  state.currentOutput = outputIdx;
  const bv = $('#bigView');
  bv.hidden = false;
  const tookMeta = entry.durationMs ? ` · ${tr('create.history.took', { duration: fmtDuration(entry.durationMs) })}` : '';

  if (entry.type === 'audio') {
    bv.innerHTML = `
      <div class="bv-media"><div style="padding:8px;color:var(--pink)">${IC('mic', 'ic ic-lg')}</div>
        <audio controls autoplay src="${fileUrl(entry.outputs[0])}"></audio>
      </div>
      <div class="bv-meta">${esc(entry.voiceName || tr('create.history.voiceFallback'))} · ${esc(entry.modelName || 'ElevenLabs')} · ${fmtDate(entry.ts)}${esc(tookMeta)}</div>
      <div class="bv-actions">
        <button class="mini-btn" data-act="copy">${IC('copy')} ${esc(tr('create.history.copy'))}</button>
        <button class="mini-btn" data-act="regen">${IC('refresh')} ${esc(tr('create.history.regenerate'))}</button>
        <button class="mini-btn" data-act="edit">${IC('edit')} ${esc(tr('create.history.edit'))}</button>
        <a class="mini-btn" href="${fileUrl(entry.outputs[0])}" download>${IC('download')} ${esc(tr('create.history.download'))}</a>
      </div>`;
  } else if (entry.type === 'video') {
    const key = entry.outputs[0];
    bv.innerHTML = `
      <div class="bv-media"><video controls autoplay loop src="${fileUrl(key)}"></video></div>
      <div class="bv-meta">${esc(entry.modelName)} · ${entry.aspectRatio} · ${entry.resolution} · ${entry.duration}s${entry.audio ? ` · ${esc(tr('create.history.withAudio'))}` : ''} · ${fmtDate(entry.ts)}${esc(tookMeta)}</div>
      <div class="bv-actions">
        <button class="mini-btn" data-act="copy">${IC('copy')} ${esc(tr('create.history.copy'))}</button>
        <button class="mini-btn" data-act="regen">${IC('refresh')} ${esc(tr('create.history.regenerate'))}</button>
        ${h3PromotionAction(entry)}
        ${omniHistoryActions(entry)}
        ${happyWanHistoryActions(entry)}
        <button class="mini-btn" data-act="edit">${IC('edit')} ${esc(tr('create.history.edit'))}</button>
        <a class="mini-btn" href="${fileUrl(key)}" download>${IC('download')} ${esc(tr('create.history.download'))}</a>
      </div>`;
  } else {
    const key = entry.outputs[outputIdx] || entry.outputs[0];
    const thumbs = entry.outputs.length > 1
      ? `<div class="bv-thumbs">${entry.outputs.map((o, i) =>
          `<img src="${fileUrl(o)}" class="${i === outputIdx ? 'sel' : ''}" data-i="${i}" alt="">`).join('')}</div>`
      : '';
    bv.innerHTML = `
      <div class="bv-media bv-media-nav">
        ${entry.outputs.length > 1 ? `<button class="bv-nav bv-prev" data-output-nav="-1" title="${esc(tr('common.previous'))}">${IC('left', 'ic ic-lg')}</button>` : ''}
        <img id="bvMain" src="${fileUrl(key)}" alt="">
        ${entry.outputs.length > 1 ? `<button class="bv-nav bv-next" data-output-nav="1" title="${esc(tr('common.next'))}">${IC('right', 'ic ic-lg')}</button>` : ''}
      </div>
      ${entry.outputs.length > 1 ? `<div class="bv-counter">${outputIdx + 1} / ${entry.outputs.length}</div>` : ''}
      ${thumbs}
      <div class="bv-meta">${esc(entry.modelName)} · ${esc(imageAspectLabel(entry.aspectRatio))} · ${entry.resolution}${entry.batch > 1 ? ` · ${esc(tr('create.history.batch', { count: entry.batch }))}` : ''} · ${fmtDate(entry.ts)}${esc(tookMeta)}</div>
      <div class="bv-actions">
        <button class="mini-btn" data-act="copy">${IC('copy')} ${esc(tr('create.history.copy'))}</button>
        ${isReusableImageKey(key) ? `<button class="mini-btn" data-act="ref">${IC('link')} ${esc(tr('common.useAsReference'))}</button>
        <button class="mini-btn" data-act="character">${IC('user')} ${esc(tr('common.convertCharacter'))}</button>
        <button class="mini-btn" data-act="element">${IC('globe')} ${esc(tr('common.convertElement'))}</button>` : ''}
        <button class="mini-btn" data-act="regen">${IC('refresh')} ${esc(tr('create.history.regenerate'))}</button>
        <button class="mini-btn" data-act="edit">${IC('edit')} ${esc(tr('create.history.edit'))}</button>
        <a class="mini-btn" href="${fileUrl(key)}" download>${IC('download')} ${esc(tr('create.history.download'))}</a>
      </div>`;
    $('#bvMain').addEventListener('click', () => openLightbox(key, entry.outputs));
    $$('#bigView .bv-thumbs img').forEach((im) => {
      im.addEventListener('click', () => showEntry(entry, Number(im.dataset.i)));
    });
    $$('#bigView [data-output-nav]').forEach((button) => button.addEventListener('click', () => {
      const next = (outputIdx + Number(button.dataset.outputNav) + entry.outputs.length) % entry.outputs.length;
      showEntry(entry, next);
    }));
  }
  $$('#bigView [data-act]').forEach((b) => {
    b.addEventListener('click', async () => {
      const act = b.dataset.act;
      if (act === 'regen') regenerate(entry);
      if (act === 'copy') copyPrompt(entry.prompt);
      if (act === 'edit') restoreEntrySettings(entry);
      if (act === 'ref') { addRef(entry.outputs[state.currentOutput]); toast(tr('lightbox.referenceAdded')); }
      if (act === 'character') openCharModal(null, entry.outputs[state.currentOutput]);
      if (act === 'element') openElementModal(null, entry.outputs[state.currentOutput]);
      if (act === 'h3-2k') queueH3Promotion(entry);
      if (act === 'omni-edit') loadVideoIntoOmni(entry, 'edit');
      if (act === 'omni-extend') loadVideoIntoOmni(entry, 'extend');
      if (act === 'omni-upscale') loadVideoIntoOmni(entry, 'upscale');
      if (act === 'happywan-edit') loadVideoIntoHappyWan(entry, 'edit');
      if (act === 'happywan-extend') loadVideoIntoHappyWan(entry, 'extend');
      if (act === 'happywan-continue') loadVideoIntoHappyWan(entry, 'continue');
      if (act === 'h3-2k-view') {
        const upgraded = existingH3Promotion(entry.id);
        if (upgraded) showEntry(upgraded);
      }
    });
  });
}

async function regenerate(entry) {
  if (entry.openaiEdit) return assetEditorAi.open(entry);
  if (entry.modelId?.startsWith('siray-')) { state.sirayOptions ||= {}; state.sirayOptions[entry.modelId] = entry.sirayOptions || {}; }
  promptBox.value = entry.prompt;
  renderHighlight();
  if (entry.modelId === 'comfyui') {
    state.comfyui.workflowId = entry.comfyWorkflowId || '';
    state.comfyui.loop = false;
    setMode('comfyui'); renderComfyControls();
  } else if (entry.audioKind === 'music' || entry.modelId === 'suno') {
    setMode('music'); renderMusicControls();
  } else if (entry.type === 'audio') {
    if ((state.audioModels || []).some((model) => model.id === entry.modelId)) state.audioModelId = entry.modelId;
    setMode('audio');
    state.voiceId = entry.voiceId || state.voiceId;
    renderVoiceSelect();
    if (state.voiceId !== entry.voiceId && entry.voiceId) {
      state.voiceId = entry.voiceId;
      $('#voiceSelect').value = entry.voiceId;
    }
  } else if (entry.type === 'video') {
    setMode('video');
    state.video.modelId = entry.modelId;
    state.video.aspectRatio = entry.aspectRatio;
    state.video.resolution = entry.resolution;
    state.video.mode = entry.mode || 'reference';
    state.video.duration = entry.requestedDuration || entry.duration || 5;
    $('#wanSeed').value = entry.wanOptions?.seed ?? -1;
    $('#wanPromptExtend').checked = entry.wanOptions?.promptExtend !== false;
    $('#wanWatermark').checked = entry.wanOptions?.watermark === true;
    $('#wanContextType').value = entry.wanOptions?.contextType || 'link';
    $('#wanContextUrl').value = entry.wanOptions?.contextUrl || '';
    $('#wanLastFrame').checked = entry.wanOptions?.returnLastFrame === true;
    state.video.audio = Boolean(entry.audio);
    state.video.avoidMusic = entry.avoidMusic !== false;
    state.video.h3ContextIr = entry.h3ContextIr === true;
    state.video.heygenSceneOptions = entry.heygenSceneOptions || {};
    state.video.omniPreviousInteractionId = entry.omniPreviousInteractionId || '';
    state.video.omniSourceHistoryId = entry.omniSourceHistoryId || '';
    state.video.omniChainDepth = Math.max(0, (Number(entry.omniChainDepth) || 0) - (entry.omniPreviousInteractionId ? 1 : 0));
    state.video.omniCumulativeDuration = entry.mode === 'extend'
      ? Math.max(0, (Number(entry.omniCumulativeDuration) || 0) - (Number(entry.duration) || 0))
      : Number(entry.omniCumulativeDuration) || 0;
    state.refs = (entry.refs || []).map((k, index) => ({ key: k, fromChar: false, kind: entry.refKinds?.[index] }));
    renderVideoControls();
  } else {
    setMode('image');
    state.modelId = entry.modelId;
    state.aspectRatio = entry.aspectRatio;
    state.resolution = entry.resolution;
    state.batch = entry.batch || 1;
    state.qwenImage = entry.qwenImage || {}; state.openaiImage = entry.openaiImage || {}; state.minimaxImage = entry.minimaxImage || {}; state.seedreamImage = entry.seedreamImage || {};
    state.video.h3ContextIr = entry.h3ContextIr === true;
    state.video.heygenSceneOptions = entry.heygenSceneOptions || {};
    state.refs = (entry.refs || []).map((k, index) => ({ key: k, fromChar: false, kind: entry.refKinds?.[index] }));
    renderImageControls();
  }
  goToCreate();
  await generate();
}

async function restoreGenerationSettings(snapshot) {
  const body = snapshot.request || {};
  if (body.modelId?.startsWith('siray-')) { state.sirayOptions ||= {}; state.sirayOptions[body.modelId] = body.sirayOptions || {}; }
  const kind = snapshot.kind;
  const available = kind === 'video' ? state.videoModels : kind === 'image' ? state.models : kind === 'audio' ? state.audioModels : kind === 'comfyui' ? state.comfyuiWorkflows : null;
  const modelId = body.modelId || body.audioModelId || body.workflowId;
  if (available && !available.some(model => model.id === modelId)) { toast(tr('recovery.unavailable'), 'err'); return; }
  // Restore inputs only. Never reuse task IDs or enqueue a paid request.
  if (body.referenceTagsEnabled !== undefined) state.referenceTagsEnabled = body.referenceTagsEnabled;
  $('#referenceTagsEnabled').checked = state.referenceTagsEnabled;
  if (kind === 'music') {
    Object.assign(state.music, { version: body.model, style: body.style || '', title: body.title || '',
      instrumental: Boolean(body.instrumental), customMode: Boolean(body.customMode) });
    setMode('music'); renderMusicControls();
  } else if (kind === 'comfyui') {
    Object.assign(state.comfyui, { workflowId: body.workflowId, aspectRatio: body.aspectRatio,
      resolution: body.resolution, refs: body.refs || {}, loop: false,
      customValues: Object.fromEntries(Object.entries(body.customValues || {}).map(([key, value]) => [key, { value: String(value), mode: 'fixed' }])) });
    setMode('comfyui'); renderComfyControls();
  } else {
    if (kind === 'video') {
      for (const key of ['heygenAuthMode', 'heygenAvatarId', 'heygenVoiceId', 'heygenMotionPrompt', 'heygenExpressiveness']) {
        if (body[key] !== undefined) state.video[key] = body[key];
      }
    }
    editEntry({ ...body, type: kind, modelId: body.modelId || body.audioModelId,
      prompt: body.prompt ?? body.text ?? '', requestedDuration: body.duration, outputs: [] });
    if (Array.isArray(body.refs)) {
      state.refs = body.refs.map((key, index) => ({ key, kind: body.refKinds?.[index], label: body.referenceLabels?.[index] || '', fromChar: false }));
      renderRefs();
    }
  }
  promptBox.value = body.prompt ?? body.text ?? '';
  renderHighlight(); goToCreate(); promptBox.focus();
  toast(tr('recovery.restored'));
}

async function restoreEntrySettings(entry) {
  if (entry.openaiEdit) return assetEditorAi.open(entry);
  try {
    if (entry.generationRequestId) {
      const snapshot = await api(`/api/generation-requests?id=${encodeURIComponent(entry.generationRequestId)}`, { task: false });
      await restoreGenerationSettings(snapshot);
    } else {
      editEntry(entry);
      toast(tr('recovery.legacy'));
    }
  } catch (error) { toast(error.message, 'err'); }
}

$('#savedRequestsClose').addEventListener('click', () => { $('#savedRequestsModal').hidden = true; });
$('#btnSavedRequests').addEventListener('click', async () => {
  try {
    const { requests } = await api('/api/generation-requests', { task: false });
    $('#savedRequestsList').innerHTML = requests.length ? requests.map(item => `<div class="hist-item"><div class="hist-body"><strong>${esc(item.modelId)} · ${esc(tr(`recovery.status.${item.status}`))}</strong><div class="hint">${esc(fmtDate(item.ts))}</div><div class="hist-prompt">${esc(item.prompt)}</div>${item.error ? `<div class="err">${esc(item.error)}</div>` : ''}</div><button class="mini-btn" data-restore-request="${esc(item.id)}">${esc(tr('recovery.restore'))}</button></div>`).join('') : `<p class="hint">${esc(tr('recovery.empty'))}</p>`;
    $('#savedRequestsList').querySelectorAll('[data-restore-request]').forEach(button => button.addEventListener('click', async () => {
      try {
        const snapshot = await api(`/api/generation-requests?id=${encodeURIComponent(button.dataset.restoreRequest)}`, { task: false });
        await restoreGenerationSettings(snapshot); $('#savedRequestsModal').hidden = true;
      } catch (error) { toast(error.message, 'err'); }
    }));
    $('#savedRequestsModal').hidden = false;
  } catch (error) { toast(error.message, 'err'); }
});

function editEntry(entry) {
  if (entry.modelId?.startsWith('siray-')) { state.sirayOptions ||= {}; state.sirayOptions[entry.modelId] = entry.sirayOptions || {}; }
  promptBox.value = entry.prompt;
  if (entry.modelId === 'comfyui') {
    state.comfyui.workflowId = entry.comfyWorkflowId || '';
    state.comfyui.loop = false;
    setMode('comfyui'); renderComfyControls();
  } else if (entry.audioKind === 'music' || entry.modelId === 'suno') {
    setMode('music'); renderMusicControls();
  } else if (entry.type === 'audio') {
    if ((state.audioModels || []).some((model) => model.id === entry.modelId)) state.audioModelId = entry.modelId;
    setMode('audio');
    if (entry.voiceId) { state.voiceId = entry.voiceId; renderVoiceSelect(); $('#voiceSelect').value = entry.voiceId; }
  } else if (entry.type === 'video') {
    setMode('video');
    state.video.modelId = entry.modelId;
    state.video.aspectRatio = entry.aspectRatio;
    state.video.resolution = entry.resolution;
    state.video.mode = entry.mode || 'reference';
    state.video.duration = entry.requestedDuration || entry.duration || 5;
    $('#wanSeed').value = entry.wanOptions?.seed ?? -1;
    $('#wanPromptExtend').checked = entry.wanOptions?.promptExtend !== false;
    $('#wanWatermark').checked = entry.wanOptions?.watermark === true;
    $('#wanContextType').value = entry.wanOptions?.contextType || 'link';
    $('#wanContextUrl').value = entry.wanOptions?.contextUrl || '';
    $('#wanLastFrame').checked = entry.wanOptions?.returnLastFrame === true;
    state.video.audio = Boolean(entry.audio);
    state.video.avoidMusic = entry.avoidMusic !== false;
    state.video.h3ContextIr = entry.h3ContextIr === true;
    state.video.heygenSceneOptions = entry.heygenSceneOptions || {};
    state.video.omniPreviousInteractionId = entry.omniPreviousInteractionId || '';
    state.video.omniSourceHistoryId = entry.omniSourceHistoryId || '';
    state.video.omniChainDepth = Math.max(0, (Number(entry.omniChainDepth) || 0) - (entry.omniPreviousInteractionId ? 1 : 0));
    state.video.omniCumulativeDuration = entry.mode === 'extend'
      ? Math.max(0, (Number(entry.omniCumulativeDuration) || 0) - (Number(entry.duration) || 0))
      : Number(entry.omniCumulativeDuration) || 0;
    state.refs = (entry.refs || []).map((k, index) => ({ key: k, fromChar: false, kind: entry.refKinds?.[index] }));
    renderVideoControls();
  } else {
    setMode('image');
    state.modelId = entry.modelId;
    state.aspectRatio = entry.aspectRatio;
    state.resolution = entry.resolution;
    state.batch = entry.batch || 1;
    state.qwenImage = entry.qwenImage || {}; state.openaiImage = entry.openaiImage || {}; state.minimaxImage = entry.minimaxImage || {}; state.seedreamImage = entry.seedreamImage || {};
    state.refs = (entry.refs || []).map((k) => ({ key: k, fromChar: false }));
    renderImageControls();
  }
  renderHighlight();
  goToCreate();
  promptBox.focus();
  toast(tr('create.history.loaded'));
}

function renderHistory() {
  const list = $('#historyList');
  if (!state.history.length) {
    list.innerHTML = `<div class="empty-note">${esc(tr('create.history.empty'))}</div>`;
    return;
  }
  list.innerHTML = '';
  for (const entry of state.history) {
    const item = document.createElement('div');
    item.className = 'hist-item';
    const thumbs = entry.type === 'audio'
      ? `<div class="hist-audio-icon">${IC('mic', 'ic ic-lg')}</div>`
      : entry.type === 'video'
      ? entry.outputs.slice(0, 4).map((o, i) => `<video src="${fileUrl(o)}" data-i="${i}" preload="metadata" muted></video>`).join('')
      : entry.outputs.slice(0, 4).map((o, i) => `<img src="${fileUrl(o)}" data-i="${i}" alt="" loading="lazy">`).join('');
    item.innerHTML = `
      <div class="hist-thumbs">${thumbs}</div>
      <div class="hist-body">
        <div class="hist-prompt">${esc(entry.prompt)}</div>
        <div class="hist-meta">${esc(entry.modelName)}${entry.type === 'audio' ? ` · ${esc(entry.voiceName || '')}` : entry.type === 'video' ? ` · ${entry.aspectRatio} · ${entry.resolution} · ${entry.duration}s` : ` · ${esc(imageAspectLabel(entry.aspectRatio))} · ${entry.resolution}${entry.batch > 1 ? ' · ×' + entry.batch : ''}`} · ${fmtDate(entry.ts)}${entry.durationMs ? ` · ${esc(tr('create.history.took', { duration: fmtDuration(entry.durationMs) }))}` : ''}${entry.errors?.length ? ` · <span class="err">${esc(tr('create.history.batchErrors', { count: entry.errors.length }))}</span>` : ''}</div>
      </div>
      <div class="hist-actions">
        <button class="mini-btn" data-act="view">${IC('eye')} ${esc(tr('create.history.view'))}</button>
        <button class="mini-btn" data-act="regen" title="${esc(tr('create.history.regenerate'))}">${IC('refresh')}</button>
        <button class="mini-btn" data-act="edit" title="${esc(tr('create.history.edit'))}">${IC('edit')}</button>
        ${entry.type === 'image' ? `<button class="mini-btn" data-act="ref" title="${esc(tr('common.useAsReference'))}">${IC('link')}</button>` : ''}
        <button class="mini-btn danger" data-act="del" title="${esc(tr('create.history.delete'))}">${IC('trash')}</button>
      </div>`;
    item.querySelectorAll('.hist-thumbs img, .hist-thumbs video').forEach((im) => {
      im.addEventListener('click', () => showEntry(entry, Number(im.dataset.i)));
    });
    item.querySelector('.hist-audio-icon')?.addEventListener('click', () => showEntry(entry));
    item.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', async () => {
        const act = b.dataset.act;
        if (act === 'view') { showEntry(entry); $('#bigView').scrollIntoView({ behavior: 'smooth' }); }
        if (act === 'regen') regenerate(entry);
        if (act === 'edit') restoreEntrySettings(entry);
        if (act === 'ref') { addRef(entry.outputs[0]); toast(tr('lightbox.referenceAdded')); }
        if (act === 'del') {
          await api(`/api/history/${entry.id}`, { method: 'DELETE' });
          state.history = state.history.filter((x) => x.id !== entry.id);
          renderHistory();
          toast(tr('create.history.deleted'));
        }
      });
    });
    list.appendChild(item);
  }
}

$('#btnClearHistory').addEventListener('click', async () => {
  if (!state.history.length) return toast(tr('create.history.alreadyEmpty'));
  if (!confirm(tr('create.history.clearConfirm', { count: state.history.length }))) return;
  const result = await api('/api/history', { method: 'DELETE' });
  state.history = [];
  $('#bigView').hidden = true;
  renderHistory();
  toast(tr('create.history.cleared', { count: result.deleted }));
});

// ---------------------------------------------------------------------------
// prompts archivados
// ---------------------------------------------------------------------------

$('#btnSavePrompt').addEventListener('click', async () => {
  const text = promptBox.value.trim();
  if (!text) return toast(tr('create.prompts.emptyEditor'), 'err');
  openPromptEditor({ initialText: text, initialMode: state.mode, source: 'quick' });
});

$('#btnPrompts').addEventListener('click', () => {
  const panel = $('#promptsPanel');
  $('#vocabularyQuickPanel').hidden = true;
  panel.hidden = !panel.hidden;
  if (!panel.hidden) renderPromptsPanel();
});

function renderPromptsPanel() {
  const panel = $('#promptsPanel');
  if (!state.prompts.length) {
    panel.innerHTML = `<div class="empty-note" style="padding:10px 0">${esc(tr('create.prompts.empty'))}</div>`;
    return;
  }
  panel.innerHTML = '';
  const categories = promptCategories();
  const toolbar = document.createElement('div');
  toolbar.className = 'prompts-quick-tools';
  toolbar.innerHTML = `
    <select class="select" id="quickPromptCategory"><option value="">${esc(tr('create.prompts.allCategories'))}</option>${categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select>
    <input id="quickPromptSearch" type="search" placeholder="${esc(tr('create.prompts.search'))}" value="${esc(state.promptQuickSearch)}">
    ${pinnedWorkspace() ? `<label class="check-row prompts-pin-filter"><input type="checkbox" id="quickPromptPinned"${state.promptQuickPinnedOnly ? ' checked' : ''}> ${esc(tr('pin.onlyPinned', { name: pinnedWorkspace().label }))}</label>` : ''}
    <span class="hint" id="quickPromptCount"></span>`;
  panel.appendChild(toolbar);
  const categorySelect = toolbar.querySelector('#quickPromptCategory');
  categorySelect.value = state.promptQuickCategory;
  categorySelect.addEventListener('change', () => { state.promptQuickCategory = categorySelect.value; renderPromptsPanel(); });
  toolbar.querySelector('#quickPromptPinned')?.addEventListener('change', (event) => { state.promptQuickPinnedOnly = event.target.checked; renderPromptsPanel(); });
  toolbar.querySelector('#quickPromptSearch').addEventListener('input', (e) => {
    state.promptQuickSearch = e.target.value;
    renderPromptsPanel();
    const input = $('#quickPromptSearch'); input.focus(); input.setSelectionRange(input.value.length, input.value.length);
  });
  const query = state.promptQuickSearch.trim().toLowerCase();
  const visiblePromptTotal = state.prompts.filter(contentIsVisible).length;
  const filtered = state.prompts.filter((pr) =>
    contentIsVisible(pr) && (!state.promptQuickCategory || (pr.category || 'General') === state.promptQuickCategory) && promptInPinnedFilter(pr)
    && (!query || (isLoraPrompt(pr) ? loraSearchText(pr) : `${pr.title} ${pr.text} ${pr.category || ''}`).toLowerCase().includes(query)));
  toolbar.querySelector('#quickPromptCount').textContent = tr('create.prompts.count', { visible: filtered.length, total: visiblePromptTotal });
  if (!filtered.length) {
    panel.insertAdjacentHTML('beforeend', `<div class="empty-note" style="padding:14px 0">${esc(tr('create.prompts.noMatch'))}</div>`);
    return;
  }
  for (const pr of filtered) {
    const d = document.createElement('div');
    d.className = `prompt-item${isStylePrompt(pr) ? ' style' : ''}${isLoraPrompt(pr) ? ' lora' : ''}`;
    const mediaKey = isLoraPrompt(pr) ? (pr.lora?.mediaKey || pr.styleImageKey) : pr.styleImageKey;
    d.innerHTML = `${(isStylePrompt(pr) || isLoraPrompt(pr)) && mediaKey ? `<span class="prompt-item-style-thumb">${promptMediaPreviewHtml(mediaKey, '')}${isStylePrompt(pr) ? '<span class="prompt-style-label">ARTISTIC STYLE</span>' : ''}</span>` : ''}<span class="p-mode">${pr.mode === 'audio' ? IC('mic') : pr.mode === 'video' ? IC('film') : IC('image')}</span>
      <span class="p-title">${esc(pr.category || 'General')} · ${esc(pr.title)}${nsfwBadgeHtml(pr, 'compact')}</span>
      <span class="p-text">${esc(isLoraPrompt(pr) ? (pr.lora?.description || pr.lora?.fileName || '') : pr.text)}</span>
      ${isLoraPrompt(pr) ? loraInvocationHtml(pr, 'quick-') : ''}
      <button class="icon-btn" title="${esc(tr('create.prompts.delete'))}">${IC('x')}</button>`;
    d.addEventListener('click', (e) => {
      if (e.target.closest('.icon-btn') || isLoraPrompt(pr)) return;
      usePrompt(pr);
    });
    if (isLoraPrompt(pr)) bindLoraInvocation(d, pr, 'quick-');
    d.querySelector('.icon-btn').addEventListener('click', async () => {
      await api(`/api/prompts/${pr.id}`, { method: 'DELETE' });
      state.prompts = state.prompts.filter((x) => x.id !== pr.id);
      renderPromptsPanel();
    });
    panel.appendChild(d);
  }
}

// ---------------------------------------------------------------------------
// selector de referencias (picker)
// ---------------------------------------------------------------------------

// replaceIndex null = agregar una referencia nueva; un índice = reemplazar esa
// referencia in-place (conserva posición, cita y etiqueta)
function isVideoMultimediaPicker() {
  return !state.externalPicker && state.mode === 'video'
    && videoModeAllowsMultimedia()
    && state.replaceRefIndex == null
    && !state.promptStyleImagePick
    && !state.assetEditorImagePick
    && !state.assetEditorRefPick;
}

function isPromptLoraMediaPicker() {
  return !state.externalPicker && Boolean(state.promptStyleImagePick && promptEditorIsLora());
}

function openPicker(replaceIndex = null, consumer = null) {
  state.externalPicker = consumer;
  $('#pickerSearch').value = '';
  state.replaceRefIndex = replaceIndex;
  state.pickerSelection = new Map();
  state.pickerMulti = pickerAllowsMultiple();
  const multimedia = isVideoMultimediaPicker();
  const loraMedia = isPromptLoraMediaPicker();
  const multimediaAudio = multimedia && (currentVideoModel()?.mediaLimits?.audio || 0) > 0;
  $$('#pickerTabs .tab').forEach(tab => {
    tab.hidden = consumer?.kind === 'document' && !['upload', 'documents'].includes(tab.dataset.src);
    if (tab.dataset.src === 'documents') tab.hidden = consumer?.kind !== 'document';
  });
  if (consumer) state.pickerTab = consumer.kind === 'document' ? 'documents' : 'uploads';
  else if (state.pickerTab === 'documents') state.pickerTab = 'upload';
  $('#pickerTitle').textContent = replaceIndex != null
    ? tr('picker.replaceImage', {}, 'Reemplazar imagen de referencia')
    : loraMedia
      ? tr('picker.loraMedia', {}, 'Elegir imagen o video ilustrativo del LoRA')
      : multimedia
        ? tr('picker.forModel', { model: currentVideoModel().name }, `Elegir referencia para ${currentVideoModel().name}`)
        : tr('picker.referenceImage', {}, 'Elegir imagen de referencia');
  $('#pickerVideoTab').hidden = !(multimedia || loraMedia);
  $('#pickerAudioTab').hidden = !multimediaAudio;
  if (!(multimedia || loraMedia) && ['video', 'audio'].includes(state.pickerTab)) state.pickerTab = 'upload';
  if (!multimediaAudio && state.pickerTab === 'audio') state.pickerTab = 'upload';
  if (loraMedia && state.pickerTab === 'audio') state.pickerTab = 'upload';
  $('#pickerModal').hidden = false;
  if (consumer) $('#pickerTitle').textContent = tr(consumer.kind === 'document' ? 'assets.documents' : 'picker.referenceImage');
  syncPickerSelection();
  setPickerTab(state.pickerTab || 'upload');
}

function pickerAllowsMultiple() {
  if (state.externalPicker) return true;
  return state.replaceRefIndex == null && !state.comfyPickerSlot
    && !state.promptStyleImagePick && !state.assetEditorImagePick && !state.assetEditorRefPick && activeRefLimit() > 1;
}

function pickerSelectionError(key, kind) {
  if (state.externalPicker) {
    if (kind !== state.externalPicker.kind) return tr('errors.llmFileUnsupported');
    if (state.pickerSelection.size >= state.externalPicker.limit) return tr('errors.llmFileLimit');
    return '';
  }
  const refs = [...state.refs, ...state.pickerSelection.values()];
  if (refs.some((ref) => ref.key === key)) return tr('picker.duplicateReference');
  if (kind !== 'image' && !isVideoMultimediaPicker()) return tr('create.refs.onlyImages');
  const model = activeRefModel();
  if (refs.length >= activeRefLimit()) return tr('create.refs.modelLimit', { model: model.name, count: activeRefLimit() });
  const limit = isVideoMultimediaPicker() ? model.mediaLimits?.[kind] : null;
  if (limit != null && refs.filter((ref) => referenceKind(ref) === kind).length >= limit) {
    return tr(limit === 0 ? 'create.refs.mediaUnsupported' : 'create.refs.mediaLimit', { model: model.name, count: limit,
      media: tr(kind === 'image' ? 'create.refs.images' : kind === 'video' ? 'create.refs.videos' : 'create.refs.audios') });
  }
  return '';
}

function selectPickerReference(key, kind = 'image', name = '') {
  if (state.externalPicker?.saving) return false;
  if (!state.pickerMulti) {
    const result = pickRef(key, kind);
    if (result !== false) $('#pickerModal').hidden = true;
    return result;
  }
  if (state.pickerSelection.has(key)) state.pickerSelection.delete(key);
  else {
    const error = pickerSelectionError(key, kind);
    if (error) { toast(error, 'err'); return false; }
    state.pickerSelection.set(key, { key, kind, name: name || key.split('/').pop() });
  }
  syncPickerSelection();
  return true;
}

function syncPickerSelection() {
  const selected = state.pickerSelection || new Map();
  $('#pickerSelectionBar').hidden = !state.pickerMulti;
  $('#pickerSelectionCount').textContent = trn('picker.selectedCount', selected.size);
  $('#pickerSelectionAdd').disabled = !selected.size;
  $('#pickerSelectionClear').disabled = !selected.size;
  const order = new Map([...selected.keys()].map((key, index) => [key, index + 1]));
  $$('#pickerBody .pick[data-key]').forEach((card) => {
    const added = !state.externalPicker && state.pickerMulti && state.refs.some((ref) => ref.key === card.dataset.key);
    const checked = selected.has(card.dataset.key);
    card.classList.toggle('is-selected', checked);
    card.classList.toggle('is-added', added);
    card.setAttribute('aria-pressed', String(checked || added));
    card.dataset.selectionMark = checked ? `✓ ${order.get(card.dataset.key)}` : added ? '✓' : '';
  });
  renderPickerSelectionPreviews();
}

function renderPickerSelectionPreviews() {
  const root = $('#pickerSelectedPreviews');
  const selected = state.pickerSelection || new Map();
  root.hidden = !state.pickerMulti || !selected.size;
  // Conserva las miniaturas existentes: seleccionar otro archivo no debe
  // volver a cargar sus imágenes ni abrir nuevos decodificadores de video.
  for (const card of [...root.children]) {
    if (!selected.has(card.dataset.selectionKey)) card.remove();
  }
  const cards = new Map([...root.children].map((card) => [card.dataset.selectionKey, card]));
  let index = 0;
  for (const [key, ref] of selected) {
    let card = cards.get(key);
    if (!card) {
      card = document.createElement('div');
      card.className = 'picker-selected-item';
      card.dataset.selectionKey = key;
      const preview = ref.kind === 'document' ? IC('folder') : ref.kind === 'audio'
        ? `<button type="button" class="ref-audio-play" data-ref-audio-key="${esc(key)}">${IC('play', 'ic ic-lg')}</button>`
        : ref.kind === 'video' ? `<video src="${fileUrl(key)}" preload="metadata" muted playsinline></video>`
          : `<img src="${fileUrl(key)}" loading="lazy" alt="">`;
      card.innerHTML = `<div class="picker-selected-preview">${preview}<span class="picker-selected-order"></span><button type="button" class="picker-selected-remove">${IC('x')}</button></div><span class="picker-selected-name">${esc(ref.name || key.split('/').pop())}</span>`;
      card.title = ref.name || key.split('/').pop();
      card.querySelector('.picker-selected-remove').addEventListener('click', () => {
        if (pickerAudioKey === key) stopPickerAudioPreview();
        selectPickerReference(key, ref.kind);
      });
      card.querySelector('.ref-audio-play')?.addEventListener('click', () => togglePickerAudio(key));
    }
    card.querySelector('.picker-selected-order').textContent = i18n.formatNumber(index + 1);
    const remove = card.querySelector('.picker-selected-remove');
    remove.title = tr('picker.removeSelected', { name: ref.name || key.split('/').pop() });
    remove.setAttribute('aria-label', remove.title);
    if (root.children[index] !== card) root.insertBefore(card, root.children[index] || null);
    index++;
  }
  syncReferenceAudioButtons();
}

function bindPickerReferenceCards() {
  filterPickerCards();
  $$('#pickerBody .pick[data-key]').forEach((card) => {
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', card.querySelector('.p-label')?.textContent || card.dataset.key);
    card.addEventListener('click', () => selectPickerReference(card.dataset.key, card.dataset.kind || 'image', card.querySelector('.p-label')?.textContent));
    card.addEventListener('keydown', (event) => {
      if (event.target !== card || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      selectPickerReference(card.dataset.key, card.dataset.kind || 'image', card.querySelector('.p-label')?.textContent);
    });
  });
  syncPickerSelection();
  bindPickerAudioButtons();
}

async function confirmPickerSelection() {
  if (state.externalPicker) {
    const consumer = state.externalPicker;
    if (consumer.saving) return;
    consumer.saving = true;
    $('#pickerSelectionAdd').disabled = true;
    try {
      await consumer.onSelect([...state.pickerSelection.values()]);
      if (state.externalPicker === consumer) {
        state.externalPicker = null;
        state.pickerSelection.clear();
        state.pickerMulti = false;
        $('#pickerModal').hidden = true;
      }
    } catch (error) { toast(error.message, 'err'); }
    finally { consumer.saving = false; if (state.externalPicker === consumer) syncPickerSelection(); }
    return;
  }
  for (const [key, ref] of state.pickerSelection) {
    if (pickRef(key, ref.kind) !== false) state.pickerSelection.delete(key);
  }
  renderHighlight();
  syncPickerSelection();
  if (!state.pickerSelection.size) $('#pickerModal').hidden = true;
}

$('#pickerSelectionAdd').addEventListener('click', confirmPickerSelection);
$('#pickerSelectionClear').addEventListener('click', () => {
  state.pickerSelection.clear();
  syncPickerSelection();
});

// una selección del picker: reemplaza si estamos en ese modo, o agrega
function pickRef(key, kind = 'image') {
  stopPickerAudioPreview();
  if (state.assetEditorImagePick) {
    state.assetEditorImagePick = false;
    $('#pickerModal').hidden = true;
    openAssetEditor(key);
    return;
  }
  if (state.assetEditorRefPick) {
    state.assetEditorRefPick = false;
    $('#pickerModal').hidden = true;
    assetEditorAi.addReference(key);
    return;
  }
  if (state.comfyPickerSlot) {
    const slot = state.comfyPickerSlot;
    state.comfyPickerSlot = null;
    $('#pickerModal').hidden = true;
    state.comfyui.refs[slot] = key;
    renderComfyRefSlot(slot);
    return;
  }
  if (state.promptStyleImagePick) {
    state.promptStyleImagePick = false;
    state.replaceRefIndex = null;
    $('#pickerModal').hidden = true;
    if (state.promptEditor) {
      if (typeof state.promptLoraMediaTarget === 'number') {
        const item = state.promptEditor.loraUseCases?.[state.promptLoraMediaTarget];
        if (item) item.mediaKey = key;
      } else {
        state.promptEditor.styleImageKey = key;
      }
      state.promptLoraMediaTarget = null;
      renderPromptStylePreview();
      renderPromptLoraUseCases();
      $('#promptStyleStatus').textContent = promptEditorIsLora()
        ? tr('prompts.lora.mediaReady')
        : tr('prompts.style.requiredImageReady');
    }
    return;
  }
  if (state.replaceRefIndex != null) return replaceRef(state.replaceRefIndex, key);
  return addRef(key, false, kind);
}

function replaceRef(i, key) {
  if (i < 0 || i >= state.refs.length) { state.replaceRefIndex = null; return false; }
  if (state.refs.some((r, j) => j !== i && r.key === key)) { toast(tr('picker.duplicateReference'), 'err'); return false; }
  const prev = state.refs[i];
  // conserva la etiqueta (y por lo tanto la cita @Etiqueta); si no tenía, sugiere una
  state.refs[i] = { key, fromChar: false, label: prev.label || refLabelSuggestion(key) };
  state.replaceRefIndex = null;
  renderRefs();
  renderHighlight();
  toast(tr('picker.replaced'));
  return true;
}

$('#pickerClose').addEventListener('click', () => { stopPickerAudioPreview(); state.assetEditorImagePick = false; state.assetEditorRefPick = false; state.pickerSelection = new Map(); state.pickerMulti = false; $('#pickerModal').hidden = true; state.replaceRefIndex = null; state.promptStyleImagePick = false; state.promptLoraMediaTarget = null; state.comfyPickerSlot = null; });
$('#pickerClose').addEventListener('click', () => { state.externalPicker = null; state.pickerRequest = (state.pickerRequest || 0) + 1; });
$$('#pickerTabs .tab').forEach((t) => {
  t.addEventListener('click', () => setPickerTab(t.dataset.src));
});

async function setPickerTab(src) {
  stopPickerAudioPreview();
  $('#pickerSearch').value = '';
  $('#pickerSearch').disabled = src === 'upload';
  const request = state.pickerRequest = (state.pickerRequest || 0) + 1;
  const multimedia = isVideoMultimediaPicker();
  const loraMedia = isPromptLoraMediaPicker();
  if (src === 'audio' && !multimedia) src = 'upload';
  if (src === 'video' && !(multimedia || loraMedia)) src = 'upload';
  state.pickerTab = src;
  $('#pickerCharactersActive').hidden = src !== 'characters' || Boolean(pinnedWorkspace());
  $$('#pickerTabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.src === src));
  const body = $('#pickerBody');

  if (src === 'documents' && state.externalPicker?.kind === 'document') {
    try {
      const {files} = await api('/api/chat-files', {task:false});
      if (state.pickerRequest !== request || $('#pickerModal').hidden) return;
      const documents = files.filter(file => file.kind === 'document');
      body.innerHTML = documents.length ? `<div class="picker-grid">${documents.map(file => `<div class="pick pick-document" data-key="${esc(file.id)}" data-kind="document"><span class="document-picker-icon">${IC('folder')}</span><div class="p-label">${esc(file.name)}</div></div>`).join('')}</div>` : `<p class="empty-note">${esc(tr('documents.empty'))}</p>`;
      bindPickerReferenceCards();
    } catch (error) { if (state.pickerRequest === request) body.textContent = error.message; }
    return;
  }

  if (src === 'upload') {
    const input = $('#fileInput');
    input.multiple = state.pickerMulti;
    input.accept = multimedia
      ? '.jpg,.jpeg,.png,.webp,.mp4,.mov,.mp3,.wav,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,audio/mpeg,audio/wav'
      : loraMedia ? '.jpg,.jpeg,.png,.webp,.mp4,.mov,.webm,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm' : 'image/*';
    body.innerHTML = `<div class="drop-zone" id="dropZone">${multimedia
      ? `${esc(tr('picker.dropMultimedia'))}<br><small>${esc(currentVideoModel()?.name || tr('picker.multimediaFallback'))}: JPG, PNG, WebP, MP4, MOV, MP3 o WAV</small>`
      : loraMedia ? esc(tr('picker.dropLora'))
      : esc(tr('picker.dropImages'))}<br>${esc(tr('picker.clickFiles'))}</div>`;
    const dz = $('#dropZone');
    if (state.externalPicker?.kind === 'document') {
      input.accept = window.ManifestadorFiles.documentAccept;
      dz.textContent = tr('documents.upload') + ' · ' + tr('picker.clickFiles');
      const consumer = state.externalPicker, selection = state.pickerSelection;
      const uploadDocuments = async files => {
        for (const file of files) {
          if (state.externalPicker !== consumer || state.pickerSelection !== selection) return;
          const error = pickerSelectionError(null, 'document');
          if (error) { toast(error, 'err'); break; }
          try {
            const saved = await window.ManifestadorFiles.upload(file, consumer.nsfw);
            if (state.externalPicker !== consumer || state.pickerSelection !== selection) return;
            selectPickerReference(saved.id, 'document', saved.name);
          } catch (error) { toast(error.message, 'err'); }
        }
      };
      dz.addEventListener('click', () => { input.onchange = async e => { await uploadDocuments([...e.target.files]); input.value = ''; }; input.click(); });
      dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
      dz.addEventListener('dragleave', () => dz.classList.remove('over'));
      dz.addEventListener('drop', async e => {e.preventDefault();dz.classList.remove('over');await uploadDocuments([...e.dataTransfer.files]);});
      return;
    }
    dz.addEventListener('click', () => {
      input.onchange = async (e) => { await uploadFiles([...e.target.files], true); e.target.value = ''; };
      input.click();
    });
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', async (e) => {
      e.preventDefault();
      dz.classList.remove('over');
      const files = [...e.dataTransfer.files].filter((file) => multimedia
        ? ['image', 'video', ...((currentVideoModel()?.mediaLimits?.audio || 0) > 0 ? ['audio'] : [])].includes(referenceFileKind(file))
        : loraMedia ? ['image', 'video'].includes(referenceFileKind(file))
        : referenceFileKind(file) === 'image');
      await uploadFiles(files, true);
    });
    return;
  }

  if (src === 'poses') {
    const { poses } = await api('/api/poser');
    if (state.pickerRequest !== request || $('#pickerModal').hidden) return;
    const withThumb = poses.filter((x) => x.thumbKey);
    body.innerHTML = withThumb.length
      ? `<div class="picker-grid">${withThumb.map((x) =>
          `<div class="pick" data-key="${esc(x.thumbKey)}"><img src="${fileUrl(x.thumbKey)}" loading="lazy" alt=""><div class="p-label">${esc(x.category || 'General')} · ${esc(x.name)}</div></div>`
        ).join('')}</div>`
      : `<div class="empty-note">${esc(tr('picker.noPoses'))}</div>`;
  } else if (src === 'characters') {
    renderPickerCharacters();
    return;
  } else if (src === 'elements') {
    renderPickerElements();
    return;
  } else if (src === 'series') {
    renderPickerSeries();
    return;
  } else if (src === 'projects') {
    body.textContent = tr('projects.loadingAssets');
    try {
      // No usar refreshAssets: reconstruye la galería principal y sus videos.
      const assets = await api('/api/assets', { task: false });
      if (state.pickerRequest !== request || $('#pickerModal').hidden) return;
      state.pickerProjectAssets = assets;
      state.pickerProjectPage = 0;
      renderPickerProjects();
    } catch (error) {
      if (state.pickerRequest === request && !$('#pickerModal').hidden) body.textContent = error.message;
    }
    return;
  } else {
    const assets = await api('/api/assets', { task: false });
    if (state.pickerRequest !== request || $('#pickerModal').hidden) return;
    const kind = src === 'video' ? 'video' : src === 'audio' ? 'audio' : 'image';
    const items = (assets[src] || []).filter((a) => kind !== 'image' || !/\.(svg|gif)$/i.test(a.key));
    body.innerHTML = items.length
      ? `<div class="picker-grid">${items.map((a) =>
          `<div class="pick pick-${kind}" data-key="${esc(a.key)}" data-kind="${kind}">${nsfwBadgeHtml(a, 'overlay')}${kind === 'video'
            ? `<img data-video-thumbnail="${esc(fileUrl(a.key) + (fileUrl(a.key).includes('?') ? '&' : '?') + 'thumbnailVersion=' + encodeURIComponent(a.mtime || 0))}" alt="">`
            : kind === 'audio' ? pickerAudioPreviewHtml(a.key)
              : `<img src="${fileUrl(a.key)}" loading="lazy" alt="">`}<div class="p-label">${esc(a.name)}</div></div>`
        ).join('')}</div>`
      : `<div class="empty-note">${esc(tr('picker.empty', {}, 'Nada por acá todavía.'))}</div>`;
  }

  bindPickerReferenceCards();
}

// Drill-down genérico del picker: lista de entidades → (opcional) chips de
// versión → fotos. Lo usan Personajes, Locaciones/Objetos y Series con su
// propia config. `render` es la función-wrapper de cada tab (para re-dibujar).
$('#pickerSearch').addEventListener('input', filterPickerCards);

function pickerAudioPreviewHtml(key) {
  return `<span class="picker-audio"><button type="button" class="ref-audio-play picker-audio-play" data-ref-audio-key="${esc(key)}" title="${esc(tr('create.refs.playAudio'))}" aria-label="${esc(tr('create.refs.playAudio'))}" aria-pressed="false">${IC('play', 'ic ic-lg')}</button><small>${esc(tr('common.audio'))}</small></span>`;
}

function bindPickerAudioButtons() {
  $$('#pickerBody .picker-audio-play').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    togglePickerAudio(button.dataset.refAudioKey);
  }));
  syncReferenceAudioButtons();
}

function filterPickerCards() {
  const body = $('#pickerBody');
  const query = normalizedAssetFilterText($('#pickerSearch').value);
  const cards = [...body.querySelectorAll('.pick')];
  let visible = 0;
  for (const card of cards) {
    const text = card.querySelector('.p-label')?.textContent || card.dataset.key || '';
    card.hidden = Boolean(query && !normalizedAssetFilterText(text).includes(query));
    if (!card.hidden) visible++;
  }
  let empty = body.querySelector('[data-picker-search-empty]');
  if (!empty && cards.length) {
    empty = document.createElement('div'); empty.className = 'empty-note';
    empty.dataset.pickerSearchEmpty = ''; empty.setAttribute('role', 'status'); body.append(empty);
  }
  if (empty) { empty.textContent = tr('picker.searchEmpty'); empty.hidden = !cards.length || visible > 0; }
}
function renderEntityPicker(cfg) {
  sortEntities();
  const body = $('#pickerBody');
  const chosen = cfg.items().find((x) => x.id === state[cfg.idKey]);

  if (!chosen) {
    const items = cfg.items();
    body.innerHTML = items.length
      ? `<div class="picker-grid">${items.map((it) => {
          const cover = cfg.cover(it);
          // respeta el encuadre de portada (avatarPos) igual que la tarjeta,
          // solo cuando la miniatura es la foto de portada del personaje/elemento
          const style = it.avatarPos && cover === it.photos?.[0] ? ` style="${avatarStyle(it)}"` : '';
          return `<div class="pick" data-id="${it.id}">${nsfwBadgeHtml(it, 'overlay')}${cover
            ? `<img src="${fileUrl(cover)}"${style} loading="lazy" alt="">`
            : `<div class="pick-ph">${IC(cfg.icon, 'ic ic-lg')}</div>`}<div class="p-label">${esc(cfg.label(it))}</div></div>`;
        }).join('')}</div>`
      : `<div class="empty-note">${cfg.empty}</div>`;
    body.querySelectorAll('[data-id]').forEach((n) => n.addEventListener('click', () => {
      $('#pickerSearch').value = '';
      state[cfg.idKey] = n.dataset.id;
      if (cfg.pageKey) state[cfg.pageKey] = 0;
      if (cfg.variantKey) state[cfg.variantKey] = '';
      cfg.render();
    }));
    filterPickerCards();
    return;
  }

  const groups = cfg.groups(chosen);
  const group = groups.find((g) => g.id === (cfg.variantKey ? state[cfg.variantKey] : '')) || groups[0];
  const pages = cfg.pageSize ? Math.max(1, Math.ceil(group.photos.length / cfg.pageSize)) : 1;
  const page = cfg.pageKey ? Math.max(0, Math.min(state[cfg.pageKey] || 0, pages - 1)) : 0;
  const photos = cfg.pageSize ? group.photos.slice(page * cfg.pageSize, (page + 1) * cfg.pageSize) : group.photos;
  body.innerHTML = `
    <div class="picker-char-head">
      <button class="mini-btn" id="pickerBack">← ${esc(cfg.backLabel)}</button>
      <strong>${esc(cfg.title(chosen))}</strong>
      ${groups.length > 1
        ? `<div class="chips">${groups.map((g) => `<button class="chip${g.id === group.id ? ' active' : ''}" data-vg="${esc(g.id)}">${esc(g.name)} (${g.photos.length})</button>`).join('')}</div>`
        : `<span class="hint">${esc(cfg.countLabel ? cfg.countLabel(group.photos.length) : tr('picker.imageCount', { count: group.photos.length }))}</span>`}
    </div>
    ${group.photos.length
      ? `<div class="picker-grid">${photos.map((ph) =>
          `<div class="pick" data-key="${esc(ph)}" data-kind="${cfg.kind ? cfg.kind(ph) : 'image'}">${cfg.preview ? cfg.preview(ph) : `<img src="${fileUrl(ph)}" loading="lazy" alt="">`}<div class="p-label">${esc(cfg.photoLabel(chosen, group, ph))}</div></div>`).join('')}</div>`
      : `<div class="empty-note">${cfg.emptyPhotos}</div>`}
    ${pages > 1 ? `<div class="picker-char-head"><button type="button" class="mini-btn" id="pickerPagePrev" ${page === 0 ? 'disabled' : ''}>${esc(tr('common.previous'))}</button><span class="hint">${esc(tr('projects.assetPage', { page: i18n.formatNumber(page + 1), pages: i18n.formatNumber(pages), count: i18n.formatNumber(group.photos.length) }))}</span><button type="button" class="mini-btn" id="pickerPageNext" ${page === pages - 1 ? 'disabled' : ''}>${esc(tr('common.next'))}</button></div>` : ''}`;
  if (pages > 1) for (const [id, delta] of [['#pickerPagePrev', -1], ['#pickerPageNext', 1]]) {
    $(id).addEventListener('click', () => { state[cfg.pageKey] = page + delta; cfg.render(); });
  }
  $('#pickerBack').addEventListener('click', () => {
    state[cfg.idKey] = '';
    if (cfg.variantKey) state[cfg.variantKey] = '';
    cfg.render();
  });
  if (cfg.variantKey) body.querySelectorAll('[data-vg]').forEach((b) =>
    b.addEventListener('click', () => { state[cfg.variantKey] = b.dataset.vg; cfg.render(); }));
  bindPickerReferenceCards();
}

const entityVariantGroups = (e) => [
  { id: '', name: tr('picker.original'), photos: e.photos || [] },
  ...(e.variants || []).map((v) => ({ id: v.id, name: v.name, photos: v.photos || [] }))
];
const firstPhoto = (e) => e.photos[0] || (e.variants || []).find((v) => (v.photos || []).length)?.photos[0];
const seriesImages = (s) => (s.assetKeys || []).filter((k) => !/^(audio|video)\//.test(k));

$('#pickerCharactersActive').addEventListener('click', () => {
  state.pickerCharactersActive = !state.pickerCharactersActive;
  $('#pickerCharactersActive').setAttribute('aria-pressed', String(state.pickerCharactersActive));
  $('#pickerCharactersActive').classList.toggle('accent', state.pickerCharactersActive);
  state.pickerCharacterId = null;
  state.pickerVariantId = null;
  renderPickerCharacters();
});

function renderPickerCharacters() {
  const activeIds = new Set([...state.series, ...state.workspaceProjects]
    .filter(item => !item.archived).flatMap(item => item.characterIds || []));
  renderEntityPicker({
    idKey: 'pickerCharacterId', variantKey: 'pickerVariantId', icon: 'user',
    items: () => pinnedScope('character', state.characters).filter(c => !c.retired && (pinnedWorkspace() || !state.pickerCharactersActive || activeIds.has(c.id))), cover: firstPhoto, groups: entityVariantGroups,
    label: (c) => `${c.name}${(c.variants || []).length ? ` · ${tr('picker.versions', { count: 1 + c.variants.length })}` : ''}`,
    title: (c) => c.name, photoLabel: (c, g) => `${c.name} · ${g.name}`,
    backLabel: tr('picker.characters'), empty: esc(pinnedEmptyText('character', tr('picker.noCharacters'))),
    emptyPhotos: tr('picker.noVersionPhotos'), render: renderPickerCharacters
  });
}

function renderPickerElements() {
  renderEntityPicker({
    idKey: 'pickerElementId', variantKey: 'pickerElementVariantId', icon: 'globe',
    items: () => pinnedScope('element', state.elements), cover: firstPhoto, groups: entityVariantGroups,
    label: (el) => `${el.name} · ${ELEMENT_KIND_LABEL[el.kind] || ''}${(el.variants || []).length ? ` · ${tr('picker.versions', { count: 1 + el.variants.length })}` : ''}`,
    title: (el) => el.name, photoLabel: (el, g) => `${el.name} · ${g.name}`,
    backLabel: tr('picker.elements'), empty: esc(pinnedEmptyText('element', tr('picker.noElements'))),
    emptyPhotos: tr('picker.noVersionPhotos'), render: renderPickerElements
  });
}

function renderPickerSeries() {
  renderEntityPicker({
    idKey: 'pickerSeriesId', variantKey: null, icon: 'layers',
    items: () => state.series.filter(s => !s.archived), cover: (s) => seriesImages(s)[0],
    groups: (s) => [{ id: '', name: s.title, photos: seriesImages(s) }],
    label: (s) => `${s.title} · ${tr('picker.imageCount', { count: seriesImages(s).length })}`,
    title: (s) => s.title, photoLabel: (s) => s.title,
    backLabel: tr('picker.series'), empty: tr('picker.noSeries'),
    emptyPhotos: tr('picker.noSeriesImages'), render: renderPickerSeries
  });
}

function projectReferenceAssets(project, assets = state.pickerProjectAssets || {}) {
  const multimedia = !state.comfyPickerSlot && isVideoMultimediaPicker();
  const loraMedia = isPromptLoraMediaPicker();
  const visible = new Map(['uploads', 'generated', 'video', 'audio']
    .flatMap((zone) => assets[zone] || []).filter(contentIsVisible).map((asset) => [asset.key, asset]));
  const characterKeys = [];
  for (const character of (state.characters || []).filter((c) => contentIsVisible(c) && (project.characterIds || []).includes(c.id))) {
    const groups = [{ name: '', photos: character.photos || [] }, ...(character.variants || []).filter(contentIsVisible)];
    for (const group of groups) for (const key of group.photos || []) {
      if (!/\.(png|jpe?g|webp)$/i.test(key)) continue;
      characterKeys.push(key);
      if (!visible.has(key)) visible.set(key, { key, kind: 'image', name: [character.name, group.name].filter(Boolean).join(' · ') });
    }
  }
  return [...new Set([...(project.assetKeys || []), ...characterKeys])].map((key) => visible.get(key)).filter((asset) => {
    if (!asset) return false;
    const kind = referenceKind(asset);
    if (kind === 'image') return true;
    if (kind === 'video' && loraMedia) return true;
    return multimedia && (currentVideoModel()?.mediaLimits?.[kind] || 0) > 0;
  });
}

function renderPickerProjects() {
  const projects = (state.workspaceProjects || []).filter(project => contentIsVisible(project) && !project.archived);
  const byProject = new Map(projects.map((project) => [project.id, projectReferenceAssets(project)]));
  const byKey = new Map([...byProject.values()].flat().map((asset) => [asset.key, asset]));
  const items = (project) => byProject.get(project.id) || [];
  renderEntityPicker({
    idKey: 'pickerProjectId', pageKey: 'pickerProjectPage', pageSize: 24, icon: 'folder',
    items: () => projects, cover: (project) => items(project).find((asset) => referenceKind(asset) === 'image')?.key,
    groups: (project) => [{ id: '', name: project.name, photos: items(project).map((asset) => asset.key) }],
    label: (project) => `${workspaceProjectDisplayName(project)} · ${trn('projects.assetCount', items(project).length)}`,
    title: (project) => workspaceProjectDisplayName(project),
    photoLabel: (project, group, key) => byKey.get(key)?.name || key,
    countLabel: (count) => trn('projects.assetCount', count),
    kind: (key) => referenceKind(byKey.get(key)),
    preview: (key) => {
      const asset = byKey.get(key);
      const kind = referenceKind(asset);
      return `${nsfwBadgeHtml(asset, 'overlay')}${kind === 'audio'
        ? pickerAudioPreviewHtml(key)
        : kind === 'video' ? `<video src="${fileUrl(key)}" muted playsinline preload="metadata"></video>`
          : `<img src="${fileUrl(key)}" loading="lazy" alt="">`}`;
    },
    backLabel: tr('nav.projects'), empty: tr('picker.noProjects'),
    emptyPhotos: tr('picker.noProjectReferences'), render: renderPickerProjects
  });
}

function referenceFileKind(file) {
  const type = String(file?.type || '').toLowerCase();
  const name = String(file?.name || '').toLowerCase();
  if (type.startsWith('video/') || /\.(mp4|mov|webm)$/.test(name)) return 'video';
  if (type.startsWith('audio/') || /\.(mp3|wav)$/.test(name)) return 'audio';
  if (type.startsWith('image/') || /\.(png|jpe?g|webp)$/.test(name)) return 'image';
  return '';
}

async function uploadFiles(files, asRefs) {
  if (!files.length) return;
  // en modo reemplazo solo tiene sentido una imagen: se usa la primera
  const replacing = asRefs && state.replaceRefIndex != null;
  const inPicker = asRefs && !$('#pickerModal').hidden;
  const selection = inPicker ? state.pickerSelection : null;
  const batch = inPicker && state.pickerMulti;
  const list = replacing || (inPicker && !batch) ? files.slice(0, 1) : files;
  const multimedia = asRefs && isVideoMultimediaPicker();
  const loraMedia = asRefs && isPromptLoraMediaPicker();
  const initialRefs = [...state.refs, ...(batch ? selection.values() : [])];
  const initialRefTotal = initialRefs.length;
  const initialRefCounts = initialRefs.reduce((counts, ref) => {
    counts[referenceKind(ref)]++;
    return counts;
  }, { image: 0, video: 0, audio: 0 });
  const addedCounts = { image: 0, video: 0, audio: 0 };
  let uploaded = 0;
  for (const f of list) {
    try {
      if (inPicker && (state.pickerSelection !== selection || $('#pickerModal').hidden)) break;
      const kind = referenceFileKind(f);
      if (!kind || (!multimedia && !loraMedia && kind !== 'image') || (loraMedia && !['image', 'video'].includes(kind))) {
        toast(tr('picker.unsupported', { file: f.name }), 'err');
        continue;
      }
      if (batch) {
        const error = pickerSelectionError(null, kind);
        if (error) { toast(error, 'err'); continue; }
      }
      if (multimedia && !batch) {
        const totalLimit = activeRefLimit();
        if (initialRefTotal + addedCounts.image + addedCounts.video + addedCounts.audio >= totalLimit) {
          toast(tr('picker.totalLimit', { file: f.name, model: currentVideoModel()?.name || tr('picker.modelFallback'), count: totalLimit }), 'err');
          continue;
        }
        const mediaLimit = currentVideoModel()?.mediaLimits?.[kind];
        if (mediaLimit != null && initialRefCounts[kind] + addedCounts[kind] >= mediaLimit) {
          const label = tr(kind === 'image' ? 'create.refs.images' : kind === 'video' ? 'create.refs.videos' : 'create.refs.audios');
          toast(tr('picker.kindLimit', { file: f.name, model: currentVideoModel()?.name || tr('picker.modelFallback'), count: mediaLimit, media: label }), 'err');
          continue;
        }
      }
      // el cuerpo de la petición admite 150 MB y el base64 infla ~33%
      if (f.size > 100 * 1024 * 1024) {
        toast(tr('picker.tooLarge', { file: f.name }), 'err');
        continue;
      }
      if (multimedia) {
        // ModelArk limita a 64 MB el cuerpo completo; reservamos margen para
        // el crecimiento de base64, el prompt y las demás referencias.
        const sizeLimitMb = currentVideoModel()?.seedance25
          ? { image: 30, video: 45, audio: 15 }[kind]
          : { image: 30, video: 50, audio: 15 }[kind];
        if (f.size > sizeLimitMb * 1024 * 1024) {
          toast(tr('picker.providerLimit', { file: f.name, size: sizeLimitMb, kind: tr(kind === 'image' ? 'picker.kindImage' : kind === 'video' ? 'picker.kindVideo' : 'picker.kindAudio') }), 'err');
          continue;
        }
      }
      const dataUrl = await readFileAsDataUrl(f);
      const upload = (multimedia || loraMedia)
        ? kind === 'audio'
          ? await api('/api/assets/audio', { method: 'POST', body: { name: f.name, dataUrl, audioKind: 'sound' } })
          : await api('/api/assets/visual', { method: 'POST', body: { name: f.name, dataUrl, category: loraMedia ? 'LORAS' : '', tags: [], nsfw: loraMedia && $('#promptEditorNsfw')?.checked } })
        : await api('/api/upload', { method: 'POST', body: { name: f.name, dataUrl } });
      if (inPicker && (state.pickerSelection !== selection || $('#pickerModal').hidden)) break;
      const added = asRefs ? (batch ? selectPickerReference(upload.key, kind, f.name) : pickRef(upload.key, kind)) : true;
      if (added !== false) {
        uploaded++;
        addedCounts[kind]++;
      }
    } catch (e) {
      toast(`${f.name}: ${e.message}`, 'err');
    }
  }
  if (asRefs) {
    if (batch) {
      if (state.pickerSelection === selection) syncPickerSelection();
    } else {
      if (!inPicker || state.pickerSelection === selection) $('#pickerModal').hidden = true;
      if (!replacing && uploaded) toast(tr('picker.uploadedRefs', { count: uploaded }));
    }
  } else {
    toast(tr('picker.uploadedImages', { count: files.length }));
  }
  if (!inPicker) refreshAssets();
}

function isCreateViewActive() {
  return $('#view-create')?.classList.contains('active');
}

document.addEventListener('paste', async (e) => {
  if (!isCreateViewActive() || !['image', 'video'].includes(state.mode)) return;
  if (!e.clipboardData?.items?.length) return;
  const files = [...e.clipboardData.items]
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item, index) => {
      const file = item.getAsFile();
      if (!file) return null;
      const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      return new File([file], file.name || `clipboard-${Date.now()}-${index + 1}.${ext}`, { type: file.type });
    })
    .filter(Boolean);
  if (!files.length) return;
  e.preventDefault();
  try {
    await uploadFiles(files, true);
    toast(tr('picker.pastedImages', { count: files.length }));
  } catch (err) {
    toast(err.message, 'err');
  }
});

// ---------------------------------------------------------------------------
// assets
// ---------------------------------------------------------------------------

const AUDIO_KIND_LABELS = {
  voice: tr('assets.audio.voice'),
  music: tr('assets.audio.music'),
  sound: tr('assets.audio.sound')
};
const splitMusicTags = (value) => [...new Set(String(value || '').split(',').map((tag) => tag.trim()).filter(Boolean))].slice(0, 30);
const musicTagSummary = (tags = {}) => [...(tags.genres || []), ...(tags.instruments || []), ...(tags.moods || [])];
const splitVisualTags = (value) => [...new Set(String(value || '').split(',').map((tag) => tag.trim()).filter(Boolean))].slice(0, 40);

function visualAssetItems() {
  return ['generated', 'uploads', 'video'].flatMap((zone) => state.assets[zone] || []);
}

function updateVisualTaxonomyOptions() {
  const items = visualAssetItems();
  const categories = [...new Set(items.map((item) => String(item.category || '').trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, i18n.localeTag()));
  const tags = [...new Set(items.flatMap((item) => item.tags || []).map((tag) => String(tag).trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, i18n.localeTag()));
  $('#visualCategoryList').innerHTML = categories.map((category) => `<option value="${esc(category)}"></option>`).join('');
  $('#assetTagsList').innerHTML = tags.map((tag) => `<option value="${esc(tag)}"></option>`).join('');
}

function openVisualUpload(kind = 'image') {
  state.visualUploadKind = kind === 'video' ? 'video' : 'image';
  $('#visualUploadForm').reset();
  $('#visualUploadNsfw').checked = Boolean(state.config?.nsfwUploadDefault);
  $('#visualUploadTitle').textContent = state.visualUploadKind === 'video' ? tr('assets.uploadVideos') : tr('assets.uploadImages');
  $('#visualUploadHint').textContent = state.visualUploadKind === 'video'
    ? tr('assets.uploadVideoHint')
    : tr('assets.uploadImageHint');
  $('#visualUploadFiles').accept = state.visualUploadKind === 'video'
    ? '.mp4,.mov,.m4v,.webm,video/mp4,video/quicktime,video/webm'
    : '.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp';
  $('#visualUploadStatus').textContent = '';
  updateVisualTaxonomyOptions();
  $('#visualUploadModal').hidden = false;
}

function closeVisualUpload() {
  $('#visualUploadModal').hidden = true;
  $('#visualUploadForm').reset();
}

$('#visualUploadClose').addEventListener('click', closeVisualUpload);
$('#visualUploadCancel').addEventListener('click', closeVisualUpload);
$('#visualUploadModal').addEventListener('click', (event) => { if (event.target.id === 'visualUploadModal') closeVisualUpload(); });
$('#visualUploadForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const files = [...($('#visualUploadFiles').files || [])];
  if (!files.length) return;
  const invalidType = files.find((file) => state.visualUploadKind === 'video'
    ? !file.type.startsWith('video/') && !/\.(mp4|mov|m4v|webm)$/i.test(file.name)
    : !file.type.startsWith('image/') && !/\.(png|jpe?g|webp)$/i.test(file.name));
  if (invalidType) return toast(tr('assets.uploadInvalidType', { file: invalidType.name }), 'err');
  const oversized = files.find((file) => file.size > 100 * 1024 * 1024);
  if (oversized) return toast(tr('assets.uploadTooLarge', { file: oversized.name }), 'err');
  const submit = $('#visualUploadSubmit');
  submit.disabled = true;
  const category = $('#visualUploadCategory').value.trim();
  const tags = splitVisualTags($('#visualUploadTags').value);
  let uploaded = 0;
  const failures = [];
  for (const [index, file] of files.entries()) {
    $('#visualUploadStatus').textContent = tr('assets.uploadProgress', { current: index + 1, total: files.length, file: file.name });
    try {
      await api('/api/assets/visual', {
        method: 'POST',
        body: { name: file.name, dataUrl: await readFileAsDataUrl(file), category, tags, nsfw: $('#visualUploadNsfw').checked }
      });
      uploaded++;
    } catch (error) {
      failures.push(`${file.name}: ${error.message}`);
    }
  }
  submit.disabled = false;
  if (uploaded) {
    closeVisualUpload();
    state.assetsZone = state.visualUploadKind === 'video' ? 'video' : 'uploads';
    $$('#view-assets .tabs .tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.zone === state.assetsZone));
    $('#audioKindTabs').hidden = true;
    await refreshAssets();
  }
  if (failures.length) toast(trn('assets.uploadPartial', files.length, { uploaded, total: files.length, error: failures[0] }), 'err');
  else toast(trn(state.visualUploadKind === 'video' ? 'assets.uploadedVideos' : 'assets.uploadedImages', uploaded));
});

$$('[data-password-toggle]').forEach((button) => {
  button.setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-label', tr('common.showPassword', {}, 'Mostrar clave'));
  button.title = tr('common.showPassword', {}, 'Mostrar clave');
  button.addEventListener('click', () => {
    const input = button.closest('.key-row')?.querySelector('input');
    if (!input) return;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.classList.toggle('active', visible);
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute('aria-label', visible ? tr('common.hidePassword', {}, 'Ocultar clave') : tr('common.showPassword', {}, 'Mostrar clave'));
    button.title = visible ? tr('common.hidePassword', {}, 'Ocultar clave') : tr('common.showPassword', {}, 'Mostrar clave');
  });
});

function openVisualClassify(keys, { category = '', tags = [], nsfw = false } = {}) {
  state.visualClassifyKeys = [...new Set(keys)].filter((key) => /^(generated|uploads|video)\//.test(key));
  if (!state.visualClassifyKeys.length) return toast(tr('assets.classify.selectFirst'), 'err');
  $('#visualClassifyForm').reset();
  $('#visualClassifyCategory').value = category || '';
  $('#visualClassifyTags').value = (tags || []).join(', ');
  $('#visualClassifyNsfw').checked = Boolean(nsfw);
  $('#visualClassifyHint').textContent = trn('assets.classify.count', state.visualClassifyKeys.length);
  updateVisualTaxonomyOptions();
  $('#visualClassifyModal').hidden = false;
}

function closeVisualClassify() {
  $('#visualClassifyModal').hidden = true;
  state.visualClassifyKeys = [];
}

$('#visualClassifyClose').addEventListener('click', closeVisualClassify);
$('#visualClassifyCancel').addEventListener('click', closeVisualClassify);
$('#visualClassifyModal').addEventListener('click', (event) => { if (event.target.id === 'visualClassifyModal') closeVisualClassify(); });
$('#visualClassifyForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  try {
    const result = await api('/api/assets/visual-metadata', {
      method: 'POST',
      body: {
        keys: state.visualClassifyKeys,
        category: $('#visualClassifyCategory').value.trim(),
        tags: splitVisualTags($('#visualClassifyTags').value),
        nsfw: $('#visualClassifyNsfw').checked
      }
    });
    const count = result.keys?.length || state.visualClassifyKeys.length;
    closeVisualClassify();
    state.selectedAssets.clear();
    await refreshAssets();
    toast(trn('assets.classified', count));
  } catch (error) {
    if (submit) submit.disabled = false;
    toast(error.message, 'err');
  }
});

function openAudioUpload({ kind = 'voice' } = {}) {
  $('#audioUploadForm').reset();
  $('#audioUploadNsfw').checked = Boolean(state.config?.nsfwUploadDefault);
  $('#audioUploadKind').value = ['voice', 'music', 'sound'].includes(kind) ? kind : 'voice';
  $('#audioUploadMusicTags').hidden = $('#audioUploadKind').value !== 'music';
  $('#audioUploadModal').hidden = false;
}

function closeAudioUpload() {
  $('#audioUploadModal').hidden = true;
}

$('#audioUploadKind').addEventListener('change', () => {
  $('#audioUploadMusicTags').hidden = $('#audioUploadKind').value !== 'music';
});
$('#audioUploadClose').addEventListener('click', closeAudioUpload);
$('#audioUploadCancel').addEventListener('click', closeAudioUpload);
$('#audioUploadModal').addEventListener('click', (event) => { if (event.target.id === 'audioUploadModal') closeAudioUpload(); });
$('#audioUploadForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const file = $('#audioUploadFile').files?.[0];
  if (!file) return;
  if (file.size > 100 * 1024 * 1024) return toast(tr('assets.audio.tooLarge'), 'err');
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  try {
    const audioKind = $('#audioUploadKind').value;
    await api('/api/assets/audio', {
      method: 'POST',
      body: {
        name: file.name,
        dataUrl: await readFileAsDataUrl(file),
        audioKind,
        nsfw: $('#audioUploadNsfw').checked,
        musicTags: {
          genres: splitMusicTags($('#audioUploadGenres').value),
          instruments: splitMusicTags($('#audioUploadInstruments').value),
          moods: splitMusicTags($('#audioUploadMoods').value)
        }
      }
    });
    closeAudioUpload();
    await refreshAssets();
    toast(tr('assets.audio.uploaded', { type: AUDIO_KIND_LABELS[audioKind] }), 'ok');
  } catch (error) {
    toast(error.message, 'err');
  } finally {
    if (submit) submit.disabled = false;
  }
});

async function refreshAssets() {
  state.assets = await api('/api/assets');
  if (assetAudioKey && !(state.assets.audio || []).some((item) => item.key === assetAudioKey)) closeAssetAudioPlayer();
  else if (assetAudioKey) updateAssetAudioPlayer();
  renderAssetFilterOptions();
  renderAssetsGrid();
}

function renderAssetFilterOptions() {
  const charSel = $('#assetFilterCharacter');
  const seriesSel = $('#assetFilterSeries');
  const projectSel = $('#assetFilterProject');
  const characters = pinnedScope('character', state.characters);
  charSel.innerHTML = `<option value="">${esc(tr('common.allMasculine'))}</option>` + characters.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
  seriesSel.innerHTML = `<option value="">${esc(tr('common.allFeminine'))}</option>` + state.series.map((s) => `<option value="${s.id}">${esc(s.title)}${s.archived ? ' · ' + esc(tr('series.finished')) : ''}</option>`).join('');
  projectSel.innerHTML = `<option value="">${esc(tr('common.allMasculine'))}</option>` + state.workspaceProjects.map((project) => `<option value="${project.id}">${esc(workspaceProjectDisplayName(project))}</option>`).join('');
  charSel.value = characters.some((c) => c.id === state.assetFilterCharacterId) ? state.assetFilterCharacterId : '';
  seriesSel.value = state.series.some((s) => s.id === state.assetFilterSeriesId) ? state.assetFilterSeriesId : '';
  projectSel.value = state.workspaceProjects.some((project) => project.id === state.assetFilterProjectId) ? state.assetFilterProjectId : '';
  state.assetFilterCharacterId = charSel.value;
  state.assetFilterSeriesId = seriesSel.value;
  state.assetFilterProjectId = projectSel.value;
  const visualItems = state.assetsZone === 'audio' ? [] : (state.assets[state.assetsZone] || []);
  const categories = [...new Set(visualItems.map((item) => String(item.category || '').trim()).filter(Boolean))]
    .sort((left, right) => left.localeCompare(right, i18n.localeTag()));
  $('#assetFilterCategory').innerHTML = `<option value="">${esc(tr('common.allFeminine'))}</option>` + categories.map((category) =>
    `<option value="${esc(category)}">${esc(category)}</option>`).join('');
  $('#assetFilterCategory').value = categories.includes(state.assetFilterCategory) ? state.assetFilterCategory : '';
  state.assetFilterCategory = $('#assetFilterCategory').value;
  $('#assetFilterSearch').value = state.assetFilterSearch;
  $('#assetFilterTags').value = state.assetFilterTags;
  $$('[data-visual-asset-filter]').forEach((field) => { field.hidden = state.assetsZone === 'audio'; });
  updateVisualTaxonomyOptions();
}

$('#assetFilterCharacter').addEventListener('change', () => {
  state.assetFilterCharacterId = $('#assetFilterCharacter').value;
  renderAssetsGrid();
});
$('#assetFilterSeries').addEventListener('change', () => {
  state.assetFilterSeriesId = $('#assetFilterSeries').value;
  renderAssetsGrid();
});
$('#assetFilterProject').addEventListener('change', () => {
  state.assetFilterProjectId = $('#assetFilterProject').value;
  renderAssetsGrid();
});
$('#assetFilterSearch').addEventListener('input', () => {
  state.assetFilterSearch = $('#assetFilterSearch').value;
  renderAssetsGrid();
});
$('#assetFilterCategory').addEventListener('change', () => {
  state.assetFilterCategory = $('#assetFilterCategory').value;
  renderAssetsGrid();
});
$('#assetFilterTags').addEventListener('input', () => {
  state.assetFilterTags = $('#assetFilterTags').value;
  renderAssetsGrid();
});

$$('#view-assets .tabs .tab[data-zone]').forEach((t) => {
  t.addEventListener('click', () => {
    state.assetsZone = t.dataset.zone;
    state.selectedAssets.clear();
    $$('#view-assets .tabs .tab').forEach((x) => x.classList.toggle('active', x === t));
    $('#audioKindTabs').hidden = state.assetsZone !== 'audio';
    $('#btnUploadAsset').innerHTML = state.assetsZone === 'audio'
      ? `${IC('upload')} ${esc(tr('assets.audio.upload'))}`
      : state.assetsZone === 'video' ? `${IC('upload')} ${esc(tr('assets.uploadVideos'))}` : `${IC('upload')} ${esc(tr('assets.uploadImages'))}`;
    renderAssetFilterOptions();
    renderAssetsGrid();
  });
});

$$('#audioKindTabs [data-audio-kind]').forEach((button) => button.addEventListener('click', () => {
  state.assetAudioKind = button.dataset.audioKind;
  $$('#audioKindTabs [data-audio-kind]').forEach((item) => item.classList.toggle('active', item === button));
  state.selectedAssets.clear();
  renderAssetsGrid();
}));

$('#btnUploadAsset').addEventListener('click', () => {
  if (state.assetsZone === 'audio') {
    const kind = state.assetAudioKind === 'all' ? 'voice' : state.assetAudioKind;
    return openAudioUpload({ kind });
  }
  openVisualUpload(state.assetsZone === 'video' ? 'video' : 'image');
});

function renderAssetsGrid() {
  const grid = $('#assetsGrid');
  const allItems = state.assets[state.assetsZone] || [];
  const items = visibleAssets();
  $('#assetsSummary').textContent = tr('assets.summary', { visible: items.length, total: allItems.length });
  updateAssetSelection();
  if (!items.length) {
    grid.innerHTML = `<div class="empty-note">${esc(tr('assets.emptyRange'))}</div>`;
    return;
  }
  grid.innerHTML = '';
  for (const group of groupAssetSessions(items)) {
    const section = document.createElement('section');
    section.className = 'asset-session';
    const start = new Date(group[group.length - 1].mtime);
    const end = new Date(group[0].mtime);
    const title = i18n.formatDate(start, { weekday: 'long', day: 'numeric', month: 'long' });
    const time = (date) => i18n.formatDate(date, { hour: '2-digit', minute: '2-digit' });
    section.innerHTML = `<div class="asset-session-head"><div><h3>${esc(title)}</h3><span>${time(start)}–${time(end)} · ${esc(trn('assets.fileCount', group.length))}</span></div><button class="mini-btn session-select">${esc(tr('assets.selectGroup'))}</button></div><div class="asset-session-grid"></div>`;
    const sessionGrid = section.querySelector('.asset-session-grid');
    section.querySelector('.session-select').addEventListener('click', () => {
      const every = group.every((a) => state.selectedAssets.has(a.key));
      group.forEach((a) => every ? state.selectedAssets.delete(a.key) : state.selectedAssets.add(a.key));
      syncAssetSelectionUi();
    });
    for (const a of group) {
      const card = document.createElement('div');
      card.className = `asset-card${state.selectedAssets.has(a.key) ? ' selected' : ''}`;
      card.dataset.assetKey = a.key;
      card.innerHTML = `<button class="asset-check" title="${esc(tr('assets.select'))}">${state.selectedAssets.has(a.key) ? '✓' : ''}</button>${assetAssociationButtonsHtml(a.key)}<a class="asset-download" href="${fileUrl(a.key)}" download="${esc(a.name)}" title="${esc(tr('common.download'))}">${IC('download')}</a><button class="asset-info" title="${esc(tr('common.information'))}">${IC('info')}</button>${a.prompt ? `<button class="asset-copy" title="${esc(tr('common.copyPrompt'))}">${IC('copy')}</button>` : ''}<button class="asset-delete" title="${esc(tr('common.delete'))}">${IC('trash')}</button>`;
      if (a.nsfw) card.insertAdjacentHTML('beforeend', nsfwBadgeHtml(a, 'overlay'));
      if (state.assetsZone === 'audio') {
        const kind = a.audioKind || 'voice';
        const tags = kind === 'music' ? musicTagSummary(a.musicTags).slice(0, 4) : [];
        card.insertAdjacentHTML('beforeend', `<div class="audio-tile" data-audiokey="${esc(a.key)}" title="${esc(tr('assets.audio.openPlayer'))}"><span class="audio-kind-badge ${kind}">${esc(AUDIO_KIND_LABELS[kind] || tr('common.audio'))}</span><span class="audio-tile-icon">${IC('play', 'ic ic-lg')}</span><span class="audio-dur audio-tile-dur" data-durkey="${esc(a.key)}"></span></div><div class="a-name">${esc(a.name)}</div>${tags.length ? `<div class="audio-card-tags">${tags.map((tag) => `<span>${esc(tag)}</span>`).join('')}</div>` : ''}`);
        card.querySelector('.audio-tile').addEventListener('click', () => toggleAudioPlay(card, a.key));
      } else if (state.assetsZone === 'video') {
        const thumbnailUrl = fileUrl(a.key) + (fileUrl(a.key).includes('?') ? '&' : '?') + 'thumbnailVersion=' + encodeURIComponent(a.mtime || 0);
        card.insertAdjacentHTML('beforeend', `<img data-video-thumbnail="${esc(thumbnailUrl)}" alt="${esc(a.name)}"><div class="a-name">${esc(a.name)}</div>`);
        card.querySelector('img').addEventListener('click', () => openLightbox(a.key, items.map((item) => item.key)));
      } else {
        card.insertAdjacentHTML('beforeend', `<img src="${fileUrl(a.key)}" loading="lazy" alt=""><div class="a-name">${esc(a.name)}</div>`);
        card.querySelector('img').addEventListener('click', () => openLightbox(a.key, items.map((item) => item.key)));
      }
      if (state.assetsZone !== 'audio' && (a.category || a.tags?.length)) {
        card.insertAdjacentHTML('beforeend', `<div class="asset-card-taxonomy">${a.category ? `<span class="category">${esc(a.category)}</span>` : ''}${(a.tags || []).slice(0, 3).map((tag) => `<span>${esc(tag)}</span>`).join('')}</div>`);
      }
      card.querySelector('.asset-check').addEventListener('click', () => toggleAssetSelection(a.key));
      card.querySelector('.asset-series')?.addEventListener('click', () => openSeriesAssign(a.key));
      card.querySelector('.asset-workspace-project')?.addEventListener('click', () => openProjectAssign(a.key));
      card.querySelector('.asset-pinned:not([disabled])')?.addEventListener('click', () => assignAssetsToPinned([a.key]));
      card.querySelector('.asset-info').addEventListener('click', () => openAssetInfo(a));
      card.querySelector('.asset-copy')?.addEventListener('click', () => copyPrompt(a.prompt));
      card.querySelector('.asset-delete').addEventListener('click', () => deleteAssets([a.key]));
      sessionGrid.appendChild(card);
    }
    grid.appendChild(section);
  }
  if (state.assetsZone === 'audio') fillAudioDurations(grid);
  if (assetAudioKey) updateAssetAudioPlayer();
  syncAssetAudioTiles();
}

const STYLE_CATEGORY = 'Estilos';
const LORA_CATEGORY = 'LORAS';
const ARTISTIC_STYLE_LABEL = 'ARTISTIC STYLE';

function isStylePrompt(pr) {
  return pr?.kind === 'style' || String(pr?.category || '').trim().toLowerCase() === STYLE_CATEGORY.toLowerCase();
}

function isLoraPrompt(pr) {
  return pr?.kind === 'lora' || String(pr?.category || '').trim().toLowerCase() === LORA_CATEGORY.toLowerCase();
}

function contentIsVisible(item) {
  return Boolean(state.config?.nsfwEnabled) || !item?.nsfw;
}

function nsfwBadgeHtml(item, extraClass = '') {
  return item?.nsfw
    ? `<span class="nsfw-badge${extraClass ? ` ${extraClass}` : ''}" title="${esc(tr('common.nsfwContent'))}" aria-label="${esc(tr('common.nsfwContent'))}">${IC('alert')}<span>NSFW</span></span>`
    : '';
}

function loraSearchText(pr) {
  const lora = pr?.lora || {};
  return [pr?.title, pr?.category, lora.description, lora.fileName, lora.usageInfo,
    ...(lora.triggerWords || []), ...(lora.useCases || []).flatMap((item) => [item.name, item.prompt])].filter(Boolean).join(' ');
}

function prepareLoraPromptTarget() {
  if (!['image', 'comfyui'].includes(state.mode)) setMode('image');
  goToCreate();
  promptBox.focus();
}

function insertLoraTrigger(trigger) {
  const word = String(trigger || '').trim();
  if (!word) return;
  prepareLoraPromptTarget();
  const current = promptBox.value.trimEnd();
  promptBox.value = current ? `${current.replace(/[\s,]+$/, '')}, ${word}` : word;
  renderHighlight();
  promptBox.setSelectionRange(promptBox.value.length, promptBox.value.length);
  toast(tr('prompts.lora.triggerAdded', { trigger: word }));
}

function insertLoraUseCase(useCase) {
  const text = String(useCase?.prompt || '').trim();
  if (!text) return;
  prepareLoraPromptTarget();
  promptBox.value = text;
  renderHighlight();
  promptBox.setSelectionRange(promptBox.value.length, promptBox.value.length);
  toast(tr('prompts.lora.useCaseApplied', { name: useCase.name || tr('prompts.lora.unnamed') }));
}

function loraInvocationHtml(pr, prefix = '') {
  const lora = pr?.lora || {};
  return `${(lora.triggerWords || []).length ? `<div class="prompt-lora-triggers">${lora.triggerWords.map((trigger, index) => `<button type="button" class="prompt-lora-trigger" data-${prefix}lora-trigger="${index}" title="${esc(tr('prompts.lora.addWithComma'))}">${esc(trigger)}</button>`).join('')}</div>` : ''}
    ${(lora.useCases || []).length ? `<div class="prompt-lora-cases">${lora.useCases.map((item, index) => `<button type="button" class="prompt-lora-case${item.mediaKey ? ' has-media' : ''}" data-${prefix}lora-case="${index}" title="${esc(item.prompt)}">${item.mediaKey ? IC(isVideoMediaKey(item.mediaKey) ? 'film' : 'image') : ''}${esc(item.name)}</button>`).join('')}</div>` : ''}`;
}

function bindLoraInvocation(root, pr, prefix = '') {
  root.querySelectorAll(`[data-${prefix}lora-trigger]`).forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    insertLoraTrigger(pr.lora?.triggerWords?.[Number(button.getAttribute(`data-${prefix}lora-trigger`))]);
  }));
  root.querySelectorAll(`[data-${prefix}lora-case]`).forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    insertLoraUseCase(pr.lora?.useCases?.[Number(button.getAttribute(`data-${prefix}lora-case`))]);
  }));
}

function addStyleReference(key) {
  if (!key) return true;
  const existing = state.refs.find((ref) => ref.key === key);
  if (existing) {
    existing.label = ARTISTIC_STYLE_LABEL;
    renderRefs();
    return true;
  }
  const model = activeRefModel();
  const maxRefs = activeRefLimit();
  if (state.refs.length >= maxRefs) {
    toast(trn('prompts.style.referenceLimit', maxRefs, { model: model.name }), 'err');
    return false;
  }
  state.refs.unshift({ key, fromChar: false, label: ARTISTIC_STYLE_LABEL });
  renderRefs();
  return true;
}

function insertSavedPrompt(text, position = promptBox.selectionStart ?? promptBox.value.length) {
  const content = String(text || '').trim();
  if (!content) return;
  const before = promptBox.value.slice(0, position);
  const after = promptBox.value.slice(position);
  const insertion = `${before && !/\s$/.test(before) ? ' ' : ''}${content}${after && !/^\s/.test(after) ? ' ' : ''}`;
  promptBox.setRangeText(insertion, position, position, 'end');
  promptBox.dispatchEvent(new Event('input', { bubbles: true }));
}

function usePrompt(pr) {
  if (isLoraPrompt(pr)) return;
  const position = promptBox.selectionStart ?? promptBox.value.length;
  const mode = isStylePrompt(pr) ? 'image' : (['audio', 'video'].includes(pr.mode) ? pr.mode : 'image');
  setMode(mode);
  if (isStylePrompt(pr) && !addStyleReference(pr.styleImageKey)) return;
  insertSavedPrompt(pr.text, position);
  goToCreate();
  promptBox.focus();
}

function promptCategories(mode = null) {
  const source = mode ? state.prompts.filter((p) => (p.mode || 'image') === mode) : state.prompts;
  const fromPrompts = source.map((p) => p.category || 'General');
  const extra = mode
    ? (state.promptCategoriesExtra[mode] || [])
    : Object.values(state.promptCategoriesExtra).flat();
  const builtIn = !mode || mode === 'image' ? [STYLE_CATEGORY, LORA_CATEGORY] : [];
  return [...new Set([...builtIn, ...fromPrompts, ...extra])].sort((a, b) => a.localeCompare(b, i18n.localeTag()));
}

function sameCategoryName(left, right) {
  return String(left || '').trim().toLocaleLowerCase(i18n.localeTag()) === String(right || '').trim().toLocaleLowerCase(i18n.localeTag());
}

function isManagedPromptCategory(name) {
  return Boolean(name) && !['General', STYLE_CATEGORY, LORA_CATEGORY].some((reserved) => sameCategoryName(reserved, name));
}

function promptEditorIsStyle() {
  return String($('#promptEditorCategory').value || '').trim().toLowerCase() === STYLE_CATEGORY.toLowerCase();
}

function promptEditorIsLora() {
  return String($('#promptEditorCategory').value || '').trim().toLowerCase() === LORA_CATEGORY.toLowerCase();
}

function isVideoMediaKey(key) {
  return /^video\//i.test(String(key || '')) || /\.(mp4|mov|m4v|webm)$/i.test(String(key || ''));
}

function promptMediaPreviewHtml(key, alt = '') {
  if (!key) return '';
  return isVideoMediaKey(key)
    ? `<video src="${esc(fileUrl(key))}" muted controls preload="metadata" aria-label="${esc(alt)}"></video>`
    : `<img src="${esc(fileUrl(key))}" alt="${esc(alt)}">`;
}

function renderPromptStylePreview() {
  const key = state.promptEditor?.styleImageKey || '';
  $('#promptStylePreview').innerHTML = key
    ? `${promptMediaPreviewHtml(key, promptEditorIsLora() ? tr('prompts.lora.illustrativeFile') : tr('prompts.style.reference'))}${promptEditorIsLora() ? '' : `<span class="prompt-style-label">${ARTISTIC_STYLE_LABEL}</span>`}`
    : `<div class="prompt-style-placeholder">${esc(promptEditorIsLora() ? tr('prompts.lora.optionalImage') : tr('prompts.style.chooseImage'))}</div>`;
}

function renderPromptLoraTriggers() {
  const words = state.promptEditor?.loraTriggerWords || [];
  $('#promptLoraTriggerChips').innerHTML = words.length
    ? words.map((word, index) => `<span class="prompt-lora-editor-trigger">${esc(word)}<button type="button" data-lora-remove-trigger="${index}" title="${esc(tr('common.remove'))}">×</button></span>`).join('')
    : `<span class="hint">${esc(tr('prompts.lora.noTriggers'))}</span>`;
  $('#promptLoraTriggerChips').querySelectorAll('[data-lora-remove-trigger]').forEach((button) => button.addEventListener('click', () => {
    state.promptEditor.loraTriggerWords.splice(Number(button.dataset.loraRemoveTrigger), 1);
    renderPromptLoraTriggers();
  }));
}

function addPromptLoraTrigger() {
  if (!state.promptEditor) return;
  const input = $('#promptLoraTriggerInput');
  const additions = input.value.split(',').map((word) => word.trim()).filter(Boolean);
  const existing = new Set(state.promptEditor.loraTriggerWords.map((word) => word.toLocaleLowerCase()));
  for (const word of additions) {
    if (!existing.has(word.toLocaleLowerCase()) && state.promptEditor.loraTriggerWords.length < 50) {
      state.promptEditor.loraTriggerWords.push(word.slice(0, 120));
      existing.add(word.toLocaleLowerCase());
    }
  }
  input.value = '';
  renderPromptLoraTriggers();
  input.focus();
}

function renderPromptLoraUseCases() {
  const useCases = state.promptEditor?.loraUseCases || [];
  $('#promptLoraUseCases').innerHTML = useCases.length ? useCases.map((item, index) => `
    <div class="prompt-lora-use-case" data-lora-use-case="${index}">
      <input type="text" maxlength="100" value="${esc(item.name || '')}" placeholder="${esc(tr('prompts.lora.caseName'))}">
      <textarea maxlength="4000" placeholder="${esc(tr('prompts.lora.casePrompt'))}">${esc(item.prompt || '')}</textarea>
      <div class="prompt-lora-case-media">${item.mediaKey ? `<div class="prompt-lora-case-preview">${promptMediaPreviewHtml(item.mediaKey, tr('prompts.lora.caseReference', { name: item.name || tr('prompts.lora.useCase').toLocaleLowerCase() }))}</div>` : `<span class="hint">${esc(tr('prompts.lora.noCaseMedia'))}</span>`}
        <button type="button" class="mini-btn" data-lora-case-upload="${index}">${IC('upload')} ${esc(tr('common.upload'))}</button>
        <button type="button" class="mini-btn" data-lora-case-assets="${index}">${IC('image')} Assets</button>
        ${item.mediaKey ? `<button type="button" class="mini-btn danger" data-lora-case-clear="${index}">${esc(tr('common.remove'))}</button>` : ''}
      </div>
      <button type="button" class="icon-btn" data-lora-remove-case="${index}" title="${esc(tr('prompts.lora.removeCase'))}">${IC('trash')}</button>
    </div>`).join('') : `<span class="hint">${esc(tr('prompts.lora.addCasesHint'))}</span>`;
  $('#promptLoraUseCases').querySelectorAll('[data-lora-use-case]').forEach((row) => {
    const index = Number(row.dataset.loraUseCase);
    row.querySelector('input').addEventListener('input', (event) => { state.promptEditor.loraUseCases[index].name = event.target.value; });
    row.querySelector('textarea').addEventListener('input', (event) => { state.promptEditor.loraUseCases[index].prompt = event.target.value; });
  });
  $('#promptLoraUseCases').querySelectorAll('[data-lora-remove-case]').forEach((button) => button.addEventListener('click', () => {
    state.promptEditor.loraUseCases.splice(Number(button.dataset.loraRemoveCase), 1);
    renderPromptLoraUseCases();
  }));
  $('#promptLoraUseCases').querySelectorAll('[data-lora-case-assets]').forEach((button) => button.addEventListener('click', () => {
    state.promptLoraMediaTarget = Number(button.dataset.loraCaseAssets);
    state.promptStyleImagePick = true;
    openPicker();
  }));
  $('#promptLoraUseCases').querySelectorAll('[data-lora-case-upload]').forEach((button) => button.addEventListener('click', () => {
    state.promptLoraMediaTarget = Number(button.dataset.loraCaseUpload);
    $('#promptStyleUpload').click();
  }));
  $('#promptLoraUseCases').querySelectorAll('[data-lora-case-clear]').forEach((button) => button.addEventListener('click', () => {
    state.promptEditor.loraUseCases[Number(button.dataset.loraCaseClear)].mediaKey = '';
    renderPromptLoraUseCases();
  }));
}

function fillPromptLoraFields() {
  const lora = state.promptEditor?.lora || {};
  $('#promptLoraDescription').value = lora.description || '';
  $('#promptLoraFileName').value = lora.fileName || '';
  $('#promptLoraUsageInfo').value = lora.usageInfo || '';
  renderPromptLoraTriggers();
  renderPromptLoraUseCases();
}

function syncPromptEditorStyleFields() {
  const isStyle = promptEditorIsStyle();
  const isLora = promptEditorIsLora();
  $('#promptStyleFields').hidden = !(isStyle || isLora);
  $('#promptLoraFields').hidden = !isLora;
  $('#promptStyleAnalyzeBtn').hidden = isLora;
  $('#promptStyleStatus').textContent = isLora
    ? tr('prompts.lora.optionalNotReference')
    : tr('prompts.style.requiredAnalysis');
  $('#promptEditorTextField').hidden = isLora;
  $('#promptEditorTextLabel').textContent = isStyle ? tr('prompts.style.promptEnglish') : 'Prompt';
  $('#promptEditorMode').disabled = isStyle || isLora;
  $('#promptEditorText').required = !isLora;
  if (isStyle || isLora) $('#promptEditorMode').value = 'image';
  renderPromptStylePreview();
  if (isLora && !state.promptEditor?.loraFieldsFilled) {
    state.promptEditor.loraFieldsFilled = true;
    fillPromptLoraFields();
  }
}

function renderPromptEditorCategories() {
  const cats = promptCategories($('#promptEditorMode').value);
  chipRow($('#promptEditorCategoryChips'), cats, $('#promptEditorCategory').value.trim(), (c) => {
    $('#promptEditorCategory').value = c;
    renderPromptEditorCategories();
  });
  syncPromptEditorStyleFields();
}

function openPromptEditor({ prompt = null, initialText = '', initialMode = state.mode, source = 'library' } = {}) {
  state.promptEditor = {
    id: prompt?.id || null, source, styleImageKey: prompt?.lora?.mediaKey || prompt?.styleImageKey || '', lora: prompt?.lora || {}, nsfw: Boolean(prompt?.nsfw),
    loraTriggerWords: [...(prompt?.lora?.triggerWords || [])],
    loraUseCases: (prompt?.lora?.useCases || []).map((item) => ({ ...item })),
    loraFieldsFilled: false
  };
  $('#promptEditorTitle').textContent = prompt ? tr('prompts.editor.editTitle') : tr('prompts.editor.newTitle');
  $('#promptEditorName').value = prompt?.title || (initialText ? initialText.slice(0, 60) : '');
  $('#promptEditorCategory').value = prompt?.category || 'General';
  $('#promptEditorMode').value = prompt?.mode || (['audio', 'video'].includes(initialMode) ? initialMode : 'image');
  $('#promptEditorText').value = prompt?.text || initialText || '';
  $('#promptEditorNsfw').checked = Boolean(prompt?.nsfw);
  renderPromptEditorPin(prompt?.id || '');
  renderPromptEditorCategories();
  $('#promptEditorModal').hidden = false;
  setTimeout(() => $('#promptEditorName').focus(), 0);
}

$('#promptEditorMode').addEventListener('change', renderPromptEditorCategories);
$('#promptEditorCategory').addEventListener('input', renderPromptEditorCategories);
$('#promptLoraAddTrigger').addEventListener('click', addPromptLoraTrigger);
$('#promptLoraTriggerInput').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); addPromptLoraTrigger(); } });
$('#promptLoraAddUseCase').addEventListener('click', () => {
  if (!state.promptEditor) return;
  state.promptEditor.loraUseCases.push({ name: '', prompt: '', mediaKey: '' });
  renderPromptLoraUseCases();
  $('#promptLoraUseCases [data-lora-use-case]:last-child input')?.focus();
});

$('#promptStyleUploadBtn').addEventListener('click', () => { state.promptLoraMediaTarget = null; $('#promptStyleUpload').click(); });
$('#promptStyleUpload').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || !state.promptEditor) return;
  try {
    $('#promptStyleStatus').textContent = tr('prompts.style.uploading');
    const kind = referenceFileKind(file);
    if (promptEditorIsStyle() && kind !== 'image') throw new Error(tr('prompts.style.imageOnly'));
    if (promptEditorIsLora() && !['image', 'video'].includes(kind)) throw new Error(tr('prompts.lora.mediaOnly'));
    const dataUrl = await readFileAsDataUrl(file);
    const { key } = promptEditorIsLora()
      ? await api('/api/assets/visual', { method: 'POST', body: { name: file.name, dataUrl, category: 'LORAS', tags: [], nsfw: $('#promptEditorNsfw').checked } })
      : await api('/api/upload', { method: 'POST', body: { name: file.name, dataUrl } });
    if (typeof state.promptLoraMediaTarget === 'number') {
      const item = state.promptEditor.loraUseCases?.[state.promptLoraMediaTarget];
      if (item) item.mediaKey = key;
      renderPromptLoraUseCases();
    } else {
      state.promptEditor.styleImageKey = key;
    }
    state.promptLoraMediaTarget = null;
    renderPromptStylePreview();
    $('#promptStyleStatus').textContent = promptEditorIsLora()
      ? tr('prompts.lora.mediaReady')
      : tr('prompts.style.imageReady');
  } catch (err) {
    $('#promptStyleStatus').textContent = err.message;
    toast(err.message, 'err');
  }
});
$('#promptStyleAssetsBtn').addEventListener('click', () => {
  state.promptLoraMediaTarget = null;
  state.promptStyleImagePick = true;
  openPicker();
  $('#pickerTitle').textContent = promptEditorIsLora() ? tr('prompts.lora.chooseMedia') : tr('prompts.style.chooseImageTitle');
});
$('#promptStyleAnalyzeBtn').addEventListener('click', async () => {
  const key = state.promptEditor?.styleImageKey;
  if (!key) return toast(tr('prompts.style.chooseBeforeAnalyze'), 'err');
  const button = $('#promptStyleAnalyzeBtn');
  button.disabled = true;
  $('#promptStyleStatus').textContent = tr('prompts.style.analyzing');
  try {
    const result = await api('/api/prompts/analyze-style', { method: 'POST', body: { imageKey: key } });
    $('#promptEditorText').value = result.text || '';
    $('#promptStyleStatus').textContent = tr('prompts.style.written', { model: result.model || tr('prompts.aiFallback') });
    if (!$('#promptEditorName').value.trim()) $('#promptEditorName').value = tr('prompts.style.defaultName');
  } catch (err) {
    $('#promptStyleStatus').textContent = err.message;
    toast(err.message, 'err');
  } finally {
    button.disabled = false;
  }
});

function closePromptEditor() {
  $('#promptEditorModal').hidden = true;
  state.promptEditor = null;
  state.promptStyleImagePick = false;
  state.promptLoraMediaTarget = null;
}

$('#promptEditorClose').addEventListener('click', closePromptEditor);
$('#promptEditorCancel').addEventListener('click', closePromptEditor);
$('#promptEditorModal').addEventListener('click', (e) => { if (e.target.id === 'promptEditorModal') closePromptEditor(); });
$('#promptEditorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const editor = state.promptEditor || {};
  const isLora = promptEditorIsLora();
  const rawLoraUseCases = (editor.loraUseCases || []).map((item) => ({
    name: String(item.name || '').trim(), prompt: String(item.prompt || '').trim(), mediaKey: item.mediaKey || ''
  }));
  if (isLora && rawLoraUseCases.some((item) => (item.name || item.prompt) && !(item.name && item.prompt))) {
    return toast(tr('prompts.lora.incompleteCase'), 'err');
  }
  const loraUseCases = rawLoraUseCases.filter((item) => item.name && item.prompt);
  const body = {
    title: $('#promptEditorName').value.trim(),
    category: $('#promptEditorCategory').value.trim() || 'General',
    mode: ['audio', 'video'].includes($('#promptEditorMode').value) ? $('#promptEditorMode').value : 'image',
    text: isLora ? '' : $('#promptEditorText').value.trim(),
    kind: isLora ? 'lora' : promptEditorIsStyle() ? 'style' : 'prompt',
    nsfw: $('#promptEditorNsfw').checked,
    styleImageKey: (promptEditorIsStyle() || isLora) ? (editor.styleImageKey || '') : '',
    lora: isLora ? {
      description: $('#promptLoraDescription').value.trim(),
      mediaKey: editor.styleImageKey || '',
      fileName: $('#promptLoraFileName').value.trim(),
      triggerWords: editor.loraTriggerWords || [],
      useCases: loraUseCases,
      usageInfo: $('#promptLoraUsageInfo').value.trim()
    } : null
  };
  if (!body.title || (!isLora && !body.text)) return;
  if (body.kind === 'style' && !body.styleImageKey) return toast(tr('prompts.style.imageRequired'), 'err');
  if (body.kind === 'lora' && !body.lora.fileName) return toast(tr('prompts.lora.fileNameRequired'), 'err');
  if (body.kind === 'lora' && !body.lora.triggerWords.length && !body.lora.useCases.length) {
    return toast(tr('prompts.lora.invocationRequired'), 'err');
  }
  try {
    let savedId = editor.id;
    if (editor.id) {
      const updated = await api(`/api/prompts/${editor.id}`, { method: 'PUT', body });
      if (!contentIsVisible(updated)) state.prompts = state.prompts.filter((p) => p.id !== editor.id);
      else state.prompts[state.prompts.findIndex((p) => p.id === editor.id)] = updated;
      toast(tr('prompts.updated'));
    } else {
      const item = await api('/api/prompts', { method: 'POST', body });
      savedId = item.id;
      if (!item.nsfw || state.config?.nsfwEnabled) state.prompts.unshift(item);
      if (editor.source === 'quick') $('#promptsPanel').hidden = false;
      toast(tr('prompts.archived'));
    }
    // The prompt is already saved: a failed assignment is reported without losing it.
    try { await savePromptPinMembership(savedId); } catch (err) { toast(err.message, 'err'); }
    closePromptEditor();
    renderPromptLibrary();
    renderPromptsPanel();
  } catch (err) {
    toast(err.message, 'err');
  }
});

function renderPromptLibrary() {
  const library = $('#promptLibrary');
  if (!library) return;
  const categories = promptCategories();
  const filter = $('#promptCategoryFilter');
  const selected = filter.value;
  filter.innerHTML = `<option value="">${esc(tr('categories.all'))}</option>` + categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  filter.value = selected;
  updatePromptCategoryActions();
  const query = $('#promptSearch').value.trim().toLowerCase();
  const items = state.prompts.filter((p) => contentIsVisible(p) && (!filter.value || (p.category || 'General') === filter.value)
    && (!query || (isLoraPrompt(p) ? loraSearchText(p) : `${p.title} ${p.text} ${p.category || ''}`).toLowerCase().includes(query)));
  library.innerHTML = items.length ? items.map((pr) => `
    <article class="prompt-library-card" data-prompt="${pr.id}">
      <div class="prompt-library-head"><div><span class="prompt-category">${esc(pr.category || 'General')}</span>${nsfwBadgeHtml(pr)}<h3>${esc(pr.title)}</h3></div><span>${pr.mode === 'audio' ? IC('mic') : pr.mode === 'video' ? IC('film') : IC('image')}</span></div>
      ${isStylePrompt(pr) && pr.styleImageKey ? `<div class="prompt-style-image"><img src="${esc(fileUrl(pr.styleImageKey))}" alt="${esc(tr('prompts.style.referenceOf', { title: pr.title }))}"><span class="prompt-style-label">${ARTISTIC_STYLE_LABEL}</span></div>` : ''}
      ${isLoraPrompt(pr) && (pr.lora?.mediaKey || pr.styleImageKey) ? `<div class="prompt-lora-image">${promptMediaPreviewHtml(pr.lora?.mediaKey || pr.styleImageKey, tr('prompts.lora.illustrativeOf', { title: pr.title }))}</div>` : ''}
      ${isLoraPrompt(pr) ? `${pr.lora?.fileName ? `<div class="prompt-lora-file">${esc(pr.lora.fileName)}</div>` : ''}<div class="prompt-lora-description">${esc(pr.lora?.description || '')}</div>${loraInvocationHtml(pr)}${pr.lora?.usageInfo ? `<div class="prompt-lora-usage"><strong>${esc(tr('prompts.lora.correctUseShort'))}</strong> ${esc(pr.lora.usageInfo)}</div>` : ''}` : `<div class="prompt-library-text">${esc(pr.text)}</div>`}
      <div class="prompt-library-actions">${isLoraPrompt(pr) ? '' : `<button class="mini-btn" data-pact="use">${esc(tr('prompts.use'))}</button>`}<button class="mini-btn" data-pact="edit">${IC('edit')} ${esc(tr('common.edit'))}</button><button class="mini-btn danger" data-pact="delete" title="${esc(tr('common.delete'))}">${IC('trash')}</button></div>
    </article>`).join('') : `<div class="empty-note">${esc(tr('prompts.noMatch'))}</div>`;
  library.querySelectorAll('[data-prompt]').forEach((card) => {
    const pr = state.prompts.find((p) => p.id === card.dataset.prompt);
    card.querySelector('[data-pact="use"]')?.addEventListener('click', () => usePrompt(pr));
    if (isLoraPrompt(pr)) bindLoraInvocation(card, pr);
    card.querySelector('[data-pact="edit"]').addEventListener('click', () => openPromptEditor({ prompt: pr }));
    card.querySelector('[data-pact="delete"]').addEventListener('click', async () => {
      if (!confirm(tr('prompts.deleteConfirm', { title: pr.title }))) return;
      await api(`/api/prompts/${pr.id}`, { method: 'DELETE' });
      state.prompts = state.prompts.filter((p) => p.id !== pr.id);
      renderPromptLibrary(); renderPromptsPanel();
    });
  });
}

$('#promptSearch').addEventListener('input', renderPromptLibrary);
$('#promptCategoryFilter').addEventListener('change', renderPromptLibrary);

function updatePromptCategoryActions() {
  const editable = isManagedPromptCategory($('#promptCategoryFilter').value);
  $('#btnEditPromptCategory').hidden = !editable;
  $('#btnDeletePromptCategory').hidden = !editable;
}

function openPromptCategoryForm(category = '') {
  const row = $('#newCategoryRow');
  const editing = Boolean(category);
  row.dataset.action = editing ? 'edit' : 'create';
  row.dataset.originalName = category;
  row.hidden = false;
  $('#newCategoryMode').hidden = editing;
  $('#newCategoryName').value = category;
  $('#newCategorySave').textContent = editing ? tr('categories.saveChanges') : tr('categories.create');
  $('#newCategoryName').focus();
  $('#newCategoryName').select();
}

function closePromptCategoryForm() {
  const row = $('#newCategoryRow');
  row.hidden = true;
  row.dataset.action = '';
  row.dataset.originalName = '';
  $('#newCategoryMode').hidden = false;
  $('#newCategorySave').textContent = tr('categories.create');
}

function updateOpenPromptCategory(oldName, newName) {
  state.prompts = state.prompts.map((prompt) => (
    sameCategoryName(prompt.category || 'General', oldName) ? { ...prompt, category: newName } : prompt
  ));
  if (sameCategoryName(state.promptQuickCategory, oldName)) state.promptQuickCategory = newName === 'General' ? '' : newName;
  if (!$('#promptEditorModal').hidden && sameCategoryName($('#promptEditorCategory').value, oldName)) {
    $('#promptEditorCategory').value = newName;
    renderPromptEditorCategories();
  }
}

$('#btnNewPromptCategory').addEventListener('click', () => openPromptCategoryForm());
$('#btnEditPromptCategory').addEventListener('click', () => {
  const category = $('#promptCategoryFilter').value;
  if (isManagedPromptCategory(category)) openPromptCategoryForm(category);
});
$('#btnDeletePromptCategory').addEventListener('click', async () => {
  const name = $('#promptCategoryFilter').value;
  if (!isManagedPromptCategory(name)) return;
  if (!confirm(tr('prompts.categories.deleteConfirm', { name }))) return;
  try {
    const { promptCategories: updated, affected = 0 } = await api('/api/prompt-categories', { method: 'DELETE', body: { name } });
    state.promptCategoriesExtra = updated;
    updateOpenPromptCategory(name, 'General');
    $('#promptCategoryFilter').value = '';
    closePromptCategoryForm();
    renderPromptLibrary();
    renderPromptsPanel();
    toast(affected
      ? trn('prompts.categories.deletedMoved', affected, { name })
      : tr('prompts.categories.deleted', { name }));
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('#newCategoryCancel').addEventListener('click', closePromptCategoryForm);
$('#newCategoryName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#newCategorySave').click(); } });
$('#newCategorySave').addEventListener('click', async () => {
  const row = $('#newCategoryRow');
  const editing = row.dataset.action === 'edit';
  const originalName = row.dataset.originalName || '';
  const mode = $('#newCategoryMode').value;
  const name = $('#newCategoryName').value.trim();
  if (!name) return toast(tr('categories.nameRequired'), 'err');
  try {
    const { promptCategories: updated, affected = 0 } = editing
      ? await api('/api/prompt-categories', { method: 'PUT', body: { name: originalName, newName: name } })
      : await api('/api/prompt-categories', { method: 'POST', body: { mode, name } });
    state.promptCategoriesExtra = updated;
    if (editing) updateOpenPromptCategory(originalName, name);
    closePromptCategoryForm();
    renderPromptLibrary();
    $('#promptCategoryFilter').value = name;
    renderPromptLibrary();
    renderPromptsPanel();
    toast(editing
      ? (affected ? trn('prompts.categories.updatedCount', affected) : tr('categories.updated'))
      : tr('categories.created', { name }));
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('#btnNewPrompt').addEventListener('click', () => openPromptEditor({ initialMode: state.mode }));

// ---------------------------------------------------------------------------
// vocabulario visual — fichas ilustradas y consulta rápida desde Creación
// ---------------------------------------------------------------------------

function normalizeVocabularyWordsClient(value) {
  const source = Array.isArray(value) ? value : String(value || '').split(/[,;\n]/);
  const seen = new Set();
  return source.map((word) => String(word || '').trim().replace(/\s+/g, ' ').slice(0, 120)).filter((word) => {
    const key = word.toLocaleLowerCase(i18n.localeTag());
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 100);
}

function vocabularyCategories() {
  return [...new Set(['General', ...state.vocabularyCategoriesExtra, ...state.vocabulary.map((item) => item.category).filter(Boolean)])]
    .sort((a, b) => a.localeCompare(b, i18n.localeTag()));
}

function isManagedVocabularyCategory(name) {
  return Boolean(name) && !sameCategoryName(name, 'General');
}

function updateVocabularyCategoryActions() {
  const editable = isManagedVocabularyCategory($('#vocabularyCategoryFilter').value);
  $('#btnEditVocabularyCategory').hidden = !editable;
  $('#btnDeleteVocabularyCategory').hidden = !editable;
}

function vocabularySearchText(item) {
  return `${item.title || ''} ${item.category || ''} ${(item.words || []).join(' ')}`.toLocaleLowerCase(i18n.localeTag());
}

function filteredVocabulary(query = '', category = '') {
  const needle = String(query || '').trim().toLocaleLowerCase(i18n.localeTag());
  return state.vocabulary.filter((item) => contentIsVisible(item)
    && (!category || sameCategoryName(item.category, category))
    && (!needle || vocabularySearchText(item).includes(needle)));
}

async function copyVocabularyWord(word) {
  const text = String(word || '').trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  toast(tr('vocabulary.wordCopied', { word: text }));
}

// En el panel rápido (mientras se escribe) el click INSERTA en el cursor del
// prompt; en la biblioteca (sin prompt a la vista) copia al portapapeles.
function insertVocabularyWord(word) {
  const text = String(word || '').trim();
  if (!text) return;
  const caret = promptBox.selectionStart ?? promptBox.value.length;
  const before = promptBox.value.slice(0, caret);
  const lead = before.length && !/[\s,([{]$/.test(before) ? ' ' : '';
  insertAtCursor(`${lead}${text} `);
  toast(tr('vocabulary.wordInserted', { word: text }));
}

function vocabularyWordsMarkup(item, actionLabel = tr('assets.info.copy'), icon = 'copy') {
  return `<div class="vocabulary-words">${(item.words || []).map((word, index) => `
    <button type="button" class="vocabulary-word" data-vocabulary-word="${index}" title="${esc(actionLabel)} ${esc(word)}">
      <span>${esc(word)}</span>${IC(icon)}
    </button>`).join('')}</div>`;
}

function bindVocabularyWords(root, item, onWord = copyVocabularyWord) {
  root.querySelectorAll('[data-vocabulary-word]').forEach((button) => button.addEventListener('click', () => {
    onWord(item.words?.[Number(button.dataset.vocabularyWord)]);
  }));
}

function vocabularyImageKeys(items = state.vocabulary) {
  return [...new Set(items.map((item) => item.imageKey).filter(Boolean))];
}

function renderVocabularyLibrary() {
  const library = $('#vocabularyLibrary');
  if (!library) return;
  const categories = vocabularyCategories();
  if (state.vocabularyCategoryFilter && !categories.some((category) => sameCategoryName(category, state.vocabularyCategoryFilter))) {
    state.vocabularyCategoryFilter = '';
  }
  $('#vocabularySearch').value = state.vocabularySearch;
  const filter = $('#vocabularyCategoryFilter');
  filter.innerHTML = `<option value="">${esc(tr('categories.all'))}</option>`
    + categories.map((category) => `<option value="${esc(category)}">${esc(category)}</option>`).join('');
  filter.value = state.vocabularyCategoryFilter;
  updateVocabularyCategoryActions();
  const items = filteredVocabulary(state.vocabularySearch, state.vocabularyCategoryFilter);
  $('#vocabularyCount').textContent = trn('vocabulary.count', state.vocabulary.length, { visible: items.length, total: state.vocabulary.length });
  library.innerHTML = items.length ? items.map((item) => `
    <article class="vocabulary-card" data-vocabulary-id="${esc(item.id)}">
      <button type="button" class="vocabulary-card-image" data-vocabulary-image aria-label="${esc(tr('vocabulary.enlarge', { title: item.title }))}"><img src="${esc(fileUrl(item.imageKey))}" alt="${esc(tr('vocabulary.visualReference', { title: item.title }))}" loading="lazy"></button>
      <div class="vocabulary-card-head">
        <div><span class="prompt-category">${esc(item.category)}</span><h3>${esc(item.title)}</h3></div>
        ${nsfwBadgeHtml(item)}
      </div>
      ${vocabularyWordsMarkup(item)}
      <div class="vocabulary-card-actions">
        <button type="button" class="mini-btn" data-vocabulary-action="edit">${IC('edit')} ${esc(tr('common.edit'))}</button>
        <button type="button" class="mini-btn danger" data-vocabulary-action="delete">${IC('trash')} ${esc(tr('common.delete'))}</button>
      </div>
    </article>`).join('') : `<div class="empty-note">${esc(tr('vocabulary.noMatch'))}</div>`;
  const visibleImageKeys = vocabularyImageKeys(items);
  library.querySelectorAll('[data-vocabulary-id]').forEach((card) => {
    const item = state.vocabulary.find((entry) => entry.id === card.dataset.vocabularyId);
    if (!item) return;
    bindVocabularyWords(card, item);
    card.querySelector('[data-vocabulary-image]').addEventListener('click', () => openLightbox(item.imageKey, visibleImageKeys));
    card.querySelector('[data-vocabulary-action="edit"]').addEventListener('click', () => openVocabularyEditor(item));
    card.querySelector('[data-vocabulary-action="delete"]').addEventListener('click', () => deleteVocabularyEntry(item));
  });
}

function openVocabularyCategoryForm(category = '') {
  const row = $('#newVocabularyCategoryRow');
  const editing = Boolean(category);
  row.dataset.action = editing ? 'edit' : 'create';
  row.dataset.originalName = category;
  row.hidden = false;
  $('#newVocabularyCategoryName').value = category;
  $('#newVocabularyCategorySave').textContent = editing ? tr('categories.saveChanges') : tr('categories.create');
  $('#newVocabularyCategoryName').focus();
  $('#newVocabularyCategoryName').select();
}

function closeVocabularyCategoryForm() {
  const row = $('#newVocabularyCategoryRow');
  row.hidden = true;
  row.dataset.action = '';
  row.dataset.originalName = '';
  $('#newVocabularyCategorySave').textContent = tr('categories.create');
}

function updateOpenVocabularyCategory(oldName, newName) {
  state.vocabulary = state.vocabulary.map((item) => (
    sameCategoryName(item.category, oldName) ? { ...item, category: newName } : item
  ));
  if (sameCategoryName(state.vocabularyCategoryFilter, oldName)) state.vocabularyCategoryFilter = newName === 'General' ? '' : newName;
  if (sameCategoryName(state.vocabularyQuickCategory, oldName)) state.vocabularyQuickCategory = newName === 'General' ? '' : newName;
  if (!$('#vocabularyEditorModal').hidden && sameCategoryName($('#vocabularyEditorCategory').value, oldName)) {
    $('#vocabularyEditorCategory').value = newName;
  }
}

function renderVocabularyQuickPanel() {
  const panel = $('#vocabularyQuickPanel');
  if (!panel || panel.hidden) return;
  const categories = vocabularyCategories();
  if (state.vocabularyQuickCategory && !categories.some((category) => sameCategoryName(category, state.vocabularyQuickCategory))) {
    state.vocabularyQuickCategory = '';
  }
  const items = filteredVocabulary(state.vocabularyQuickSearch, state.vocabularyQuickCategory);
  panel.innerHTML = `
    <div class="vocabulary-quick-head">
      <div><strong>${esc(tr('vocabulary.quick.title'))}</strong><span class="hint">${esc(tr('vocabulary.quick.lead'))}</span></div>
      <button type="button" class="icon-btn" data-vocabulary-quick-close title="${esc(tr('common.close'))}"><svg class="ic"><use href="#i-x"/></svg></button>
    </div>
    <div class="vocabulary-quick-tools">
      <input type="search" data-vocabulary-quick-search placeholder="${esc(tr('vocabulary.quick.search'))}" value="${esc(state.vocabularyQuickSearch)}">
      <select class="select" data-vocabulary-quick-category><option value="">${esc(tr('categories.all'))}</option>${categories.map((category) => `<option value="${esc(category)}">${esc(category)}</option>`).join('')}</select>
      <span class="hint">${esc(trn('vocabulary.results', items.length))}</span>
    </div>
    <div class="vocabulary-quick-grid">${items.length ? items.map((item) => `
      <article class="vocabulary-quick-card" data-vocabulary-quick-id="${esc(item.id)}">
        <button type="button" class="vocabulary-quick-image" data-vocabulary-quick-image aria-label="${esc(tr('vocabulary.enlarge', { title: item.title }))}"><img src="${esc(fileUrl(item.imageKey))}" alt="${esc(tr('vocabulary.visualReference', { title: item.title }))}" loading="lazy"></button>
        <div class="vocabulary-quick-copy">
          <span class="prompt-category">${esc(item.category)}</span>
          <h4>${esc(item.title)}${nsfwBadgeHtml(item, 'compact')}</h4>
          ${vocabularyWordsMarkup(item, tr('vocabulary.insert'), 'plus')}
        </div>
      </article>`).join('') : `<div class="empty-note">${esc(tr('vocabulary.quick.noMatch'))} <button type="button" class="mini-btn" data-open-vocabulary-section>${IC('plus')} ${esc(tr('vocabulary.quick.manage'))}</button></div>`}</div>`;
  const category = panel.querySelector('[data-vocabulary-quick-category]');
  category.value = state.vocabularyQuickCategory;
  category.addEventListener('change', () => {
    state.vocabularyQuickCategory = category.value;
    renderVocabularyQuickPanel();
  });
  panel.querySelector('[data-vocabulary-quick-search]').addEventListener('input', (event) => {
    const caret = event.target.selectionStart;
    state.vocabularyQuickSearch = event.target.value;
    renderVocabularyQuickPanel();
    const input = panel.querySelector('[data-vocabulary-quick-search]');
    input.focus();
    input.setSelectionRange(caret, caret);
  });
  panel.querySelector('[data-vocabulary-quick-close]').addEventListener('click', () => { panel.hidden = true; });
  panel.querySelector('[data-open-vocabulary-section]')?.addEventListener('click', () => $('.nav-btn[data-view="vocabulary"]')?.click());
  const visibleImageKeys = vocabularyImageKeys(items);
  panel.querySelectorAll('[data-vocabulary-quick-id]').forEach((card) => {
    const item = state.vocabulary.find((entry) => entry.id === card.dataset.vocabularyQuickId);
    if (!item) return;
    bindVocabularyWords(card, item, insertVocabularyWord);
    card.querySelector('[data-vocabulary-quick-image]').addEventListener('click', () => openLightbox(item.imageKey, visibleImageKeys));
  });
}

$('#btnVocabulary').addEventListener('click', () => {
  const panel = $('#vocabularyQuickPanel');
  $('#promptsPanel').hidden = true;
  panel.hidden = !panel.hidden;
  if (!panel.hidden) renderVocabularyQuickPanel();
});

function renderVocabularyEditorWords() {
  const words = state.vocabularyEditor?.words || [];
  $('#vocabularyEditorWordChips').innerHTML = words.length ? words.map((word, index) => `
    <span class="vocabulary-editor-chip">${esc(word)}<button type="button" data-vocabulary-remove-word="${index}" title="${esc(tr('common.remove'))}">×</button></span>`).join('') : `<span class="hint">${esc(tr('vocabulary.editor.noWords'))}</span>`;
  $('#vocabularyEditorWordChips').querySelectorAll('[data-vocabulary-remove-word]').forEach((button) => button.addEventListener('click', () => {
    state.vocabularyEditor.words.splice(Number(button.dataset.vocabularyRemoveWord), 1);
    renderVocabularyEditorWords();
  }));
}

function addVocabularyEditorWords() {
  if (!state.vocabularyEditor) return;
  const input = $('#vocabularyEditorWordInput');
  state.vocabularyEditor.words = normalizeVocabularyWordsClient([
    ...state.vocabularyEditor.words,
    ...String(input.value || '').split(/[,;\n]/)
  ]);
  input.value = '';
  renderVocabularyEditorWords();
}

function renderVocabularyEditorImage() {
  const editor = state.vocabularyEditor;
  const preview = $('#vocabularyEditorPreview');
  preview.innerHTML = '';
  const source = editor?.pendingDataUrl || (editor?.imageKey ? fileUrl(editor.imageKey) : '');
  if (!source) {
    preview.innerHTML = `<span>${esc(tr('vocabulary.editor.chooseImage'))}</span>`;
    $('#vocabularyEditorImageStatus').textContent = tr('vocabulary.editor.imageRequired');
    $('#vocabularyEditorAnalyze').disabled = true;
    return;
  }
  const image = document.createElement('img');
  image.src = source;
  image.alt = tr('vocabulary.editor.previewAlt');
  preview.appendChild(image);
  $('#vocabularyEditorAnalyze').disabled = false;
  $('#vocabularyEditorImageStatus').textContent = editor.pendingFileName || tr('vocabulary.editor.savedImage');
  if (!editor.pendingDataUrl && editor.imageKey) preview.onclick = () => openLightbox(editor.imageKey, [editor.imageKey]);
  else preview.onclick = null;
}

function openVocabularyEditor(item = null) {
  state.vocabularyEditor = {
    id: item?.id || null,
    imageKey: item?.imageKey || '',
    pendingDataUrl: '',
    pendingFileName: '',
    words: [...(item?.words || [])]
  };
  $('#vocabularyEditorTitle').textContent = item ? tr('vocabulary.editor.editTitle') : tr('vocabulary.editor.newTitle');
  $('#vocabularyEditorName').value = item?.title || '';
  $('#vocabularyEditorCategory').value = item?.category || '';
  $('#vocabularyEditorNsfw').checked = Boolean(item?.nsfw);
  $('#vocabularyCategoryList').innerHTML = vocabularyCategories().map((category) => `<option value="${esc(category)}"></option>`).join('');
  $('#vocabularyEditorWordInput').value = '';
  renderVocabularyEditorWords();
  renderVocabularyEditorImage();
  $('#vocabularyEditorModal').hidden = false;
  setTimeout(() => $('#vocabularyEditorName').focus(), 0);
}

function closeVocabularyEditor() {
  $('#vocabularyEditorModal').hidden = true;
  $('#vocabularyEditorFile').value = '';
  state.vocabularyEditor = null;
}

async function deleteVocabularyEntry(item) {
  if (!confirm(tr('vocabulary.deleteConfirm', { title: item.title }))) return;
  try {
    await api(`/api/vocabulary/${item.id}`, { method: 'DELETE' });
    state.vocabulary = state.vocabulary.filter((entry) => entry.id !== item.id);
    renderVocabularyLibrary();
    renderVocabularyQuickPanel();
    toast(tr('vocabulary.deleted'));
  } catch (error) {
    toast(error.message, 'err');
  }
}

$('#btnNewVocabulary').addEventListener('click', () => openVocabularyEditor());
$('#btnImportVocabulary').addEventListener('click', () => $('#vocabularyImportInput').click());
$('#vocabularyImportInput').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const { imported = 0, skipped = 0, hidden = 0, entries = [], vocabularyCategories = [] } = await api('/api/vocabulary/import', {
      method: 'POST', body: { zipBase64: dataUrl.split(',')[1] }
    });
    state.vocabularyCategoriesExtra = vocabularyCategories;
    const incoming = new Set(entries.map(item => item.id));
    state.vocabulary = [...entries.filter((item) => contentIsVisible(item)), ...state.vocabulary.filter(item => !incoming.has(item.id))];
    renderVocabularyLibrary();
    renderVocabularyQuickPanel();
    toast(tr('transfer.summary', { imported: i18n.formatNumber(imported), skipped: i18n.formatNumber(skipped), hidden: i18n.formatNumber(hidden) }));
  } catch (err) { toast(tr('vocabulary.importFailed', { error: err.message }), 'err'); }
});
$('#vocabularySearch').addEventListener('input', (event) => { state.vocabularySearch = event.target.value; renderVocabularyLibrary(); });
$('#vocabularyCategoryFilter').addEventListener('change', (event) => { state.vocabularyCategoryFilter = event.target.value; renderVocabularyLibrary(); });
$('#btnNewVocabularyCategory').addEventListener('click', () => openVocabularyCategoryForm());
$('#btnEditVocabularyCategory').addEventListener('click', () => {
  const category = $('#vocabularyCategoryFilter').value;
  if (isManagedVocabularyCategory(category)) openVocabularyCategoryForm(category);
});
$('#btnDeleteVocabularyCategory').addEventListener('click', async () => {
  const name = $('#vocabularyCategoryFilter').value;
  if (!isManagedVocabularyCategory(name)) return;
  if (!confirm(tr('vocabulary.categories.deleteConfirm', { name }))) return;
  try {
    const { vocabularyCategories: updated, affected = 0 } = await api('/api/vocabulary-categories', { method: 'DELETE', body: { name } });
    state.vocabularyCategoriesExtra = updated;
    updateOpenVocabularyCategory(name, 'General');
    state.vocabularyCategoryFilter = '';
    closeVocabularyCategoryForm();
    renderVocabularyLibrary();
    renderVocabularyQuickPanel();
    toast(affected
      ? trn('vocabulary.categories.deletedMoved', affected, { name })
      : tr('prompts.categories.deleted', { name }));
  } catch (error) {
    toast(error.message, 'err');
  }
});
$('#newVocabularyCategoryCancel').addEventListener('click', closeVocabularyCategoryForm);
$('#newVocabularyCategoryName').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    $('#newVocabularyCategorySave').click();
  }
});
$('#newVocabularyCategorySave').addEventListener('click', async () => {
  const row = $('#newVocabularyCategoryRow');
  const editing = row.dataset.action === 'edit';
  const originalName = row.dataset.originalName || '';
  const name = $('#newVocabularyCategoryName').value.trim();
  if (!name) return toast(tr('categories.nameRequired'), 'err');
  try {
    const { vocabularyCategories: updated, affected = 0 } = editing
      ? await api('/api/vocabulary-categories', { method: 'PUT', body: { name: originalName, newName: name } })
      : await api('/api/vocabulary-categories', { method: 'POST', body: { name } });
    state.vocabularyCategoriesExtra = updated;
    if (editing) updateOpenVocabularyCategory(originalName, name);
    closeVocabularyCategoryForm();
    state.vocabularyCategoryFilter = name;
    renderVocabularyLibrary();
    renderVocabularyQuickPanel();
    toast(editing
      ? (affected ? trn('vocabulary.categories.updatedCount', affected) : tr('categories.updated'))
      : tr('categories.created', { name }));
  } catch (error) {
    toast(error.message, 'err');
  }
});
$('#vocabularyEditorClose').addEventListener('click', closeVocabularyEditor);
$('#vocabularyEditorCancel').addEventListener('click', closeVocabularyEditor);
$('#vocabularyEditorModal').addEventListener('click', (event) => { if (event.target.id === 'vocabularyEditorModal') closeVocabularyEditor(); });
$('#vocabularyEditorUpload').addEventListener('click', () => $('#vocabularyEditorFile').click());
$('#vocabularyEditorAnalyze').addEventListener('click', async () => {
  const editor = state.vocabularyEditor;
  if (!editor?.pendingDataUrl && !editor?.imageKey) return toast(tr('vocabulary.editor.uploadBeforeAnalyze'), 'err');
  const button = $('#vocabularyEditorAnalyze');
  button.disabled = true;
  $('#vocabularyEditorImageStatus').textContent = tr('vocabulary.editor.analyzing');
  try {
    const result = await api('/api/vocabulary/analyze-image', {
      method: 'POST',
      body: editor.pendingDataUrl
        ? { dataUrl: editor.pendingDataUrl, name: editor.pendingFileName || 'vocabulario.png' }
        : { imageKey: editor.imageKey }
    });
    const before = editor.words.length;
    editor.words = normalizeVocabularyWordsClient([...editor.words, ...(result.words || [])]);
    renderVocabularyEditorWords();
    const added = editor.words.length - before;
    const detected = result.words?.length || 0;
    const addedNote = added !== detected ? trn('vocabulary.editor.newTerms', added) : '';
    const titleNote = result.ignoredTitle ? tr('vocabulary.editor.ignoredTitle', { title: result.ignoredTitle }) : '';
    $('#vocabularyEditorImageStatus').textContent = trn('vocabulary.editor.detected', detected, { addedNote, titleNote });
    toast(trn('vocabulary.editor.addedByAi', added));
  } catch (error) {
    $('#vocabularyEditorImageStatus').textContent = error.message;
    toast(error.message, 'err');
  } finally {
    button.disabled = !state.vocabularyEditor || (!state.vocabularyEditor.pendingDataUrl && !state.vocabularyEditor.imageKey);
  }
});
$('#vocabularyEditorAddWord').addEventListener('click', () => { addVocabularyEditorWords(); $('#vocabularyEditorWordInput').focus(); });
$('#vocabularyEditorWordInput').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    addVocabularyEditorWords();
  }
});
$('#vocabularyEditorFile').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file || !state.vocabularyEditor) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return toast(tr('vocabulary.editor.invalidImage'), 'err');
  if (file.size > 100 * 1024 * 1024) return toast(tr('vocabulary.editor.imageTooLarge'), 'err');
  try {
    state.vocabularyEditor.pendingDataUrl = await readFileAsDataUrl(file);
    state.vocabularyEditor.pendingFileName = file.name;
    renderVocabularyEditorImage();
  } catch (error) {
    toast(error.message, 'err');
  }
});

$('#vocabularyEditorForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const editor = state.vocabularyEditor;
  if (!editor) return;
  if ($('#vocabularyEditorWordInput').value.trim()) addVocabularyEditorWords();
  const title = $('#vocabularyEditorName').value.trim();
  const category = $('#vocabularyEditorCategory').value.trim();
  const words = normalizeVocabularyWordsClient(editor.words);
  const nsfw = $('#vocabularyEditorNsfw').checked;
  if (!title) return toast(tr('vocabulary.editor.titleRequired'), 'err');
  if (!category) return toast(tr('vocabulary.editor.categoryRequired'), 'err');
  if (!words.length) return toast(tr('vocabulary.editor.wordRequired'), 'err');
  if (!editor.imageKey && !editor.pendingDataUrl) return toast(tr('vocabulary.editor.entryImageRequired'), 'err');
  const submit = event.submitter;
  if (submit) submit.disabled = true;
  try {
    let imageKey = editor.imageKey;
    if (editor.pendingDataUrl) {
      const uploaded = await api('/api/assets/visual', {
        method: 'POST',
        body: {
          name: editor.pendingFileName || `${title}.png`,
          dataUrl: editor.pendingDataUrl,
          category: 'Vocabulario',
          tags: [category, ...words],
          nsfw
        }
      });
      imageKey = uploaded.key;
    } else {
      await api('/api/assets/visual-metadata', {
        method: 'POST',
        body: { keys: [imageKey], category: 'Vocabulario', tags: [category, ...words], nsfw }
      });
    }
    const body = { title, category, imageKey, words, nsfw };
    const saved = editor.id
      ? await api(`/api/vocabulary/${editor.id}`, { method: 'PUT', body })
      : await api('/api/vocabulary', { method: 'POST', body });
    state.vocabulary = state.vocabulary.filter((item) => item.id !== saved.id);
    if (contentIsVisible(saved)) state.vocabulary.unshift(saved);
    closeVocabularyEditor();
    renderVocabularyLibrary();
    renderVocabularyQuickPanel();
    toast(editor.id ? tr('vocabulary.updated') : tr('vocabulary.saved'));
  } catch (error) {
    toast(error.message, 'err');
  } finally {
    if (submit?.isConnected) submit.disabled = false;
  }
});

// ---------------------------------------------------------------------------
// snippets de código (JS/ExtendScript, Python, Bash) — biblioteca separada de
// Prompts a propósito: sin botón "Usar" hacia la caja de generación, sin
// mezclarse en ninguna lista/búsqueda de prompts.
// ---------------------------------------------------------------------------

const SNIPPET_LANGUAGE_LABELS = { javascript: 'JavaScript / ExtendScript', python: 'Python', bash: 'Bash' };

function snippetCategories() {
  const fromSnippets = state.snippets.map((s) => s.category).filter(Boolean);
  return [...new Set([...fromSnippets, ...state.snippetCategoriesExtra])].sort((a, b) => a.localeCompare(b, i18n.localeTag()));
}

function renderSnippetEditorCategories() {
  chipRow($('#snippetEditorCategoryChips'), snippetCategories(), $('#snippetEditorCategory').value.trim(), (c) => {
    $('#snippetEditorCategory').value = c;
    renderSnippetEditorCategories();
  });
}

function openSnippetEditor(snippet = null) {
  state.snippetEditor = { id: snippet?.id || null };
  $('#snippetEditorTitle').textContent = snippet ? tr('snippets.editor.editTitle') : tr('snippets.editor.saveTitle');
  $('#snippetEditorName').value = snippet?.title || '';
  $('#snippetEditorLanguage').value = snippet?.language || 'javascript';
  $('#snippetEditorCategory').value = snippet?.category || '';
  $('#snippetEditorCode').value = snippet?.code || '';
  $('#snippetEditorNotes').value = snippet?.notes || '';
  renderSnippetEditorCategories();
  $('#snippetEditorModal').hidden = false;
  setTimeout(() => $('#snippetEditorName').focus(), 0);
}

function closeSnippetEditor() {
  $('#snippetEditorModal').hidden = true;
  state.snippetEditor = null;
}

$('#btnNewSnippet').addEventListener('click', () => openSnippetEditor());
$('#snippetEditorClose').addEventListener('click', closeSnippetEditor);
$('#snippetEditorCancel').addEventListener('click', closeSnippetEditor);
$('#snippetEditorModal').addEventListener('click', (e) => { if (e.target.id === 'snippetEditorModal') closeSnippetEditor(); });
$('#snippetEditorCategory').addEventListener('input', renderSnippetEditorCategories);

function openSnippetView(sn) {
  $('#snippetViewTitle').textContent = sn.title;
  $('#snippetViewMeta').textContent = `${SNIPPET_LANGUAGE_LABELS[sn.language] || sn.language}${sn.category ? ` · ${sn.category}` : ''}`;
  const codeEl = $('#snippetViewCode');
  codeEl.className = `language-${sn.language}`;
  codeEl.textContent = sn.code;
  window.Prism?.highlightElement(codeEl);
  $('#snippetViewNotes').hidden = !sn.notes;
  $('#snippetViewNotes').textContent = sn.notes || '';
  $('#snippetViewCopy').onclick = () => copyPrompt(sn.code);
  $('#snippetViewEdit').onclick = () => { closeSnippetView(); openSnippetEditor(sn); };
  $('#snippetViewModal').hidden = false;
}

function closeSnippetView() {
  $('#snippetViewModal').hidden = true;
}

$('#snippetViewClose').addEventListener('click', closeSnippetView);
$('#snippetViewModal').addEventListener('click', (e) => { if (e.target.id === 'snippetViewModal') closeSnippetView(); });

$('#snippetEditorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const editor = state.snippetEditor || {};
  const body = {
    title: $('#snippetEditorName').value.trim(),
    language: $('#snippetEditorLanguage').value,
    category: $('#snippetEditorCategory').value.trim(),
    code: $('#snippetEditorCode').value,
    notes: $('#snippetEditorNotes').value.trim()
  };
  if (!body.title || !body.code.trim()) return toast(tr('snippets.editor.required'), 'err');
  try {
    if (editor.id) {
      const updated = await api(`/api/snippets/${editor.id}`, { method: 'PUT', body });
      state.snippets[state.snippets.findIndex((s) => s.id === editor.id)] = updated;
      toast(tr('snippets.updated'));
    } else {
      const item = await api('/api/snippets', { method: 'POST', body });
      state.snippets.unshift(item);
      toast(tr('snippets.saved'));
    }
    closeSnippetEditor();
    renderSnippetLibrary();
  } catch (err) {
    toast(err.message, 'err');
  }
});

function renderSnippetLibrary() {
  const library = $('#snippetLibrary');
  if (!library) return;
  const categories = snippetCategories();
  const filter = $('#snippetCategoryFilter');
  const selectedCategory = filter.value;
  filter.innerHTML = `<option value="">${esc(tr('categories.all'))}</option>` + categories.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  filter.value = selectedCategory;
  updateSnippetCategoryActions();
  const language = $('#snippetLanguageFilter').value;
  const query = $('#snippetSearch').value.trim().toLowerCase();
  const items = state.snippets.filter((s) => (!language || s.language === language)
    && (!selectedCategory || s.category === selectedCategory)
    && (!query || `${s.title} ${s.code} ${s.notes} ${s.category || ''}`.toLowerCase().includes(query)));
  library.innerHTML = items.length ? items.map((sn) => `
    <article class="prompt-library-card" data-snippet="${sn.id}">
      <div class="prompt-library-head"><div>${sn.category ? `<span class="prompt-category">${esc(sn.category)}</span>` : ''}<h3>${esc(sn.title)}</h3></div><span class="snippet-lang-badge">${esc(SNIPPET_LANGUAGE_LABELS[sn.language] || sn.language)}</span></div>
      <pre class="snippet-code-block"><code class="language-${esc(sn.language)}">${esc(sn.code)}</code></pre>
      ${sn.notes ? `<div class="prompt-library-text">${esc(sn.notes)}</div>` : ''}
      <div class="prompt-library-actions"><button class="mini-btn" data-sact="view">${IC('eye')} ${esc(tr('common.view'))}</button><button class="mini-btn" data-sact="copy">${IC('copy')} ${esc(tr('assets.info.copy'))}</button><button class="mini-btn" data-sact="edit">${IC('edit')} ${esc(tr('common.edit'))}</button><button class="mini-btn danger" data-sact="delete" title="${esc(tr('common.delete'))}">${IC('trash')}</button></div>
    </article>`).join('') : `<div class="empty-note">${esc(tr('snippets.noMatch'))}</div>`;
  library.querySelectorAll('[data-snippet]').forEach((card) => {
    const sn = state.snippets.find((s) => s.id === card.dataset.snippet);
    card.querySelector('[data-sact="view"]').addEventListener('click', () => openSnippetView(sn));
    card.querySelector('[data-sact="copy"]').addEventListener('click', () => copyPrompt(sn.code));
    card.querySelector('[data-sact="edit"]').addEventListener('click', () => openSnippetEditor(sn));
    card.querySelector('[data-sact="delete"]').addEventListener('click', async () => {
      if (!confirm(tr('snippets.deleteConfirm', { title: sn.title }))) return;
      await api(`/api/snippets/${sn.id}`, { method: 'DELETE' });
      state.snippets = state.snippets.filter((s) => s.id !== sn.id);
      renderSnippetLibrary();
    });
  });
  window.Prism?.highlightAllUnder(library);
}

$('#snippetSearch').addEventListener('input', renderSnippetLibrary);
$('#snippetLanguageFilter').addEventListener('change', renderSnippetLibrary);
$('#snippetCategoryFilter').addEventListener('change', renderSnippetLibrary);

function updateSnippetCategoryActions() {
  const selected = Boolean($('#snippetCategoryFilter').value);
  $('#btnEditSnippetCategory').hidden = !selected;
  $('#btnDeleteSnippetCategory').hidden = !selected;
}

function openSnippetCategoryForm(category = '') {
  const row = $('#newSnippetCategoryRow');
  const editing = Boolean(category);
  row.dataset.action = editing ? 'edit' : 'create';
  row.dataset.originalName = category;
  row.hidden = false;
  $('#newSnippetCategoryName').value = category;
  $('#newSnippetCategorySave').textContent = editing ? tr('categories.saveChanges') : tr('categories.create');
  $('#newSnippetCategoryName').focus();
  $('#newSnippetCategoryName').select();
}

function closeSnippetCategoryForm() {
  const row = $('#newSnippetCategoryRow');
  row.hidden = true;
  row.dataset.action = '';
  row.dataset.originalName = '';
  $('#newSnippetCategorySave').textContent = tr('categories.create');
}

function updateOpenSnippetCategory(oldName, newName) {
  state.snippets = state.snippets.map((snippet) => (
    sameCategoryName(snippet.category, oldName) ? { ...snippet, category: newName } : snippet
  ));
  if (!$('#snippetEditorModal').hidden && sameCategoryName($('#snippetEditorCategory').value, oldName)) {
    $('#snippetEditorCategory').value = newName;
    renderSnippetEditorCategories();
  }
}

$('#btnNewSnippetCategory').addEventListener('click', () => openSnippetCategoryForm());
$('#btnEditSnippetCategory').addEventListener('click', () => {
  const category = $('#snippetCategoryFilter').value;
  if (category) openSnippetCategoryForm(category);
});
$('#btnDeleteSnippetCategory').addEventListener('click', async () => {
  const name = $('#snippetCategoryFilter').value;
  if (!name) return;
  if (!confirm(tr('snippets.categories.deleteConfirm', { name }))) return;
  try {
    const { snippetCategories: updated, affected = 0 } = await api('/api/snippet-categories', { method: 'DELETE', body: { name } });
    state.snippetCategoriesExtra = updated;
    updateOpenSnippetCategory(name, '');
    $('#snippetCategoryFilter').value = '';
    closeSnippetCategoryForm();
    renderSnippetLibrary();
    toast(affected
      ? trn('snippets.categories.deletedKept', affected, { name })
      : tr('prompts.categories.deleted', { name }));
  } catch (err) {
    toast(err.message, 'err');
  }
});
$('#newSnippetCategoryCancel').addEventListener('click', closeSnippetCategoryForm);
$('#newSnippetCategoryName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#newSnippetCategorySave').click(); } });
$('#newSnippetCategorySave').addEventListener('click', async () => {
  const row = $('#newSnippetCategoryRow');
  const editing = row.dataset.action === 'edit';
  const originalName = row.dataset.originalName || '';
  const name = $('#newSnippetCategoryName').value.trim();
  if (!name) return toast(tr('categories.nameRequired'), 'err');
  try {
    const { snippetCategories: updated, affected = 0 } = editing
      ? await api('/api/snippet-categories', { method: 'PUT', body: { name: originalName, newName: name } })
      : await api('/api/snippet-categories', { method: 'POST', body: { name } });
    state.snippetCategoriesExtra = updated;
    if (editing) updateOpenSnippetCategory(originalName, name);
    closeSnippetCategoryForm();
    renderSnippetLibrary();
    $('#snippetCategoryFilter').value = name;
    renderSnippetLibrary();
    toast(editing
      ? (affected ? trn('snippets.categories.updatedCount', affected) : tr('categories.updated'))
      : tr('categories.created', { name }));
  } catch (err) {
    toast(err.message, 'err');
  }
});

function groupAssetSessions(items) {
  const groups = [];
  for (const item of items) {
    const lastGroup = groups[groups.length - 1];
    const previous = lastGroup?.[lastGroup.length - 1];
    if (!previous || previous.mtime - item.mtime > 60 * 60 * 1000) groups.push([item]);
    else lastGroup.push(item);
  }
  return groups;
}

function assetMatchesCharacter(a, characterId) {
  if (!characterId) return true;
  if (a.characterId === characterId) return true;
  return state.assetLinks.some((link) => link.key === a.key && link.characterId === characterId);
}

function assetMatchesSeries(a, seriesId) {
  if (!seriesId) return true;
  const s = state.series.find((x) => x.id === seriesId);
  return Boolean(s && (s.assetKeys || []).includes(a.key));
}

function assetMatchesProject(a, projectId) {
  if (!projectId) return true;
  const project = state.workspaceProjects.find((item) => item.id === projectId);
  return Boolean(project && (project.assetKeys || []).includes(a.key));
}

function normalizedAssetFilterText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase(i18n.localeTag()).trim();
}

function visibleAssets() {
  const hiddenByFinished = new Set([...state.series, ...state.workspaceProjects].filter(item => item.archived).flatMap(item => item.assetKeys || []));
  const selectedFinished = new Set([
    ...state.series.filter(item => item.archived && item.id === state.assetFilterSeriesId),
    ...state.workspaceProjects.filter(item => item.archived && item.id === state.assetFilterProjectId)
  ].flatMap(item => item.assetKeys || []));
  const search = normalizedAssetFilterText(state.assetFilterSearch);
  const category = normalizedAssetFilterText(state.assetFilterCategory);
  const requiredTags = splitVisualTags(state.assetFilterTags).map(normalizedAssetFilterText);
  return (state.assets[state.assetsZone] || []).filter((a) =>
    (!hiddenByFinished.has(a.key) || selectedFinished.has(a.key)) &&
    (!state.assetRange.from || a.mtime >= state.assetRange.from)
    && (!state.assetRange.to || a.mtime <= state.assetRange.to)
    && (state.assetsZone !== 'audio' || state.assetAudioKind === 'all' || (a.audioKind || 'voice') === state.assetAudioKind)
    && (!search || normalizedAssetFilterText([a.name, a.prompt, a.category, ...(a.tags || [])].join(' ')).includes(search))
    && (state.assetsZone === 'audio' || !category || normalizedAssetFilterText(a.category) === category)
    && (state.assetsZone === 'audio' || !requiredTags.length || requiredTags.every((wanted) =>
      (a.tags || []).some((tag) => normalizedAssetFilterText(tag).includes(wanted))))
    && assetMatchesCharacter(a, state.assetFilterCharacterId)
    && assetMatchesSeries(a, state.assetFilterSeriesId)
    && assetMatchesProject(a, state.assetFilterProjectId));
}

function toggleAssetSelection(key) {
  state.selectedAssets.has(key) ? state.selectedAssets.delete(key) : state.selectedAssets.add(key);
  syncAssetSelectionUi();
}

// Seleccionar no cambia el contenido ni los filtros de la biblioteca. Actualizar
// sólo clases y contadores conserva los nodos <video> existentes y evita que el
// navegador vuelva a descargar/decodear todas sus miniaturas en cada clic.
// With a pinned series or project the two association buttons become one that assigns to it.
function assetAssociationButtonsHtml(key) {
  const pinned = pinnedWorkspace();
  if (!pinned) return `<button class="asset-series" title="${esc(tr('common.associateSeries'))}">${IC('layers')}</button><button class="asset-workspace-project" title="${esc(tr('common.associateProject'))}">${IC('folder')}</button>`;
  if (!pinnedAcceptsAsset(key, pinned)) return '';
  const done = pinnedHasAsset(key, pinned);
  return `<button class="asset-pinned${done ? ' in' : ''}" title="${esc(pinnedAssignTitle(done, pinned))}" aria-label="${esc(pinnedAssignTitle(done, pinned))}"${done ? ' disabled' : ''}>${IC(done ? 'check' : pinned.kind === 'series' ? 'layers' : 'folder')}</button>`;
}

function syncAssetSelectionUi() {
  $('#assetsGrid').querySelectorAll('.asset-card[data-asset-key]').forEach((card) => {
    const selected = state.selectedAssets.has(card.dataset.assetKey);
    card.classList.toggle('selected', selected);
    const checkbox = card.querySelector('.asset-check');
    if (checkbox) {
      checkbox.textContent = selected ? '✓' : '';
      checkbox.setAttribute('aria-pressed', String(selected));
    }
  });
  updateAssetSelection();
}

function updateAssetSelection() {
  const n = state.selectedAssets.size;
  $('#selectedCount').textContent = n;
  $('#btnDeleteSelected').disabled = !n;
  $('#seriesSelectedCount').textContent = n;
  $('#btnSeriesSelected').disabled = !n;
  $('#projectsSelectedCount').textContent = n;
  $('#btnProjectsSelected').disabled = !n;
  const pinned = pinnedWorkspace();
  $('#btnSeriesSelected').hidden = Boolean(pinned);
  $('#btnProjectsSelected').hidden = Boolean(pinned);
  $('#btnPinnedSelected').hidden = !pinned;
  $('#btnPinnedSelected').disabled = !n;
  $('#pinnedSelectedLabel').textContent = pinned ? pinnedAssignLabel(pinned) : '';
  $('#btnPinnedSelected').title = pinned ? pinnedAssignTitle(false, pinned) : '';
  $('#pinnedSelectedCount').textContent = n;
  $('#downloadSelectedCount').textContent = n;
  $('#btnDownloadSelected').disabled = !n;
  $('#classifySelectedCount').textContent = n;
  $('#btnClassifySelected').disabled = !n || state.assetsZone === 'audio';
  $('#duplicateSelectedCount').textContent = n;
  $('#btnDuplicateSelected').disabled = !n;
}

// descarga en lote: pide el ZIP y lo baja vía blob (el POST no puede ser un link)
async function downloadAssets(keys) {
  if (!keys.length) return;
  const btn = $('#btnDownloadSelected');
  btn.disabled = true;
  try {
    const res = await fetch('/api/assets/zip', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys })
    });
    if (!res.ok) throw new Error(i18n.errorMessage(await res.json().catch(() => ({})), `HTTP ${res.status}`));
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `manifestador-${keys.length}-assets.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    toast(trn('assets.downloadedZip', keys.length));
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    updateAssetSelection();
  }
}
$('#btnDownloadSelected').addEventListener('click', () => downloadAssets([...state.selectedAssets]));

function showAssetDeletionWarning(error) {
  let modal = $('#assetDeletionWarning');
  if (!modal) {
    modal = document.createElement('div'); modal.id = 'assetDeletionWarning'; modal.className = 'modal';
    modal.setAttribute('role', 'alertdialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'assetDeletionWarningTitle');
    document.body.appendChild(modal);
  }
  const previousFocus = document.activeElement;
  const assets = Array.isArray(error.details?.assets) ? error.details.assets : [];
  modal.innerHTML = `<div class="modal-box form-modal-box"><h3 id="assetDeletionWarningTitle">${esc(tr('assets.deletionBlockedTitle'))}</h3><p>${esc(error.message)}</p><div class="asset-deletion-conflicts">${assets.map(asset => `<section><h4>${esc(String(asset.key || '').split('/').pop())}</h4><ul>${(asset.associations || []).map(link => `<li>${esc(tr(link.kind === 'character' ? 'assets.blockedCharacter' : 'assets.blockedLocation', { name: link.hidden ? tr('assets.blockedHidden') : link.name || tr('assets.blockedUnknown') }))}${link.variantName ? ` — ${esc(tr('assets.blockedVariant'))}: ${esc(link.variantName)}` : ''}</li>`).join('')}</ul></section>`).join('')}</div><button type="button" class="tool-btn" data-close>${esc(tr('common.close'))}</button></div>`;
  modal.hidden = false;
  const button = modal.querySelector('[data-close]');
  const close = () => { modal.hidden = true; previousFocus?.focus(); };
  button.onclick = close;
  modal.onkeydown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === 'Tab') { event.preventDefault(); button.focus(); }
  };
  button.focus();
}

async function deleteAssets(keys) {
  if (!keys.length) return;
  if (!confirm(trn('assets.deleteConfirm', keys.length))) return;
  let result;
  try {
    result = await api('/api/assets/delete', { method: 'POST', body: { keys } });
  } catch (error) {
    if (error.code === 'assetAssociatedDeletion') showAssetDeletionWarning(error);
    else toast(error.message, 'err');
    return false;
  }
  keys.forEach((key) => state.selectedAssets.delete(key));
  state.series.forEach((s) => { s.assetKeys = (s.assetKeys || []).filter((key) => !keys.includes(key)); });
  state.workspaceProjects.forEach((project) => { project.assetKeys = (project.assetKeys || []).filter((key) => !keys.includes(key)); });
  state.history = result.history;
  renderHistory();
  await refreshAssets();
  toast(trn('assets.deleted', result.deleted));
  return true;
}

async function duplicateAssets(keys) {
  if (!keys.length) return;
  try {
    const result = await api('/api/assets/duplicate', { method: 'POST', body: { keys } });
    await refreshAssets();
    toast(trn('assets.duplicated', result.keys.length));
    return result.keys;
  } catch (e) {
    toast(e.message, 'err');
  }
}

$('#btnDeleteSelected').addEventListener('click', () => deleteAssets([...state.selectedAssets]));
$('#btnDuplicateSelected').addEventListener('click', () => duplicateAssets([...state.selectedAssets]));
$('#btnSeriesSelected').addEventListener('click', () => openSeriesAssign([...state.selectedAssets]));
$('#btnProjectsSelected').addEventListener('click', () => openProjectAssign([...state.selectedAssets]));
$('#btnPinnedSelected').addEventListener('click', () => assignAssetsToPinned([...state.selectedAssets]));
$('#btnClassifySelected').addEventListener('click', () => {
  const selected = [...state.selectedAssets];
  const first = [...state.assets.generated, ...state.assets.uploads, ...state.assets.video].find((item) => item.key === selected[0]);
  openVisualClassify(selected, selected.length === 1 ? first || {} : {});
});
$('#btnSelectVisible').addEventListener('click', () => {
  const visible = visibleAssets();
  const every = visible.length && visible.every((a) => state.selectedAssets.has(a.key));
  visible.forEach((a) => every ? state.selectedAssets.delete(a.key) : state.selectedAssets.add(a.key));
  syncAssetSelectionUi();
});

function localDateTimeValue(date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function setAssetRange(from, to) {
  state.assetRange = { from: from?.getTime() || null, to: to?.getTime() || null };
  $('#assetFrom').value = from ? localDateTimeValue(from) : '';
  $('#assetTo').value = to ? localDateTimeValue(to) : '';
  renderAssetsGrid();
}

$$('[data-range]').forEach((button) => button.addEventListener('click', () => {
  const now = new Date();
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  if (button.dataset.range === 'all') return setAssetRange(null, null);
  if (button.dataset.range === 'today') return setAssetRange(start, end);
  if (button.dataset.range === 'morning') { end.setHours(11, 59, 59, 999); return setAssetRange(start, end); }
  start.setHours(12, 0, 0, 0); return setAssetRange(start, end);
}));

$('#btnApplyAssetRange').addEventListener('click', () => {
  const from = $('#assetFrom').value ? new Date($('#assetFrom').value) : null;
  const to = $('#assetTo').value ? new Date($('#assetTo').value) : null;
  if (from && to && from > to) return toast('El inicio del rango es posterior al final', 'err');
  setAssetRange(from, to);
});

const assetAudioPlayer = $('#assetAudioPlayer');
const playingAudio = $('#assetPlayerAudio');
let assetAudioKey = '';
let referenceAudioKey = '';
let pickerAudioKey = '';

function togglePickerAudio(key) {
  referenceAudioKey = '';
  pickerAudioKey = key;
  toggleAudioPlay(null, key);
}

function stopPickerAudioPreview() {
  if (pickerAudioKey && pickerAudioKey === assetAudioKey) closeAssetAudioPlayer();
  pickerAudioKey = '';
}

function toggleReferenceAudio(key) {
  pickerAudioKey = '';
  referenceAudioKey = key;
  toggleAudioPlay(null, key);
}

function syncReferenceAudioButtons() {
  $$('.ref-audio-play').forEach((button) => {
    const active = button.dataset.refAudioKey === assetAudioKey && !playingAudio.paused && !playingAudio.ended;
    const label = tr(active ? 'create.refs.pauseAudio' : 'create.refs.playAudio');
    button.innerHTML = IC(active ? 'pause' : 'play', 'ic ic-lg');
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(active));
  });
}

function assetAudioItems() {
  const all = state.assets.audio || [];
  if (state.assetsZone !== 'audio') return all;
  const visible = visibleAssets();
  return visible.some((item) => item.key === assetAudioKey) ? visible : all;
}

function syncAssetAudioTiles() {
  syncReferenceAudioButtons();
  const isPlaying = assetAudioKey && !playingAudio.paused && !playingAudio.ended;
  $$('.audio-tile').forEach((tile) => {
    const active = tile.dataset.audiokey === assetAudioKey && isPlaying;
    tile.dataset.playing = active ? '1' : '';
    const icon = tile.querySelector('.audio-tile-icon');
    if (icon) icon.innerHTML = IC(active ? 'pause' : 'play', 'ic ic-lg');
  });
}

function updateAssetAudioPlayer() {
  if (!assetAudioKey) return;
  const item = (state.assets.audio || []).find((entry) => entry.key === assetAudioKey);
  const items = assetAudioItems();
  const index = items.findIndex((entry) => entry.key === assetAudioKey);
  const kind = item?.audioKind || 'voice';
  $('#assetPlayerKind').textContent = AUDIO_KIND_LABELS[kind] || 'Audio';
  $('#assetPlayerName').textContent = item?.name || sbAudioName(assetAudioKey);
  $('#assetPlayerPosition').textContent = index >= 0 ? `${index + 1} / ${items.length}` : '';
  $('#assetPlayerPrev').disabled = index <= 0;
  $('#assetPlayerNext').disabled = index < 0 || index >= items.length - 1;
}

function openAssetAudioPlayer(key, autoplay = true) {
  if (pickerAudioKey !== key) pickerAudioKey = '';
  if (referenceAudioKey !== key) referenceAudioKey = '';
  const changed = assetAudioKey !== key;
  assetAudioKey = key;
  assetAudioPlayer.hidden = false;
  document.body.classList.add('asset-player-open');
  if (changed) {
    playingAudio.src = fileUrl(key);
    playingAudio.load();
  }
  updateAssetAudioPlayer();
  syncAssetAudioTiles();
  if (autoplay) playingAudio.play().catch(() => toast(tr('player.playFailed', {}, 'No se pudo reproducir este audio'), 'err'));
}

function toggleAudioPlay(card, key) {
  const sameTrack = assetAudioKey === key;
  assetAudioPlayer.hidden = false;
  document.body.classList.add('asset-player-open');
  if (!sameTrack) return openAssetAudioPlayer(key);
  updateAssetAudioPlayer();
  if (playingAudio.paused || playingAudio.ended) playingAudio.play().catch(() => toast(tr('player.playFailed', {}, 'No se pudo reproducir este audio'), 'err'));
  else playingAudio.pause();
}

function navigateAssetAudio(direction) {
  const items = assetAudioItems();
  const index = items.findIndex((entry) => entry.key === assetAudioKey);
  const next = items[index + direction];
  if (next) openAssetAudioPlayer(next.key);
}

function closeAssetAudioPlayer() {
  pickerAudioKey = '';
  referenceAudioKey = '';
  playingAudio.pause();
  assetAudioKey = '';
  playingAudio.removeAttribute('src');
  playingAudio.load();
  assetAudioPlayer.hidden = true;
  document.body.classList.remove('asset-player-open');
  syncAssetAudioTiles();
}

playingAudio.addEventListener('play', syncAssetAudioTiles);
playingAudio.addEventListener('pause', syncAssetAudioTiles);
playingAudio.addEventListener('ended', syncAssetAudioTiles);
playingAudio.addEventListener('error', () => {
  if (assetAudioKey) toast(tr('player.openFailed', {}, 'El reproductor no pudo abrir este archivo'), 'err');
  syncAssetAudioTiles();
});
$('#assetPlayerPrev').addEventListener('click', () => navigateAssetAudio(-1));
$('#assetPlayerNext').addEventListener('click', () => navigateAssetAudio(1));
$('#assetPlayerClose').addEventListener('click', closeAssetAudioPlayer);

// ---------------------------------------------------------------------------
// Photoshop: vigilancia de archivos abiertos afuera. Cuando el archivo cambia
// en disco (guardaste en Photoshop), se refrescan las <img> sin recargar.
const psWatch = new Map(); // key -> { mtime, since }
let psWatchTimer = null;

function watchPhotoshopFile(key, mtime) {
  psWatch.set(key, { mtime, since: Date.now() });
  if (!psWatchTimer) psWatchTimer = setInterval(pollPhotoshopFiles, 3000);
}

async function pollPhotoshopFiles() {
  for (const [key, w] of psWatch) {
    if (Date.now() - w.since > 4 * 60 * 60 * 1000) psWatch.delete(key); // 4 h y soltamos
  }
  if (!psWatch.size) {
    clearInterval(psWatchTimer);
    psWatchTimer = null;
    return;
  }
  let mtimes;
  try {
    mtimes = await api('/api/assets/mtimes', { method: 'POST', body: { keys: [...psWatch.keys()] } });
  } catch {
    return; // reintentamos en el próximo tick
  }
  for (const [key, w] of psWatch) {
    const current = mtimes[key];
    if (current === null) { psWatch.delete(key); continue; }
    if (current && current !== w.mtime) {
      w.mtime = current;
      refreshAssetImages(key);
      toast('Imagen actualizada desde Photoshop');
    }
  }
}

function refreshAssetImages(key) {
  const base = fileUrl(key);
  $$('img').forEach((img) => {
    const src = img.getAttribute('src') || '';
    if (src === base || src.startsWith(`${base}?`)) img.src = `${base}?v=${Date.now()}`;
  });
}

// lightbox
// ---------------------------------------------------------------------------

function isVideoKey(key) {
  return String(key).startsWith('video/') || /\.(mp4|webm)$/i.test(String(key));
}

function isReusableImageKey(key) {
  return /^(generated|uploads|characters|elements)\//.test(String(key)) && !/\.(svg|gif)$/i.test(String(key));
}

function lightboxAssociationButtonsHtml(key) {
  const pinned = pinnedWorkspace();
  if (!pinned) return `<button class="mini-btn" id="lbSeries">${IC('layers')} ${esc(tr('common.associateSeries'))}</button>
    ${/^(generated|uploads|audio|video)\//.test(key) ? `<button class="mini-btn" id="lbProject">${IC('folder')} ${esc(tr('common.associateProject'))}</button>` : ''}`;
  if (!pinnedAcceptsAsset(key, pinned)) return '';
  const done = pinnedHasAsset(key, pinned);
  return `<button class="mini-btn${done ? '' : ' accent'}" id="lbPinned" title="${esc(pinnedAssignTitle(done, pinned))}"${done ? ' disabled' : ''}>${IC(done ? 'check' : pinned.kind === 'series' ? 'layers' : 'folder')} ${esc(done ? tr('pin.alreadyIn') : pinnedAssignLabel(pinned))}</button>`;
}

function closeLightbox() {
  document.querySelector('#lightbox').hidden = true;
  const v = $('#lbVideo');
  v.pause();
  v.removeAttribute('src');
  state.lightboxRefRemover = null;
}

// opts.refRemover: si el lightbox se abre desde una tira de referencias (no
// desde Assets), pasar (key) => boolean que quite esa key de la selección
// actual y devuelva true si lo hizo. Mientras esté seteado, Delete quita la
// referencia en vez de borrar el archivo del disco.
function openLightbox(key, keys = null, opts = {}) {
  state.lightboxKeys = keys?.length ? [...new Set(keys)] : [key];
  state.lightboxIndex = Math.max(0, state.lightboxKeys.indexOf(key));
  state.lightboxRefRemover = typeof opts.refRemover === 'function' ? opts.refRemover : null;
  $('#lightbox').hidden = false;
  $('#lbZoomWrap').classList.remove('zoomed');
  const isVideo = isVideoKey(key);
  $('#lbImg').hidden = isVideo;
  $('#lbVideo').hidden = !isVideo;
  if (isVideo) {
    $('#lbImg').removeAttribute('src');
    $('#lbVideo').src = fileUrl(key);
    $('#lbVideo').play().catch(() => {});
  } else {
    $('#lbVideo').pause();
    $('#lbVideo').removeAttribute('src');
    $('#lbImg').src = fileUrl(key);
  }
  const info = assetInfo(key);
  const multiple = state.lightboxKeys.length > 1;
  $('#lbPrev').hidden = !multiple; $('#lbNext').hidden = !multiple; $('#lbCounter').hidden = !multiple;
  $('#lbCounter').textContent = multiple ? `${state.lightboxIndex + 1} / ${state.lightboxKeys.length}` : '';
  $('#lbActions').innerHTML = `
    ${info ? `<button class="mini-btn" id="lbInfo">${IC('info')} ${esc(tr('common.information'))}</button>` : ''}
    ${info?.prompt ? `<button class="mini-btn" id="lbCopyPrompt">${IC('copy')} ${esc(tr('common.copyPrompt'))}</button>` : ''}
    ${!isVideo ? `<button class="mini-btn" id="lbRef">${IC('link')} ${esc(tr('common.useAsReference'))}</button>` : ''}
    ${!isVideo && isReusableImageKey(key) ? `<button class="mini-btn" id="lbEditAsset">${IC('edit')} ${esc(tr('assetEditor.title'))}</button>` : ''}
    ${!isVideo && isReusableImageKey(key) ? `<button class="mini-btn" id="lbAssociate">${IC('user')} ${esc(tr('common.associateEntity'))}</button>` : ''}
    ${lightboxAssociationButtonsHtml(key)}
    ${!isVideo && isReusableImageKey(key) ? `<button class="mini-btn" id="lbCharacter">${IC('user')} ${esc(tr('common.convertCharacter'))}</button><button class="mini-btn" id="lbElement">${IC('globe')} ${esc(tr('common.convertElement'))}</button>` : ''}
    ${!isVideo ? `<button class="mini-btn" id="lbPhotoshop">${IC('pen')} ${esc(tr('common.openPhotoshop'))}</button>` : ''}
    ${/^(generated|uploads|audio|video)\//.test(key) ? `<button class="mini-btn" id="lbDuplicate">${IC('copy')} ${esc(tr('common.duplicate'))}</button>` : ''}
    <a class="mini-btn" href="${fileUrl(key)}" download>${IC('download')} ${esc(tr('common.download'))}</a>`;
  $('#lbPhotoshop')?.addEventListener('click', async () => {
    try {
      const r = await api('/api/photoshop/open', { method: 'POST', body: { key } });
      watchPhotoshopFile(key, r.mtime);
      toast(tr('lightbox.openingPhotoshop', {}, 'Abriendo en Photoshop… al guardar allá, acá se actualiza sola'));
    } catch (e) {
      toast(e.message, 'err');
    }
  });
  $('#lbRef')?.addEventListener('click', () => {
    addRef(key);
    closeLightbox();
    goToCreate();
    if (state.mode === 'audio') setMode('image');
    toast(tr('lightbox.referenceAdded', {}, 'Agregada como referencia'));
  });
  $('#lbCopyPrompt')?.addEventListener('click', () => copyPrompt(info.prompt));
  $('#lbInfo')?.addEventListener('click', () => openAssetInfo({ key, ...info }));
  $('#lbCharacter')?.addEventListener('click', () => {
    closeLightbox();
    openCharModal(null, key);
  });
  $('#lbElement')?.addEventListener('click', () => {
    closeLightbox();
    openElementModal(null, key);
  });
  $('#lbAssociate')?.addEventListener('click', () => associateAsset(key));
  $('#lbSeries')?.addEventListener('click', () => openSeriesAssign(key));
  $('#lbPinned')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    if (await assignAssetsToPinned([key])) button.outerHTML = lightboxAssociationButtonsHtml(key);
    else button.disabled = false;
  });
  $('#lbProject')?.addEventListener('click', () => openProjectAssign(key));
  $('#lbEditAsset')?.addEventListener('click', () => openAssetEditor(key));
  $('#lbDuplicate')?.addEventListener('click', () => duplicateAssets([key]));
}

function navigateLightbox(delta) {
  if (state.lightboxKeys.length < 2) return;
  state.lightboxIndex = (state.lightboxIndex + delta + state.lightboxKeys.length) % state.lightboxKeys.length;
  const refRemover = state.lightboxRefRemover;
  openLightbox(state.lightboxKeys[state.lightboxIndex], state.lightboxKeys, { refRemover });
}
$('#lbPrev').addEventListener('click', () => navigateLightbox(-1));
$('#lbNext').addEventListener('click', () => navigateLightbox(1));

// Delete mientras se está viendo un asset en el lightbox: borra el archivo del
// disco (misma confirmación y limpieza que el borrado en masa de Assets) y
// pasa al siguiente de la tanda, o cierra si era el único.
async function deleteLightboxAsset() {
  const key = state.lightboxKeys[state.lightboxIndex];
  if (!key) return;
  const remaining = state.lightboxKeys.filter((k) => k !== key);
  const deleted = await deleteAssets([key]);
  if (!deleted) return;
  if (!remaining.length) { closeLightbox(); return; }
  state.lightboxKeys = remaining;
  state.lightboxIndex = Math.min(state.lightboxIndex, remaining.length - 1);
  openLightbox(state.lightboxKeys[state.lightboxIndex], state.lightboxKeys);
}

// Espejo de deleteLightboxAsset(): si quedan más referencias en la tira,
// sigue mostrándolas en vez de cerrar el visor de una.
function removeLightboxRef() {
  const key = state.lightboxKeys[state.lightboxIndex];
  if (!key || !state.lightboxRefRemover(key)) return;
  const remover = state.lightboxRefRemover;
  const remaining = state.lightboxKeys.filter((k) => k !== key);
  if (!remaining.length) { closeLightbox(); return; }
  state.lightboxKeys = remaining;
  state.lightboxIndex = Math.min(state.lightboxIndex, remaining.length - 1);
  openLightbox(state.lightboxKeys[state.lightboxIndex], state.lightboxKeys, { refRemover: remover });
}

// --- lupita: click en la imagen → 100% centrado en el punto; arrastre para recorrerla ---
const lbZoomWrap = $('#lbZoomWrap');
let lbPan = null;
let lbPanMoved = false;

$('#lbImg').addEventListener('click', (e) => {
  if (lbPanMoved) { lbPanMoved = false; return; } // fue un arrastre, no un click
  const img = e.target;
  const zoomed = lbZoomWrap.classList.toggle('zoomed');
  if (!zoomed) return;
  const rx = e.offsetX / img.clientWidth;
  const ry = e.offsetY / img.clientHeight;
  requestAnimationFrame(() => {
    lbZoomWrap.scrollLeft = rx * img.naturalWidth - lbZoomWrap.clientWidth / 2;
    lbZoomWrap.scrollTop = ry * img.naturalHeight - lbZoomWrap.clientHeight / 2;
  });
});
lbZoomWrap.addEventListener('mousedown', (e) => {
  if (!lbZoomWrap.classList.contains('zoomed')) return;
  lbPan = { x: e.clientX, y: e.clientY, sl: lbZoomWrap.scrollLeft, st: lbZoomWrap.scrollTop };
  lbPanMoved = false;
  e.preventDefault();
});
window.addEventListener('mousemove', (e) => {
  if (!lbPan) return;
  const dx = e.clientX - lbPan.x;
  const dy = e.clientY - lbPan.y;
  if (Math.abs(dx) + Math.abs(dy) > 4) lbPanMoved = true;
  lbZoomWrap.scrollLeft = lbPan.sl - dx;
  lbZoomWrap.scrollTop = lbPan.st - dy;
});
window.addEventListener('mouseup', () => { lbPan = null; });

function openAssetInfo(asset) {
  closeLightbox();
  const isAudio = asset.key?.startsWith('audio/');
  const isVideo = asset.key?.startsWith('video/');
  const audioKind = asset.audioKind || 'voice';
  const musicTags = asset.musicTags || { genres: [], instruments: [], moods: [] };
  const character = state.characters.find((c) => c.id === asset.characterId);
  const variant = (character?.variants || []).find((v) => v.id === asset.characterVariantId);
  const rows = [
    [tr('assets.info.model'), asset.modelName || asset.modelId || tr('assets.info.unavailable')],
    [tr('assets.info.type'), isAudio ? AUDIO_KIND_LABELS[audioKind] || tr('common.audio') : isVideo ? tr('create.mode.video') : asset.type || tr('create.mode.image')],
    ...(!isAudio ? [[tr('categories.category'), asset.category || '—'], [tr('assets.filters.tags'), (asset.tags || []).join(', ') || '—']] : []),
    ...(isAudio ? [[tr('assets.info.duration'), '__DUR__']] : []),
    [tr('assets.info.aspectRatio'), asset.aspectRatio || '—'], [tr('assets.info.resolution'), asset.resolution || '—'],
    [tr('assets.info.batch'), asset.batch || 1], [tr('assets.info.references'), (asset.refs || []).length],
    [tr('assets.filters.character'), character ? `${character.name} · ${variant?.name || tr('picker.original')}` : '—'],
    [tr('assets.info.date'), asset.ts ? fmtDate(asset.ts) : '—'], [tr('assets.info.estimatedCost'), asset.cost ? `$${Number(asset.cost).toFixed(4)}` : '—']
  ];
  const baseName = decodeURIComponent(asset.key.split('/').pop() || '').replace(/\.[^.]+$/, '');
  const ext = (asset.key.match(/\.[^.]+$/) || [''])[0];
  $('#assetInfoBody').innerHTML = `
    ${asset.key && !isAudio ? (isVideo
      ? `<video class="asset-info-preview" src="${fileUrl(asset.key)}" controls preload="metadata"></video>`
      : `<img class="asset-info-preview" src="${fileUrl(asset.key)}" alt="">`) : ''}
    <div class="asset-info-rename">
      <span>${esc(tr('assets.info.fileName'))}</span>
      <div><input id="assetRenameInput" type="text" maxlength="80" value="${esc(baseName)}"><span class="asset-info-ext">${esc(ext)}</span><button class="mini-btn" id="assetRenameBtn">${esc(tr('assets.info.rename'))}</button></div>
    </div>
    <div class="asset-info-grid">${rows.map(([label, value]) => `<div><span>${label}</span><strong>${value === '__DUR__' ? `<span class="audio-dur" data-durkey="${esc(asset.key)}">…</span>` : esc(value)}</strong></div>`).join('')}</div>
    ${isAudio ? `<div class="asset-info-audio-action"><button type="button" class="generate-btn small" id="assetInfoPlay">${IC('play')} ${esc(tr('assets.audio.openPlayer'))}</button></div><div class="audio-metadata-editor">
      <h4>${esc(tr('assets.audio.classification'))}</h4>
      <label>${esc(tr('assets.info.type'))}<select class="select" id="assetAudioKind">${Object.entries(AUDIO_KIND_LABELS).map(([value, label]) => `<option value="${value}"${audioKind === value ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
      <div id="assetMusicFields" class="audio-music-fields"${audioKind === 'music' ? '' : ' hidden'}>
        <label>${esc(tr('assets.audio.genre'))}<input id="assetMusicGenres" type="text" value="${esc((musicTags.genres || []).join(', '))}" placeholder="ambient, orchestral"></label>
        <label>${esc(tr('assets.audio.instruments'))}<input id="assetMusicInstruments" type="text" value="${esc((musicTags.instruments || []).join(', '))}" placeholder="piano, strings"></label>
        <label>${esc(tr('assets.audio.moods'))}<input id="assetMusicMoods" type="text" value="${esc((musicTags.moods || []).join(', '))}" placeholder="mysterious, tense"></label>
      </div>
      <label class="check-row"><input id="assetAudioNsfw" type="checkbox"${asset.nsfw ? ' checked' : ''}> ${esc(tr('common.nsfwContent'))}</label>
      <button type="button" class="mini-btn" id="assetAudioMetadataSave">${esc(tr('assets.classify.save'))}</button>
    </div>` : ''}
    ${!isAudio ? `<div class="visual-metadata-editor">
      <h4>${esc(tr('assets.visual.classification'))}</h4>
      <label>${esc(tr('categories.category'))}<input id="assetVisualCategory" type="text" maxlength="80" list="visualCategoryList" value="${esc(asset.category || '')}" placeholder="${esc(tr('assets.categoryExample'))}"></label>
      <label>${esc(tr('assets.filters.tags'))}<input id="assetVisualTags" type="text" maxlength="500" value="${esc((asset.tags || []).join(', '))}" placeholder="${esc(tr('assets.tagsExample'))}"></label>
      <label class="check-row"><input id="assetVisualNsfw" type="checkbox"${asset.nsfw ? ' checked' : ''}> ${esc(tr('common.nsfwContent'))}</label>
      <span class="hint">${esc(tr('assets.visual.tagsHint'))}</span>
      <button type="button" class="mini-btn" id="assetVisualMetadataSave">${esc(tr('assets.classify.save'))}</button>
    </div>` : ''}
    <div class="asset-info-prompt"><div>${asset.generationRequestId || asset.modelId ? `<button class="mini-btn" id="assetInfoRestore">${esc(tr('recovery.restore'))}</button>` : ''}<span>${esc(tr('assets.info.usedPrompt'))}</span>${asset.prompt ? `<button class="mini-btn" id="assetInfoCopy">${IC('copy')} ${esc(tr('assets.info.copy'))}</button>` : ''}</div><pre>${esc(asset.prompt || tr('assets.info.noPrompt'))}</pre></div>`;
  fillAudioDurations($('#assetInfoBody'));
  $('#assetInfoPlay')?.addEventListener('click', () => {
    $('#assetInfoModal').hidden = true;
    openAssetAudioPlayer(asset.key);
  });
  $('#assetInfoCopy')?.addEventListener('click', () => copyPrompt(asset.prompt));
  $('#assetInfoRestore')?.addEventListener('click', () => {
    const original = state.history.find(entry => entry.outputs?.includes(asset.key));
    restoreEntrySettings(original || asset); $('#assetInfoModal').hidden = true;
  });
  $('#assetRenameBtn').addEventListener('click', () => renameAsset(asset.key, $('#assetRenameInput').value));
  $('#assetRenameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); renameAsset(asset.key, e.target.value); } });
  $('#assetAudioKind')?.addEventListener('change', () => { $('#assetMusicFields').hidden = $('#assetAudioKind').value !== 'music'; });
  $('#assetAudioMetadataSave')?.addEventListener('click', async (event) => {
    event.currentTarget.disabled = true;
    try {
      const updated = await api('/api/assets/audio-metadata', {
        method: 'POST',
        body: {
          key: asset.key,
          audioKind: $('#assetAudioKind').value,
          nsfw: $('#assetAudioNsfw').checked,
          musicTags: {
            genres: splitMusicTags($('#assetMusicGenres').value),
            instruments: splitMusicTags($('#assetMusicInstruments').value),
            moods: splitMusicTags($('#assetMusicMoods').value)
          }
        }
      });
      Object.assign(asset, updated);
      await refreshAssets();
      openAssetInfo(asset);
      toast(tr('assets.audio.classificationSaved'), 'ok');
    } catch (error) {
      event.currentTarget.disabled = false;
      toast(error.message, 'err');
    }
  });
  $('#assetVisualMetadataSave')?.addEventListener('click', async (event) => {
    event.currentTarget.disabled = true;
    try {
      const result = await api('/api/assets/visual-metadata', {
        method: 'POST',
        body: {
          key: asset.key,
          category: $('#assetVisualCategory').value.trim(),
          tags: splitVisualTags($('#assetVisualTags').value),
          nsfw: $('#assetVisualNsfw').checked
        }
      });
      Object.assign(asset, result.metadata?.[asset.key] || {});
      await refreshAssets();
      $('#assetInfoModal').hidden = true;
      toast(tr('assets.visual.classificationSaved'));
    } catch (error) {
      event.currentTarget.disabled = false;
      toast(error.message, 'err');
    }
  });
  $('#assetInfoModal').hidden = false;
}

// renombra el archivo del asset y recarga las colecciones que lo referencian
async function renameAsset(oldKey, name) {
  const clean = String(name || '').trim();
  if (!clean) return toast(tr('assets.info.nameRequired'), 'err');
  try {
    const res = await api('/api/assets/rename', { method: 'POST', body: { key: oldKey, name: clean } });
    const s = await api('/api/state');
    state.assetLinks = s.assetLinks || [];
    state.elementLinks = s.elementLinks || [];
    state.workspaceProjects = s.projects || [];
    state.series = s.series || [];
    state.scripts = s.scripts || [];
    state.history = s.history || [];
    await refreshAssets();
    $('#assetInfoModal').hidden = true;
    toast(tr('assets.info.renamed', { name: res.name }));
  } catch (err) {
    toast(err.message, 'err');
  }
}
$('#assetInfoClose').addEventListener('click', () => { $('#assetInfoModal').hidden = true; });
$('#assetInfoModal').addEventListener('click', (e) => { if (e.target.id === 'assetInfoModal') $('#assetInfoModal').hidden = true; });

function associationIsElement() {
  return $('#associateTargetType').value === 'element';
}

const NEW_ASSOCIATION_VARIANT = '__new__';
let assetAssociationBusy = false;
let associateCharactersActive = false;

function toggleAssociationNewVariant() {
  const creating = $('#associateVariant').value === NEW_ASSOCIATION_VARIANT;
  $('#associateNewVariantFields').hidden = !creating;
  if (creating) setTimeout(() => $('#associateNewVariantName').focus(), 0);
}

function resetAssociationNewVariant() {
  $('#associateNewVariantName').value = '';
  $('#associateNewVariantDescription').value = '';
  $('#associateNewVariantFields').hidden = true;
}

async function associateAsset(key) {
  if (assetAssociationBusy) return toast(tr('characters.assetPicker.saving'), 'err');
  const existingChar = state.assetLinks.find((link) => link.key === key);
  const existingEl = state.elementLinks.find((link) => link.key === key);
  const characters = pinnedScope('character', state.characters, existingChar?.characterId);
  const elements = pinnedScope('element', state.elements, existingEl?.elementId);
  if (!characters.length && !elements.length) {
    const pinned = pinnedWorkspace();
    return toast(pinned ? tr('pin.noOwners', { name: pinned.label }) : tr('assets.associate.createDestinationFirst'), 'err');
  }
  state.pendingAssociationKey = key;
  closeLightbox();
  const preferElement = (existingEl && !existingChar) || !characters.length;
  $('#associateTargetType').value = preferElement && elements.length ? 'element' : 'character';
  const existing = $('#associateTargetType').value === 'element' ? existingEl : existingChar;
  resetAssociationNewVariant();
  renderAssociationOwners(existing ? (existing.characterId || existing.elementId) : '', existing?.variantId || '');
  $('#associateAsPhoto').checked = false;
  $('#associateAssetPreview').innerHTML = `<img src="${fileUrl(key)}" alt=""><div><strong>${esc(existing ? tr('assets.associate.reassign') : tr('assets.series.newLink'))}</strong><div class="hint">${esc(tr('assets.series.noMove'))}</div></div>`;
  $('#associateAssetModal').hidden = false;
}

function renderAssociationOwners(ownerId = '', variantId = '') {
  sortEntities();
  const isElement = associationIsElement();
  $('#associateOwnerLabelText').textContent = isElement ? tr('assets.associate.element') : tr('assets.filters.character');
  $('#associateCharactersActive').hidden = isElement;
  const activeIds = new Set([...state.series, ...state.workspaceProjects]
    .filter(item => !item.archived).flatMap(item => item.characterIds || []));
  const list = isElement ? pinnedScope('element', state.elements, ownerId) : pinnedScope('character', state.characters, ownerId).filter(character =>
    character.id === ownerId || !associateCharactersActive || (!character.retired && activeIds.has(character.id)));
  const select = $('#associateCharacter');
  select.innerHTML = list.map((c) => `<option value="${c.id}">${esc(c.name)}${isElement ? ` (${ELEMENT_KIND_LABEL[c.kind] || ''})` : ''}</option>`).join('');
  if (ownerId && list.some((c) => c.id === ownerId)) select.value = ownerId;
  renderAssociationVariants(variantId);
}

function renderAssociationVariants(selected = '') {
  const list = associationIsElement() ? state.elements : state.characters;
  const owner = list.find((c) => c.id === $('#associateCharacter').value);
  $('#associateVariant').innerHTML = `<option value="">${esc(tr('picker.original'))}</option>`
    + (owner?.variants || []).map((v) => `<option value="${v.id}">${esc(v.name)}</option>`).join('')
    + `<option value="${NEW_ASSOCIATION_VARIANT}">＋ ${esc(tr('assets.associate.createVariant'))}</option>`;
  $('#associateVariant').value = selected;
  toggleAssociationNewVariant();
}

$('#associateTargetType').addEventListener('change', () => { resetAssociationNewVariant(); renderAssociationOwners(); });
$('#associateCharactersActive').addEventListener('click', () => {
  const ownerId = $('#associateCharacter').value;
  associateCharactersActive = !associateCharactersActive;
  $('#associateCharactersActive').setAttribute('aria-pressed', String(associateCharactersActive));
  $('#associateCharactersActive').classList.toggle('accent', associateCharactersActive);
  resetAssociationNewVariant();
  renderAssociationOwners(ownerId);
});
$('#associateCharacter').addEventListener('change', () => { resetAssociationNewVariant(); renderAssociationVariants(); });
$('#associateVariant').addEventListener('change', toggleAssociationNewVariant);
$('#associateAssetForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const key = state.pendingAssociationKey;
  if (assetAssociationBusy || !key) return;
  const isElement = associationIsElement();
  const ownerId = $('#associateCharacter').value;
  let variantId = $('#associateVariant').value || null;
  const asPhotoRequested = $('#associateAsPhoto').checked;
  if (!ownerId) return;
  assetAssociationBusy = true;
  try {
    if (variantId === NEW_ASSOCIATION_VARIANT) {
      const name = $('#associateNewVariantName').value.trim();
      const description = $('#associateNewVariantDescription').value.trim();
      if (!name) {
        $('#associateNewVariantName').focus();
        return toast(tr('assets.associate.variantNameRequired'), 'err');
      }
      const owners = isElement ? state.elements : state.characters;
      const ownerBefore = owners.find((item) => item.id === ownerId);
      const previousIds = new Set((ownerBefore?.variants || []).map((variant) => variant.id));
      const base = isElement ? `/api/elements/${ownerId}/variants` : `/api/characters/${ownerId}/variants`;
      const updated = await api(base, { method: 'POST', body: { name, description } });
      const created = (updated.variants || []).find((variant) => !previousIds.has(variant.id));
      if (!created) throw new Error(tr('assets.associate.variantNotFound'));
      owners[owners.findIndex((item) => item.id === ownerId)] = updated;
      variantId = created.id;
      renderAssociationVariants(variantId);
    }
    if (isElement) {
      const result = await api('/api/element-links', { method: 'POST', body: { key, elementId: ownerId, variantId } });
      state.elementLinks = result.links;
    } else {
      const result = await api('/api/asset-links', { method: 'POST', body: { key, characterId: ownerId, variantId } });
      state.assetLinks = result.links;
    }
    let asPhoto = false;
    if (asPhotoRequested) {
      const base = isElement ? `/api/elements/${ownerId}` : `/api/characters/${ownerId}`;
      const endpoint = variantId ? `${base}/variants/${variantId}/photos` : `${base}/photos`;
      const updated = await api(endpoint, { method: 'POST', body: { assetKey: key } });
      asPhoto = true;
      if (isElement) {
        state.elements[state.elements.findIndex((x) => x.id === ownerId)] = updated;
      } else {
        state.characters[state.characters.findIndex((x) => x.id === ownerId)] = updated;
      }
    }
    $('#associateAssetModal').hidden = true;
    const list = isElement ? state.elements : state.characters;
    const owner = list.find((c) => c.id === ownerId);
    const variant = (owner?.variants || []).find((v) => v.id === variantId);
    toast(tr(asPhoto ? 'assets.associate.savedWithPhoto' : 'assets.associate.saved', {
      owner: owner.name,
      variant: variant?.name || tr('picker.original')
    }));
    if (isElement) renderElements(); else renderCharacters();
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    assetAssociationBusy = false;
  }
});
function closeAssociateAsset() {
  $('#associateAssetModal').hidden = true;
  state.pendingAssociationKey = null;
  resetAssociationNewVariant();
}
$('#associateAssetClose').addEventListener('click', closeAssociateAsset);
$('#associateAssetCancel').addEventListener('click', closeAssociateAsset);
$('#associateAssetModal').addEventListener('click', (e) => { if (e.target.id === 'associateAssetModal') closeAssociateAsset(); });
$('#lbClose').addEventListener('click', () => { closeLightbox(); });
$('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const topLayers = [
      ['#charAssetPickerModal', closeCharAssetPicker], ['#assetInfoModal', () => { $('#assetInfoModal').hidden = true; }],
      ['#seriesAssignModal', closeSeriesAssign], ['#projectAssignModal', closeProjectAssign],
      ['#associateAssetModal', closeAssociateAsset], ['#lightbox', closeLightbox],
      ['#characterGalleryModal', () => { $('#characterGalleryModal').hidden = true; }]
    ];
    const top = topLayers.find(([selector]) => !$(selector).hidden);
    if (top) { e.preventDefault(); top[1](); return; }
  }
  if (!$('#lightbox').hidden && e.key === 'ArrowLeft') { e.preventDefault(); navigateLightbox(-1); return; }
  if (!$('#lightbox').hidden && e.key === 'ArrowRight') { e.preventDefault(); navigateLightbox(1); return; }
  if (!$('#lightbox').hidden && e.key === 'Delete') {
    e.preventDefault();
    if (state.lightboxRefRemover) removeLightboxRef();
    else deleteLightboxAsset();
    return;
  }
  if (e.key === 'Escape') {
    $('#pickerClose').click();
    closeLightbox(); $('#charModal').hidden = true;
    closeAudioUpload();
    $('#characterGalleryModal').hidden = true; $('#variantEditorModal').hidden = true; $('#associateAssetModal').hidden = true;
    $('#assetInfoModal').hidden = true;
    closeProjectModal(); closeProjectAssign();
    $('#seriesModal').hidden = true; $('#seriesAssignModal').hidden = true; state.editingSeriesId = null;
    $('#charAssetPickerModal').hidden = true; state.charAssetPicker = null;
    $('#shotPromptModal').hidden = true; state.shotPromptTarget = null;
    $('#elementModal').hidden = true; state.editingElementId = null;
    if (!$('#shotAssetsModal').hidden) closeShotAssets();
    $('#promptEditorModal').hidden = true; state.promptEditor = null;
    $('#snippetEditorModal').hidden = true; state.snippetEditor = null;
    $('#snippetViewModal').hidden = true;
  }
});

// ---------------------------------------------------------------------------
// proyectos de trabajo
// ---------------------------------------------------------------------------

const newProjectTask = () => ({ id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: '', description: '', deadline: '', done: false, checklist: [] });
const cloneProjectTasks = (tasks) => (tasks || []).map((task) => ({ ...task, checklist: (task.checklist || []).map((item) => ({ ...item })) }));

function projectDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

function formatProjectDate(value) {
  const date = projectDate(value);
  return date ? i18n.formatDate(date, { year: 'numeric', month: 'short', day: 'numeric' }) : tr('projects.noDeadline');
}

function projectDeadlineState(value) {
  if (!value) return { className: 'none', label: tr('projects.noDeadline') };
  const today = new Date();
  const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (value < localToday) return { className: 'overdue', label: tr('projects.overdue', { date: formatProjectDate(value) }) };
  if (value === localToday) return { className: 'today', label: tr('projects.dueToday') };
  return { className: 'upcoming', label: tr('projects.dueDate', { date: formatProjectDate(value) }) };
}

function projectTaskProgress(project) {
  const tasks = project.tasks || [];
  return { done: tasks.filter((task) => task.done).length, total: tasks.length };
}

async function replaceWorkspaceProject(updated) {
  const index = state.workspaceProjects.findIndex((project) => project.id === updated.id);
  if (index >= 0) state.workspaceProjects[index] = updated;
  else state.workspaceProjects.unshift(updated);
  renderProjects();
  renderAssetFilterOptions();
}

async function updateProjectTasks(project, tasks) {
  const updated = await api(`/api/projects/${project.id}`, { method: 'PUT', body: { tasks } });
  await replaceWorkspaceProject(updated);
  return updated;
}

function workspaceProjectDisplayName(project) {
  return project.archived ? `${project.name} · ${tr('projects.archived')}` : project.name;
}

function visibleWorkspaceProjects() {
  return state.workspaceProjects.filter((project) => contentIsVisible(project)
    && Boolean(project.archived) === Boolean(state.projectArchiveView));
}

async function setWorkspaceProjectArchived(project, archived) {
  const updated = await api(`/api/projects/${project.id}`, { method: 'PUT', body: { archived } });
  await replaceWorkspaceProject(updated);
  renderAssetFilterOptions(); renderAssetsGrid();
  toast(tr(archived ? 'projects.archiveSuccess' : 'projects.reopenSuccess', { name: updated.name }));
  return updated;
}

$$('#projectArchiveTabs [data-project-archive]').forEach((button) => button.addEventListener('click', () => {
  state.projectArchiveView = button.dataset.projectArchive === 'archived';
  renderProjects();
}));

function workspaceProjectCharacters(project) {
  return (state.characters || []).filter((character) => contentIsVisible(character) && (project.characterIds || []).includes(character.id));
}

function bindLinkedCharacterButtons(root) {
  root.querySelectorAll('[data-open-linked-character]').forEach((button) => button.addEventListener('click', (event) => {
    event.preventDefault(); event.stopPropagation();
    const character = state.characters.find((item) => item.id === button.dataset.openLinkedCharacter && contentIsVisible(item));
    if (character) openCharacterProfile(character.id);
  }));
}

// Count shown on the collapsed "Characters" header of the project and series editors.
function renderCharacterSectionCount(selector, selectedIds) {
  const count = (state.characters || []).filter((character) => contentIsVisible(character) && selectedIds.has(character.id)).length;
  $(selector).textContent = trn('projects.charactersSelected', count);
}

function renderProjectCharacterChoices() {
  const characters = (state.characters || []).filter(contentIsVisible);
  renderCharacterSectionCount('#projectCharactersCount', new Set(state.projectDraftCharacterIds));
  $('#projectCharacterChoices').innerHTML = characters.map((character) => `<div class="project-character-row"><label class="check-row project-character-choice"><input type="checkbox" data-project-character="${esc(character.id)}"${state.projectDraftCharacterIds.includes(character.id) ? ' checked' : ''}>${character.photos?.[0] ? `<img src="${fileUrl(character.photos[0])}" alt="" loading="lazy">` : IC('user')}<span>${esc(character.name)}</span>${nsfwBadgeHtml(character)}</label><button type="button" class="mini-btn" data-open-linked-character="${esc(character.id)}">${IC('eye')} ${esc(tr('characters.viewProfile'))}</button></div>`).join('') || `<p class="hint">${esc(tr('characters.empty'))}</p>`;
  bindLinkedCharacterButtons($('#projectCharacterChoices'));
  $$('#projectCharacterChoices [data-project-character]').forEach((input) => input.addEventListener('change', () => {
    state.projectDraftCharacterIds = input.checked
      ? [...new Set([...state.projectDraftCharacterIds, input.dataset.projectCharacter])]
      : state.projectDraftCharacterIds.filter((id) => id !== input.dataset.projectCharacter);
    renderCharacterSectionCount('#projectCharactersCount', new Set(state.projectDraftCharacterIds));
  }));
}

function renderProjects() {
  sortEntities();
  renderWorkspacePinCard();
  $$('#projectArchiveTabs [data-project-archive]').forEach((button) => {
    const active = (button.dataset.projectArchive === 'archived') === Boolean(state.projectArchiveView);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const grid = $('#projectsGrid');
  const projects = visibleWorkspaceProjects();
  if (!projects.length) {
    grid.innerHTML = `<div class="empty-note">${esc(tr(state.projectArchiveView ? 'projects.archiveEmpty' : 'projects.activeEmpty'))}</div>`;
    return;
  }
  grid.innerHTML = '';
  for (const project of projects) {
    const deadline = project.archived ? { className: 'none', label: project.archivedAt
      ? tr('projects.closedOn', { date: i18n.formatDate(project.archivedAt, { year: 'numeric', month: 'short', day: 'numeric' }) })
      : tr('projects.archived') } : projectDeadlineState(project.deadline);
    const progress = projectTaskProgress(project);
    const card = document.createElement('article');
    card.className = 'project-card';
    card.innerHTML = `
      <div class="project-card-head"><div><h3>${esc(project.name)}</h3>${nsfwBadgeHtml(project)}</div><span class="project-deadline ${deadline.className}">${IC('calendar')} ${esc(deadline.label)}</span></div>
      <p class="project-description">${esc(project.description || tr('projects.noDescription'))}</p>
      <div class="project-character-links">${workspaceProjectCharacters(project).map((character) => `<button type="button" class="mini-btn" data-open-linked-character="${esc(character.id)}" title="${esc(tr('characters.viewProfile'))}">${IC('user')} ${esc(character.name)}${nsfwBadgeHtml(character)}</button>`).join('')}</div>
      <div class="project-progress"><span>${esc(tr('projects.taskProgress', { done: progress.done, total: progress.total }))}</span><span>${esc(trn('projects.assetCount', (project.assetKeys || []).length))}</span></div>
      <div class="project-progress-track"><span style="width:${progress.total ? Math.round(progress.done / progress.total * 100) : 0}%"></span></div>
      <div class="project-card-tasks">${(project.tasks || []).length ? (project.tasks || []).slice(0, 5).map((task, index) => {
        const checklistDone = (task.checklist || []).filter((item) => item.done).length;
        const taskDeadline = projectDeadlineState(task.deadline);
        const taskMeta = [task.deadline ? formatProjectDate(task.deadline) : '', task.checklist?.length ? `${checklistDone}/${task.checklist.length}` : ''].filter(Boolean).join(' · ');
        return `<label class="project-card-task${task.done ? ' done' : ''}"><input type="checkbox" data-project-task="${index}" ${task.done ? 'checked' : ''}><span>${esc(task.name || tr('projects.untitledTask'))}</span>${taskMeta ? `<small class="${taskDeadline.className}">${esc(taskMeta)}</small>` : ''}</label>`;
      }).join('') : `<span class="hint">${esc(tr('projects.noTasks'))}</span>`}</div>
      <div class="char-actions">
        ${workspacePinButtonHtml('project', project)}
        <button class="mini-btn" data-project-action="edit">${IC('edit')} ${esc(tr('common.edit'))}</button>
        <button class="mini-btn" data-project-action="assets">${IC('image')} ${esc(tr('projects.assets'))}${project.assetKeys?.length ? ` (${project.assetKeys.length})` : ''}</button>
        ${workspacePromptsButtonHtml(project, 'data-project-action')}
        <button class="mini-btn" data-project-action="archive">${IC(project.archived ? 'refresh' : 'folder')} ${esc(tr(project.archived ? 'projects.reopen' : 'projects.close'))}</button>
        <button class="mini-btn danger" data-project-action="delete" title="${esc(tr('common.delete'))}">${IC('trash')}</button>
      </div>`;
    bindLinkedCharacterButtons(card);
    bindWorkspacePinButtons(card);
    card.querySelectorAll('[data-project-task]').forEach((input) => input.addEventListener('change', async () => {
      input.disabled = true;
      const tasks = cloneProjectTasks(project.tasks);
      tasks[Number(input.dataset.projectTask)].done = input.checked;
      try { await updateProjectTasks(project, tasks); } catch (error) { toast(error.message, 'err'); renderProjects(); }
    }));
    card.querySelector('[data-project-action="edit"]').addEventListener('click', () => openProjectModal(project.id));
    card.querySelector('[data-project-action="assets"]').addEventListener('click', () => openProjectAssets(project.id));
    card.querySelector('[data-project-action="prompts"]').addEventListener('click', () => openWorkspacePrompts('project', project.id));
    card.querySelector('[data-project-action="archive"]').addEventListener('click', async (event) => {
      const archived = !project.archived;
      if (archived && !confirm(tr('projects.archiveConfirm', { name: project.name }))) return;
      event.currentTarget.disabled = true;
      try { await setWorkspaceProjectArchived(project, archived); }
      catch (error) { toast(error.message, 'err'); renderProjects(); }
    });
    card.querySelector('[data-project-action="delete"]').addEventListener('click', async () => {
      if (!confirm(tr('projects.deleteConfirm', { name: project.name }))) return;
      try {
        await api(`/api/projects/${project.id}`, { method: 'DELETE' });
        state.workspaceProjects = state.workspaceProjects.filter((item) => item.id !== project.id);
        renderProjects();
        renderAssetFilterOptions();
        toast(tr('projects.deleted'));
      } catch (error) { toast(error.message, 'err'); }
    });
    grid.appendChild(card);
  }
}

function renderProjectAssets(project, target, { modal = false } = {}) {
  const keys = project?.assetKeys || [];
  const viewable = keys.filter((key) => !key.startsWith('audio/'));
  target.innerHTML = keys.length ? keys.map((key) => `<div class="${modal ? 'linked-asset' : 'series-asset'}">${key.startsWith('audio/')
    ? `<div class="series-audio${modal ? ' big' : ''}">${IC('mic', modal ? 'ic ic-lg' : 'ic')}</div>`
    : `<button type="button" data-project-gallery="${esc(key)}">${seriesAssetThumb(key)}</button>`}<button type="button" class="linked-remove" data-project-unlink="${esc(key)}" title="${esc(tr('projects.removeAsset'))}">×</button></div>`).join('')
    : `<span class="hint">${esc(tr('projects.noAssets'))}</span>`;
  target.querySelectorAll('[data-project-gallery]').forEach((button) => button.addEventListener('click', () => openLightbox(button.dataset.projectGallery, viewable)));
  target.querySelectorAll('[data-project-unlink]').forEach((button) => button.addEventListener('click', async () => {
    try {
      const updated = await api(`/api/projects/${project.id}/assets?key=${encodeURIComponent(button.dataset.projectUnlink)}`, { method: 'DELETE' });
      await replaceWorkspaceProject(updated);
      if (modal) openProjectAssets(project.id); else renderProjectModalAssets();
    } catch (error) { toast(error.message, 'err'); }
  }));
}

function openProjectAssets(id) {
  const project = state.workspaceProjects.find((item) => item.id === id);
  if (!project) return;
  $('#characterGalleryTitle').textContent = tr('projects.assetsTitle', { name: project.name });
  $('#characterGalleryBody').innerHTML = `<section class="character-gallery-group"><div class="character-gallery-group-head"><h4>${esc(project.name)}</h4><span>${esc(trn('projects.assetCount', (project.assetKeys || []).length))}</span></div><div class="character-gallery-grid linked-assets" id="workspaceProjectGallery"></div></section>`;
  renderProjectAssets(project, $('#workspaceProjectGallery'), { modal: true });
  $('#characterGalleryModal').hidden = false;
}

function renderProjectModalAssets() {
  const keys = state.projectDraftAssetKeys;
  $('#projectAssetsCount').textContent = trn('projects.assetCount', keys.length);
  // La selección usa nombres: no crea un reproductor adicional por cada video.
  $('#projectAssetsList').innerHTML = keys.length ? keys.map((key) => {
    const name = key.split('/').pop();
    return `<span class="project-selected-asset" title="${esc(name)}">${IC(key.startsWith('audio/') ? 'mic' : isVideoKey(key) ? 'film' : 'image')}<span>${esc(name)}</span><button type="button" class="icon-btn" data-project-draft-remove="${esc(key)}" title="${esc(tr('projects.removeAsset'))}">${IC('x')}</button></span>`;
  }).join('') : `<span class="hint">${esc(tr('projects.noAssets'))}</span>`;
  $('#projectAssetsList').querySelectorAll('[data-project-draft-remove]').forEach((button) => button.addEventListener('click', () => {
    state.projectDraftAssetKeys = state.projectDraftAssetKeys.filter((key) => key !== button.dataset.projectDraftRemove);
    renderProjectModalAssets();
    syncProjectAssetPickerSelection();
  }));
}

function syncProjectAssetPickerSelection() {
  const selected = new Set(state.projectDraftAssetKeys);
  $('#projectAssetPickerGrid').querySelectorAll('[data-project-pick-key]').forEach((button) => {
    const active = selected.has(button.dataset.projectPickKey);
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
    button.querySelector('b').textContent = active ? '✓' : '+';
  });
}

function renderProjectAssetPicker() {
  const picker = state.projectAssetPicker;
  if (!picker?.items) return;
  const zone = $('#projectAssetZone').value;
  const search = normalizedAssetFilterText($('#projectAssetSearch').value);
  const items = picker.items.filter((item) => (zone === 'all' || item.key.startsWith(`${zone}/`))
    && (!search || normalizedAssetFilterText([item.name, item.category, ...(item.tags || [])].join(' ')).includes(search)));
  // Limita también la cantidad de decodificadores de video activos a una página.
  const pageSize = 24;
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  picker.page = Math.max(0, Math.min(picker.page, pages - 1));
  $('#projectAssetPickerGrid').innerHTML = items.slice(picker.page * pageSize, (picker.page + 1) * pageSize).map((item) => {
    const preview = item.key.startsWith('audio/') ? `<div class="asset-pick-audio">${IC('mic')}</div>`
      : isVideoKey(item.key) ? `<video src="${fileUrl(item.key)}" preload="metadata" muted playsinline></video>`
      : `<img src="${fileUrl(item.key)}" loading="lazy" alt="">`;
    return `<button type="button" class="asset-pick" data-project-pick-key="${esc(item.key)}" title="${esc(item.name || item.key)}">${preview}<span>${esc(item.name || item.key)}</span><b>+</b></button>`;
  }).join('') || `<div class="empty-note">${esc(tr('projects.assets.noMatch'))}</div>`;
  $('#projectAssetPage').textContent = tr('projects.assetPage', { page: i18n.formatNumber(picker.page + 1), pages: i18n.formatNumber(pages), count: i18n.formatNumber(items.length) });
  $('#projectAssetPrev').disabled = picker.page === 0;
  $('#projectAssetNext').disabled = picker.page === pages - 1;
  syncProjectAssetPickerSelection();
}

$('#projectAssetPickerGrid').addEventListener('click', (event) => {
  const button = event.target.closest('[data-project-pick-key]');
  if (!button) return;
  const key = button.dataset.projectPickKey;
  const index = state.projectDraftAssetKeys.indexOf(key);
  if (index < 0) state.projectDraftAssetKeys.push(key);
  else state.projectDraftAssetKeys.splice(index, 1);
  // Mantiene intactas las miniaturas al seleccionar o deseleccionar.
  syncProjectAssetPickerSelection();
  renderProjectModalAssets();
});
$('#projectChooseAssets').addEventListener('click', async () => {
  const panel = $('#projectAssetPicker');
  panel.hidden = !panel.hidden;
  $('#projectChooseAssets').setAttribute('aria-expanded', String(!panel.hidden));
  if (panel.hidden) {
    $('#projectAssetPickerGrid').replaceChildren();
    return;
  }
  const picker = state.projectAssetPicker;
  if (!picker) return;
  if (picker.items) return renderProjectAssetPicker();
  $('#projectAssetPrev').disabled = true;
  $('#projectAssetNext').disabled = true;
  $('#projectAssetPage').textContent = '';
  $('#projectAssetPickerGrid').textContent = tr('projects.loadingAssets');
  try {
    const assets = await api('/api/assets');
    if (state.projectAssetPicker !== picker) return;
    picker.items = ['generated', 'uploads', 'video', 'audio'].flatMap((zone) => assets[zone] || []).filter(contentIsVisible);
    if (!panel.hidden) renderProjectAssetPicker();
  } catch (error) {
    if (state.projectAssetPicker !== picker) return;
    $('#projectAssetPickerGrid').textContent = error.message;
  }
});
for (const [selector, event] of [['#projectAssetZone', 'change'], ['#projectAssetSearch', 'input']]) {
  $(selector).addEventListener(event, () => {
    if (!state.projectAssetPicker) return;
    state.projectAssetPicker.page = 0;
    renderProjectAssetPicker();
  });
}
for (const [selector, delta] of [['#projectAssetPrev', -1], ['#projectAssetNext', 1]]) {
  $(selector).addEventListener('click', () => {
    if (!state.projectAssetPicker) return;
    state.projectAssetPicker.page += delta;
    renderProjectAssetPicker();
  });
}

function renderProjectTasksEditor() {
  const root = $('#projectTasksEditor');
  if (!state.projectDraftTasks.length) {
    root.innerHTML = `<div class="project-task-empty">${esc(tr('projects.noTasksEditor'))}</div>`;
    return;
  }
  root.innerHTML = state.projectDraftTasks.map((task, taskIndex) => `<article class="project-task-editor" data-task-index="${taskIndex}">
    <div class="project-task-editor-head"><label class="project-task-done"><input type="checkbox" data-task-field="done" ${task.done ? 'checked' : ''}> <span data-i18n="projects.completed">${esc(tr('projects.completed'))}</span></label><button type="button" class="icon-btn danger" data-remove-task title="${esc(tr('projects.removeTask'))}">${IC('trash')}</button></div>
    <label><span>${esc(tr('projects.taskName'))}</span><input type="text" maxlength="180" data-task-field="name" value="${esc(task.name || '')}" placeholder="${esc(tr('projects.taskNamePlaceholder'))}" required></label>
    <label><span>${esc(tr('common.description'))}</span><textarea maxlength="3000" rows="2" data-task-field="description" placeholder="${esc(tr('projects.taskDescriptionPlaceholder'))}">${esc(task.description || '')}</textarea></label>
    <label><span>${esc(tr('projects.taskDeadline'))}</span><input type="date" data-task-field="deadline" value="${esc(task.deadline || '')}"></label>
    <div class="project-checklist-head"><strong>${esc(tr('projects.checklist'))}</strong><button type="button" class="mini-btn" data-add-checklist>${IC('plus')} ${esc(tr('projects.addChecklistItem'))}</button></div>
    <div class="project-checklist">${(task.checklist || []).length ? task.checklist.map((item, itemIndex) => `<div class="project-checklist-row"><input type="checkbox" data-check-field="done" data-check-index="${itemIndex}" ${item.done ? 'checked' : ''}><input type="text" maxlength="500" data-check-field="text" data-check-index="${itemIndex}" value="${esc(item.text || '')}" placeholder="${esc(tr('projects.checklistPlaceholder'))}"><button type="button" class="icon-btn danger" data-remove-check="${itemIndex}" title="${esc(tr('common.remove'))}">${IC('x')}</button></div>`).join('') : `<span class="hint">${esc(tr('projects.noChecklist'))}</span>`}</div>
  </article>`).join('');
  root.querySelectorAll('[data-task-index]').forEach((article) => {
    const taskIndex = Number(article.dataset.taskIndex);
    article.querySelectorAll('[data-task-field]').forEach((input) => input.addEventListener('input', () => {
      state.projectDraftTasks[taskIndex][input.dataset.taskField] = input.type === 'checkbox' ? input.checked : input.value;
    }));
    article.querySelector('[data-remove-task]').addEventListener('click', () => { state.projectDraftTasks.splice(taskIndex, 1); renderProjectTasksEditor(); });
    article.querySelector('[data-add-checklist]').addEventListener('click', () => {
      state.projectDraftTasks[taskIndex].checklist ||= [];
      state.projectDraftTasks[taskIndex].checklist.push({ id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, text: '', done: false });
      renderProjectTasksEditor();
    });
    article.querySelectorAll('[data-check-field]').forEach((input) => input.addEventListener('input', () => {
      const item = state.projectDraftTasks[taskIndex].checklist[Number(input.dataset.checkIndex)];
      item[input.dataset.checkField] = input.type === 'checkbox' ? input.checked : input.value;
    }));
    article.querySelectorAll('[data-remove-check]').forEach((button) => button.addEventListener('click', () => {
      state.projectDraftTasks[taskIndex].checklist.splice(Number(button.dataset.removeCheck), 1);
      renderProjectTasksEditor();
    }));
  });
}

function openProjectModal(id = null) {
  const project = id ? state.workspaceProjects.find((item) => item.id === id) : null;
  state.editingProjectId = project?.id || null;
  state.projectDraftTasks = cloneProjectTasks(project?.tasks || []);
  state.projectDraftAssetKeys = [...(project?.assetKeys || [])];
  state.projectDraftCharacterIds = [...(project?.characterIds || [])];
  $('#projectCharactersSection').open = false;
  renderProjectCharacterChoices();
  state.projectAssetPicker = { page: 0, items: null };
  $('#projectAssetPicker').hidden = true;
  $('#projectChooseAssets').setAttribute('aria-expanded', 'false');
  $('#projectAssetPickerGrid').replaceChildren();
  $('#projectAssetZone').value = 'all';
  $('#projectAssetSearch').value = '';
  $('#projectModalTitle').textContent = project ? tr('projects.editTitle') : tr('projects.new');
  $('#projectName').value = project?.name || '';
  $('#projectDescription').value = project?.description || '';
  $('#projectDeadline').value = project?.deadline || '';
  $('#projectNsfw').checked = Boolean(project?.nsfw);
  renderProjectModalAssets();
  renderProjectTasksEditor();
  $('#projectModal').hidden = false;
  setTimeout(() => $('#projectName').focus(), 0);
}

function closeProjectModal() {
  $('#projectModal').hidden = true;
  state.editingProjectId = null;
  state.projectDraftTasks = [];
  state.projectDraftAssetKeys = [];
  state.projectDraftCharacterIds = [];
  state.projectAssetPicker = null;
  $('#projectAssetPickerGrid').replaceChildren();
  $('#projectAssetsList').replaceChildren();
}

$('#btnNewProject').addEventListener('click', () => openProjectModal());
$('#btnAddProjectTask').addEventListener('click', () => { state.projectDraftTasks.push(newProjectTask()); renderProjectTasksEditor(); });
$('#projectModalClose').addEventListener('click', closeProjectModal);
$('#projectModalCancel').addEventListener('click', closeProjectModal);
$('#projectModal').addEventListener('click', (event) => { if (event.target.id === 'projectModal') closeProjectModal(); });
$('#projectForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const emptyTaskIndex = state.projectDraftTasks.findIndex((task) => !String(task.name || '').trim());
  if (emptyTaskIndex >= 0) {
    toast(tr('projects.taskNameRequired'), 'err');
    $('#projectTasksEditor').querySelector(`[data-task-index="${emptyTaskIndex}"] [data-task-field="name"]`)?.focus();
    return;
  }
  const tasks = cloneProjectTasks(state.projectDraftTasks).map((task) => ({ ...task, checklist: (task.checklist || []).filter((item) => String(item.text || '').trim()) }));
  const body = { name: $('#projectName').value.trim(), description: $('#projectDescription').value.trim(), deadline: $('#projectDeadline').value, nsfw: $('#projectNsfw').checked, tasks, assetKeys: [...state.projectDraftAssetKeys], characterIds: [...state.projectDraftCharacterIds] };
  if (!body.name) return toast(tr('projects.nameRequired'), 'err');
  try {
    const wasEditing = Boolean(state.editingProjectId);
    const updated = wasEditing
      ? await api(`/api/projects/${state.editingProjectId}`, { method: 'PUT', body })
      : await api('/api/projects', { method: 'POST', body });
    if (!wasEditing) state.projectArchiveView = false;
    await replaceWorkspaceProject(updated);
    closeProjectModal();
    toast(tr(wasEditing ? 'projects.updated' : 'projects.created', { name: updated.name }));
  } catch (error) { toast(error.message, 'err'); }
});

function openCharacterProjectAssign(characterId) {
  if (assetAssociationBusy) return toast(tr('characters.assetPicker.saving'), 'err');
  const character = state.characters.find((c) => c.id === characterId && contentIsVisible(c));
  if (!character) return;
  const projects = state.workspaceProjects.filter(project => contentIsVisible(project) && !project.archived);
  if (!projects.length) return toast(tr('assets.projects.createFirst'), 'err');
  state.pendingProjectCharacterId = characterId;
  state.pendingProjectAssetKeys = null;
  $('#projectAssignSelect').innerHTML = projects.map((project) => `<option value="${esc(project.id)}">${esc(workspaceProjectDisplayName(project))}</option>`).join('');
  const current = projects.filter((project) => (project.characterIds || []).includes(characterId));
  if (current.length) $('#projectAssignSelect').value = current[0].id;
  $('#projectAssignPreview').innerHTML = `${avatarHtml(character, 'user')}<div><strong>${esc(character.name)}</strong><p class="hint">${esc(current.length ? tr('assets.projects.alreadyIn', { projects: current.map((p) => p.name).join(', ') }) : tr('projects.characterLinkHint'))}</p></div>`;
  $('#projectAssignModal').hidden = false;
}

function openProjectAssign(keyOrKeys) {
  if (assetAssociationBusy) return toast(tr('characters.assetPicker.saving'), 'err');
  state.pendingProjectCharacterId = null;
  const keys = [...new Set(Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys])].filter(Boolean);
  if (!keys.length) return;
  if (!state.workspaceProjects.some(project => !project.archived)) return toast(tr('errors.closedAssociations'), 'err');
  state.pendingProjectAssetKeys = keys;
  closeLightbox();
  const select = $('#projectAssignSelect');
  select.innerHTML = state.workspaceProjects.filter(project => !project.archived).map((project) => `<option value="${project.id}">${esc(workspaceProjectDisplayName(project))}</option>`).join('');
  if (keys.length === 1) {
    const current = state.workspaceProjects.filter((project) => (project.assetKeys || []).includes(keys[0]));
    if (current.some(project => !project.archived)) select.value = current.find(project => !project.archived).id;
    $('#projectAssignPreview').innerHTML = `${seriesAssetThumb(keys[0])}<div><strong>${current.length ? esc(tr('assets.projects.alreadyIn', { projects: current.map((project) => `“${project.name}”`).join(', ') })) : esc(tr('assets.projects.newLink'))}</strong><div class="hint">${esc(tr('assets.projects.multipleHint'))}</div></div>`;
  } else {
    $('#projectAssignPreview').innerHTML = `<div class="series-assign-batch">${keys.slice(0, 4).map(seriesAssetThumb).join('')}${keys.length > 4 ? `<div class="series-audio">+${keys.length - 4}</div>` : ''}</div><div><strong>${esc(trn('assets.projects.selected', keys.length))}</strong><div class="hint">${esc(tr('assets.projects.allAssociatedHint'))}</div></div>`;
  }
  $('#projectAssignModal').hidden = false;
}

function closeProjectAssign() {
  $('#projectAssignModal').hidden = true;
  state.pendingProjectAssetKeys = null;
  state.pendingProjectCharacterId = null;
}

$('#projectAssignClose').addEventListener('click', closeProjectAssign);
$('#projectAssignCancel').addEventListener('click', closeProjectAssign);
$('#projectAssignModal').addEventListener('click', (event) => { if (event.target.id === 'projectAssignModal') closeProjectAssign(); });
$('#projectAssignForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const keys = state.pendingProjectAssetKeys || [];
  const characterId = state.pendingProjectCharacterId;
  if (assetAssociationBusy || (!characterId && !keys.length)) return;
  assetAssociationBusy = true;
  try {
    const updated = await api(`/api/projects/${$('#projectAssignSelect').value}/${characterId ? 'characters' : 'assets'}`, { method: 'POST', body: characterId ? { characterId } : { keys } });
    await replaceWorkspaceProject(updated);
    closeProjectAssign();
    toast(characterId ? tr('projects.characterAssociated', { project: updated.name }) : trn('assets.projects.associated', keys.length, { project: updated.name }));
    syncAssetSelectionUi();
  } catch (error) { toast(error.message, 'err'); }
  finally { assetAssociationBusy = false; }
});

// ---------------------------------------------------------------------------
// series
// ---------------------------------------------------------------------------

function fmtSeriesStructure(s) {
  const total = (s.chapters || 0) * (s.chapterSeconds || 0);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  const totalTxt = mins
    ? tr('series.duration.minutes', { minutes: mins, seconds: secs ? ` ${secs} s` : '' })
    : tr('series.duration.seconds', { seconds: secs });
  return tr('series.structure', { chapters: trn('series.chapterCount', s.chapters || 0), seconds: s.chapterSeconds, total: totalTxt });
}

function seriesAssetThumb(key) {
  if (key.startsWith('audio/')) return `<div class="series-audio">${IC('mic')}</div>`;
  if (key.startsWith('video/')) return `<video src="${fileUrl(key)}" preload="metadata" muted></video>`;
  return `<img src="${fileUrl(key)}" loading="lazy" alt="">`;
}

$('#btnImportSeries').addEventListener('click', () => $('#seriesImportInput').click());
$('#seriesImportInput').addEventListener('change', async event => {
  const file = event.target.files[0]; event.target.value = '';
  if (!file || !confirm(tr('series.importConfirm'))) return;
  const button = $('#btnImportSeries'); button.disabled = true;
  try {
    if (file.size > 512 * 1024 * 1024) throw new Error(tr('errors.seriesTransferLarge', { size:Math.ceil(file.size / 1048576) }));
    const response = await fetch('/api/series/import', { method:'POST', headers:{ 'Content-Type':'application/zip' }, body:file });
    if (!response.ok) throw new Error(i18n.errorMessage(await response.json()));
    const snapshot = await api('/api/state');
    state.series = snapshot.series; state.characters = snapshot.characters; state.scripts = snapshot.scripts;
    state.assetLinks = snapshot.assetLinks || state.assetLinks;
    renderSeries(); renderCharacters();
    toast(tr('series.imported'));
  } catch (error) { toast(error.message, 'err'); } finally { button.disabled = false; }
});

function renderSeries() {
  sortEntities();
  renderWorkspacePinCard();
  const grid = $('#seriesGrid');
  const seriesItems = state.series.filter(item => Boolean(item.archived) === Boolean(state.seriesArchiveView));
  if (!seriesItems.length) {
    grid.innerHTML = `<div class="empty-note">${esc(tr(state.seriesArchiveView ? 'series.finishedEmpty' : 'series.empty'))}</div>`;
    return;
  }
  grid.innerHTML = '';
  for (const s of seriesItems) {
    const characters = (s.characterIds || []).map((id) => state.characters.find((c) => c.id === id)).filter((c) => c && contentIsVisible(c));
    const assetCount = (s.assetKeys || []).length;
    const card = document.createElement('div');
    card.className = 'char-card';
    card.innerHTML = `
      <div class="series-head-row">
        <div class="char-name">${esc(s.title)}</div>
        <span class="series-format">${esc(s.format)}</span>
      </div>
      <div class="hint" style="margin-bottom:8px">${esc(fmtSeriesStructure(s))}</div>
      <div class="char-desc">${esc(s.description || '')}</div>
      <div class="series-chars">${characters.length
        ? characters.map((c) => `<button type="button" class="mini-btn series-character-link" data-open-linked-character="${esc(c.id)}" title="${esc(tr('characters.viewProfile'))}">${c.photos[0] ? `<img src="${fileUrl(c.photos[0])}" alt="">` : IC('user')}<span>${esc(c.name)}</span>${nsfwBadgeHtml(c)}</button>`).join('')
        : `<span class="hint">${esc(tr('series.noCharacters'))}</span>`}</div>
      <div class="char-actions">
        <button class="mini-btn accent" data-act="view">${IC('eye')} ${esc(tr('series.viewScript'))}</button>
        ${workspacePinButtonHtml('series', s)}
        <button class="mini-btn" data-act="export">${IC('download')} ${esc(tr('series.exportZip'))}</button>
        <button class="mini-btn" data-act="finish">${IC(s.archived ? 'refresh' : 'check')} ${esc(tr(s.archived ? 'projects.reopen' : 'series.finish'))}</button>
        <button class="mini-btn" data-act="edit">${IC('edit')} ${esc(tr('common.edit'))}</button>
        <button class="mini-btn" data-act="profile">${IC('eye')} ${esc(tr('characters.viewProfile'))}</button>
        <button class="mini-btn" data-act="scripts">${IC('clapper')} ${esc(tr('series.scripts'))}${state.scripts.filter((sc) => sc.seriesId === s.id).length ? ` (${state.scripts.filter((sc) => sc.seriesId === s.id).length})` : ''}</button>
        <button class="mini-btn" data-act="assets">${IC('image')} Assets${assetCount ? ` (${assetCount})` : ''}</button>
        ${workspacePromptsButtonHtml(s, 'data-act')}
        <button class="mini-btn danger" data-act="del" title="${esc(tr('common.delete'))}">${IC('trash')}</button>
      </div>`;
    bindLinkedCharacterButtons(card);
    bindWorkspacePinButtons(card);
    card.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', async () => {
        const act = b.dataset.act;
        if (act === 'prompts') return openWorkspacePrompts('series', s.id);
        if (act === 'finish') {
          if (!s.archived && !confirm(tr('series.finishConfirm', { title:s.title }))) return;
          b.disabled = true;
          try {
            const updated = await api(`/api/series/${s.id}`, { method:'PUT', body:{ archived:!s.archived } });
            state.series = state.series.map(item => item.id === s.id ? updated : item);
            renderSeries(); renderAssetFilterOptions(); renderAssetsGrid();
          } catch (error) { toast(error.message, 'err'); } finally { b.disabled = false; }
          return;
        }
        if (act === 'export') {
          b.disabled = true;
          try {
            const response = await fetch(`/api/series/${s.id}/export`);
            if (!response.ok) throw new Error(i18n.errorMessage(await response.json()));
            const url = URL.createObjectURL(await response.blob()), anchor = document.createElement('a');
            anchor.href = url; anchor.download = `series-${s.id}.manifestador.zip`; anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } catch (error) { toast(error.message, 'err'); } finally { b.disabled = false; }
          return;
        }
        if (act === 'view') {
          const list = state.scripts.filter((sc) => sc.seriesId === s.id);
          if (!list.length) return toast(tr('series.noScripts'), 'err');
          if (list.length === 1) return openScriptView(list[0].id);
          openSeriesScripts(s.id); // varios guiones: se elige desde la lista
        }
        if (act === 'edit') openSeriesModal(s.id);
        if (act === 'scripts') openSeriesScripts(s.id);
        if (act === 'assets') openSeriesAssets(s.id);
        if (act === 'del') {
          if (!confirm(tr('series.deleteConfirm', { title: s.title }))) return;
          await api(`/api/series/${s.id}`, { method: 'DELETE' });
          state.series = state.series.filter((x) => x.id !== s.id);
          state.scripts = state.scripts.filter((sc) => sc.seriesId !== s.id);
          renderSeries();
          renderCharacters();
        }
      });
    });
    grid.appendChild(card);
  }
}

function openSeriesAssets(id) {
  const s = state.series.find((x) => x.id === id);
  if (!s) return;
  const keys = s.assetKeys || [];
  const viewable = keys.filter((key) => !key.startsWith('audio/'));
  $('#characterGalleryTitle').textContent = tr('series.assetsTitle', { title: s.title });
  $('#characterGalleryBody').innerHTML = `<section class="character-gallery-group">
    <div class="character-gallery-group-head"><h4>${esc(s.title)}</h4><span>${esc(trn('characters.assetCount', keys.length))}</span></div>
    <div class="character-gallery-grid linked-assets">${keys.length ? keys.map((key) => `
      <div class="linked-asset">${key.startsWith('audio/')
        ? `<div class="series-audio big">${IC('mic', 'ic ic-lg')}</div>`
        : `<button data-gallery-photo="${esc(key)}">${seriesAssetThumb(key)}</button>`}
      <button class="linked-remove" data-unlink="${esc(key)}" title="${esc(tr('series.removeAsset'))}">×</button></div>`).join('') : `<div class="hint">${esc(tr('series.noAssetsHint'))}</div>`}</div>
  </section>`;
  $('#characterGalleryBody').querySelectorAll('[data-gallery-photo]').forEach((button) =>
    button.addEventListener('click', () => openLightbox(button.dataset.galleryPhoto, viewable)));
  $('#characterGalleryBody').querySelectorAll('[data-unlink]').forEach((button) =>
    button.addEventListener('click', async () => {
      const updated = await api(`/api/series/${id}/assets?key=${encodeURIComponent(button.dataset.unlink)}`, { method: 'DELETE' });
      state.series[state.series.findIndex((x) => x.id === id)] = updated;
      openSeriesAssets(id);
      renderSeries();
    }));
  $('#characterGalleryModal').hidden = false;
}

function updateSeriesStructureHint() {
  $('#seriesStructureHint').textContent = fmtSeriesStructure({
    chapters: parseInt($('#seriesChapters').value, 10) || 0,
    chapterSeconds: parseInt($('#seriesChapterSeconds').value, 10) || 0
  });
}

function renderSeriesCharacterChips() {
  sortEntities();
  const wrap = $('#seriesCharacterChips');
  const visibleCharacters = state.characters.filter(contentIsVisible);
  renderCharacterSectionCount('#seriesCharactersCount', state.seriesDraftCharacterIds);
  if (!visibleCharacters.length) {
    wrap.innerHTML = `<span class="hint">${esc(tr('series.noCreatedCharacters'))}</span>`;
    return;
  }
  wrap.innerHTML = '';
  for (const c of visibleCharacters) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip series-chip' + (state.seriesDraftCharacterIds.has(c.id) ? ' active' : '');
    btn.innerHTML = `${c.photos[0] ? `<img src="${fileUrl(c.photos[0])}" alt="">` : IC('user')} ${esc(c.name)}`;
    btn.addEventListener('click', () => {
      state.seriesDraftCharacterIds.has(c.id) ? state.seriesDraftCharacterIds.delete(c.id) : state.seriesDraftCharacterIds.add(c.id);
      renderSeriesCharacterChips();
    });
    const pair = document.createElement('span');
    pair.className = 'series-character-choice';
    pair.appendChild(btn);
    const view = document.createElement('button');
    view.type = 'button'; view.className = 'mini-btn';
    view.dataset.openLinkedCharacter = c.id;
    view.innerHTML = `${IC('eye')} ${esc(tr('characters.viewProfile'))}`;
    pair.appendChild(view);
    bindLinkedCharacterButtons(pair);
    wrap.appendChild(pair);
  }
}

function renderSeriesModalAssets() {
  const s = state.editingSeriesId ? state.series.find((x) => x.id === state.editingSeriesId) : null;
  $('#seriesAssetsBlock').hidden = !s;
  if (!s) return;
  const keys = s.assetKeys || [];
  $('#seriesAssetsList').innerHTML = keys.length
    ? keys.map((key) => `<div class="series-asset">${seriesAssetThumb(key)}<button type="button" class="linked-remove" data-unlink="${esc(key)}" title="${esc(tr('series.removeAsset'))}">×</button></div>`).join('')
    : `<span class="hint">${esc(tr('series.noAssets'))}</span>`;
  $('#seriesAssetsList').querySelectorAll('[data-unlink]').forEach((button) =>
    button.addEventListener('click', async () => {
      const updated = await api(`/api/series/${s.id}/assets?key=${encodeURIComponent(button.dataset.unlink)}`, { method: 'DELETE' });
      state.series[state.series.findIndex((x) => x.id === s.id)] = updated;
      renderSeriesModalAssets();
      renderSeries();
    }));
}

function openSeriesModal(id = null) {
  const s = id ? state.series.find((x) => x.id === id) : null;
  state.editingSeriesId = s ? s.id : null;
  state.seriesDraftCharacterIds = new Set(s?.characterIds || []);
  $('#seriesCharactersSection').open = false;
  $('#seriesModalTitle').textContent = s ? tr('series.editTitle') : tr('series.new');
  $('#seriesTitle').value = s?.title || '';
  $('#seriesDescription').value = s?.description || '';
  $('#seriesFormat').value = s?.format || '9:16';
  $('#seriesChapters').value = s?.chapters || 5;
  $('#seriesChapterSeconds').value = s?.chapterSeconds || 90;
  renderSeriesCharacterChips();
  renderSeriesModalAssets();
  updateSeriesStructureHint();
  $('#seriesModal').hidden = false;
  setTimeout(() => $('#seriesTitle').focus(), 0);
}

function closeSeriesModal() {
  $('#seriesModal').hidden = true;
  state.editingSeriesId = null;
}

$('#btnNewSeries').addEventListener('click', () => openSeriesModal(null));
$('#seriesModalClose').addEventListener('click', closeSeriesModal);
$('#seriesModalCancel').addEventListener('click', closeSeriesModal);
$('#seriesModal').addEventListener('click', (e) => { if (e.target.id === 'seriesModal') closeSeriesModal(); });
$('#seriesChapters').addEventListener('input', updateSeriesStructureHint);
$('#seriesChapterSeconds').addEventListener('input', updateSeriesStructureHint);

$('#seriesForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    title: $('#seriesTitle').value.trim(),
    description: $('#seriesDescription').value.trim(),
    format: $('#seriesFormat').value,
    chapters: parseInt($('#seriesChapters').value, 10) || 1,
    chapterSeconds: parseInt($('#seriesChapterSeconds').value, 10) || 60,
    characterIds: [...state.seriesDraftCharacterIds]
  };
  if (!body.title) return;
  try {
    if (state.editingSeriesId) {
      const updated = await api(`/api/series/${state.editingSeriesId}`, { method: 'PUT', body });
      state.series[state.series.findIndex((x) => x.id === updated.id)] = updated;
      toast(tr('series.updated'));
    } else {
      const created = await api('/api/series', { method: 'POST', body });
      state.series.unshift(created);
      toast(tr('series.created', { title: created.title }));
    }
    closeSeriesModal();
    renderSeries();
    renderCharacters();
    renderAssetFilterOptions();
  } catch (err) {
    toast(err.message, 'err');
  }
});

function openCharacterSeriesAssign(characterId) {
  if (assetAssociationBusy) return toast(tr('characters.assetPicker.saving'), 'err');
  const character = state.characters.find((c) => c.id === characterId && contentIsVisible(c));
  if (!character) return;
  const series = state.series.filter((item) => contentIsVisible(item) && !item.archived);
  if (!series.length) return toast(tr('assets.series.createFirst'), 'err');
  state.pendingSeriesCharacterId = characterId;
  state.pendingSeriesAssetKey = null;
  $('#seriesAssignSelect').innerHTML = series.map((item) => `<option value="${esc(item.id)}">${esc(item.title)}</option>`).join('');
  const current = series.filter((item) => (item.characterIds || []).includes(characterId));
  if (current.length) $('#seriesAssignSelect').value = current[0].id;
  $('#seriesAssignPreview').innerHTML = `${avatarHtml(character, 'user')}<div><strong>${esc(character.name)}</strong><p class="hint">${esc(current.length ? tr('assets.series.alreadyIn', { series: current.map((item) => `“${item.title}”`).join(', ') }) : tr('series.characterLinkHint'))}</p></div>`;
  $('#seriesAssignModal').hidden = false;
}

function openSeriesAssign(keyOrKeys) {
  if (assetAssociationBusy) return toast(tr('characters.assetPicker.saving'), 'err');
  state.pendingSeriesCharacterId = null;
  const keys = [...new Set(Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys])];
  if (!keys.length) return;
  if (!state.series.some(series => !series.archived)) return toast(tr('errors.closedAssociations'), 'err');
  state.pendingSeriesAssetKey = keys;
  closeLightbox();
  const select = $('#seriesAssignSelect');
  select.innerHTML = state.series.filter(s => !s.archived).map((s) => `<option value="${s.id}">${esc(s.title)}</option>`).join('');
  if (keys.length === 1) {
    const current = state.series.filter((s) => (s.assetKeys || []).includes(keys[0]));
    if (current.some(series => !series.archived)) select.value = current.find(series => !series.archived).id;
    $('#seriesAssignPreview').innerHTML = `${seriesAssetThumb(keys[0])}<div><strong>${current.length ? tr('assets.series.alreadyIn', { series: current.map((s) => `“${esc(s.title)}”`).join(', ') }) : tr('assets.series.newLink')}</strong><div class="hint">${esc(tr('assets.series.multipleHint'))}</div></div>`;
  } else {
    $('#seriesAssignPreview').innerHTML = `<div class="series-assign-batch">${keys.slice(0, 4).map(seriesAssetThumb).join('')}${keys.length > 4 ? `<div class="series-audio">+${keys.length - 4}</div>` : ''}</div><div><strong>${esc(trn('assets.series.selected', keys.length))}</strong><div class="hint">${esc(tr('assets.series.allAssociatedHint'))}</div></div>`;
  }
  $('#seriesAssignModal').hidden = false;
}

function closeSeriesAssign() {
  $('#seriesAssignModal').hidden = true;
  state.pendingSeriesAssetKey = null;
  state.pendingSeriesCharacterId = null;
}

$('#seriesAssignClose').addEventListener('click', closeSeriesAssign);
$('#seriesAssignCancel').addEventListener('click', closeSeriesAssign);
$('#seriesAssignModal').addEventListener('click', (e) => { if (e.target.id === 'seriesAssignModal') closeSeriesAssign(); });
$('#seriesAssignForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const seriesId = $('#seriesAssignSelect').value;
  const keys = state.pendingSeriesAssetKey || [];
  const characterId = state.pendingSeriesCharacterId;
  if (assetAssociationBusy || !seriesId || (!characterId && !keys.length)) return;
  assetAssociationBusy = true;
  try {
    const target = state.series.find((x) => x.id === seriesId);
    const updated = characterId
      ? await api(`/api/series/${seriesId}`, { method: 'PUT', body: { characterIds: [...new Set([...(target?.characterIds || []), characterId])] } })
      : await api(`/api/series/${seriesId}/assets`, { method: 'POST', body: { keys } });
    state.series[state.series.findIndex((x) => x.id === updated.id)] = updated;
    closeSeriesAssign();
    toast(characterId ? tr('series.characterAssociated', { series: updated.title }) : trn('assets.series.associated', keys.length, { series: updated.title }));
    renderSeries();
    syncAssetSelectionUi();
  } catch (err) {
    toast(err.message, 'err');
  } finally {
    assetAssociationBusy = false;
  }
});

// ---------------------------------------------------------------------------
// guiones de series (escenas → planos → ítems), con assets asociados a cada plano
// ---------------------------------------------------------------------------

const SCRIPT_FORMATS = ['Vertical 9:16', 'Horizontal 16:9', 'Square 1:1'];
const SCRIPT_TIMES = ['Dawn', 'Day', 'Afternoon', 'Night'];
const SCRIPT_LENSES = ['Wide angle', 'Normal', 'Telephoto'];
const SCRIPT_SIZES = ['Extreme wide', 'Wide', 'Full', 'Medium', 'Medium close-up', 'Close-up', 'Extreme close-up', 'Insert'];

// ids provisorios del editor; el server los regenera al guardar
const tmpId = () => Math.random().toString(36).slice(2, 14);
const newScriptShot = () => ({ id: tmpId(), size: 'Medium', lens: 'Normal', camera: '', items: [], assetKeys: [] });
const newScriptScene = () => ({ id: tmpId(), intExt: 'INT', location: '', timeOfDay: 'Day', shots: [newScriptShot()] });

function moveInArray(arr, i, d) {
  const j = i + d;
  if (i < 0 || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}

function scriptShotCount(sc) {
  return (sc.scenes || []).reduce((n, scene) => n + (scene.shots || []).length, 0);
}

// --- lista de guiones de una serie (modal) ---

function openSeriesScripts(seriesId) {
  const s = state.series.find((x) => x.id === seriesId);
  if (!s) return;
  const scripts = state.scripts.filter((sc) => sc.seriesId === seriesId);
  $('#characterGalleryTitle').textContent = tr('scripts.seriesTitle', { title: s.title });
  $('#characterGalleryBody').innerHTML = `
    <div class="script-list-toolbar">
      <button class="generate-btn small" id="scriptListNew">${IC('plus')} ${esc(tr('scripts.new'))}</button>
    </div>
    ${scripts.length ? scripts.map((sc) => {
      const shots = scriptShotCount(sc);
      const assetCount = (sc.scenes || []).reduce((n, s) => n + (s.shots || []).reduce((m, sh) => m + (sh.assetKeys || []).length + (sh.audioKeys || []).length, 0), 0);
      return `<div class="script-row" data-script="${sc.id}">
        <div>
          <strong>${esc(sc.title)}</strong>
          <div class="hint">${esc(trn('scripts.sceneCount', sc.scenes.length))} · ${esc(trn('scripts.shotCount', shots))} · ${esc(sc.format)} · ${fmtDate(sc.updatedAt || sc.ts)}</div>
        </div>
        <div class="script-row-actions">
          <button class="mini-btn accent" data-sact="view">${IC('eye')} ${esc(tr('common.view'))}</button>
          <button class="mini-btn" data-sact="open">${IC('edit')} ${esc(tr('scripts.edit'))}</button>
          <button class="mini-btn" data-sact="assign">${IC('image')} ${esc(tr('storyboard.assignAssets'))}</button>
          ${assetCount ? `<a class="mini-btn" href="/api/scripts/${sc.id}/export" download title="${esc(tr('scripts.exportAssetsTitle', { count: assetCount }))}">${IC('download')} ${esc(tr('scripts.exportAssets', { count: assetCount }))}</a>` : ''}
          <button class="mini-btn danger" data-sact="del" title="${esc(tr('common.delete'))}">${IC('trash')}</button>
        </div>
      </div>`;
    }).join('') : `<div class="hint" style="margin-top:12px">${esc(tr('scripts.empty'))}</div>`}`;
  $('#scriptListNew').addEventListener('click', async () => {
    try {
      const created = await api('/api/scripts', { method: 'POST', body: { seriesId } });
      state.scripts.unshift(created);
      $('#characterGalleryModal').hidden = true;
      renderSeries();
      openScriptEditor(created.id);
    } catch (err) { toast(err.message, 'err'); }
  });
  $('#characterGalleryBody').querySelectorAll('.script-row').forEach((row) => {
    const sc = state.scripts.find((x) => x.id === row.dataset.script);
    row.querySelector('[data-sact="view"]').addEventListener('click', () => {
      $('#characterGalleryModal').hidden = true;
      openScriptView(sc.id);
    });
    row.querySelector('[data-sact="open"]').addEventListener('click', () => {
      $('#characterGalleryModal').hidden = true;
      openScriptEditor(sc.id);
    });
    row.querySelector('[data-sact="assign"]').addEventListener('click', () => {
      $('#characterGalleryModal').hidden = true;
      openStoryboard(sc.id);
    });
    row.querySelector('[data-sact="del"]').addEventListener('click', async () => {
      if (!confirm(tr('scripts.deleteConfirm', { title: sc.title }))) return;
      await api(`/api/scripts/${sc.id}`, { method: 'DELETE' });
      state.scripts = state.scripts.filter((x) => x.id !== sc.id);
      renderSeries();
      openSeriesScripts(seriesId);
    });
  });
  $('#characterGalleryModal').hidden = false;
}

// --- editor de guion (vista propia, se entra desde Series) ---

function markScriptDirty() { state.scriptDirty = true; $('#scriptDirtyBadge').hidden = false; }
function clearScriptDirty() { state.scriptDirty = false; $('#scriptDirtyBadge').hidden = true; }

function openScriptEditor(id) {
  const sc = state.scripts.find((x) => x.id === id);
  if (!sc) return;
  state.scriptEditor = structuredClone(sc);
  state.scriptBriefText = '';
  clearScriptDirty();
  $$('.nav-btn').forEach((b) => b.classList.remove('active'));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-script'));
  renderScriptEditor();
  window.scrollTo(0, 0);
}

function closeScriptEditor() {
  if (state.scriptDirty && !confirm(tr('scripts.leaveUnsavedConfirm'))) return;
  state.scriptEditor = null;
  clearScriptDirty();
  $('.nav-btn[data-view="series"]').click();
}
$('#scriptBack').addEventListener('click', closeScriptEditor);

function renderScriptEditor() {
  const ed = state.scriptEditor;
  if (!ed) return;
  const serie = state.series.find((s) => s.id === ed.seriesId);
  $('#scriptViewTitle').textContent = ed.title || tr('scripts.title');
  $('#scriptViewSeries').textContent = serie ? tr('scripts.seriesMeta', { title: serie.title, format: serie.format }) : '';
  $('#scriptEditorRoot').innerHTML = `
    <datalist id="scriptCastList"></datalist>
    <section class="script-block">
      <h3>${esc(tr('scripts.editor.dataCast'))}</h3>
      <div class="script-meta-grid">
        <label>${esc(tr('common.title'))}<input id="scMetaTitle" maxlength="140" value="${esc(ed.title)}"></label>
        <label>${esc(tr('series.editor.format'))}<select id="scMetaFormat" class="select">${SCRIPT_FORMATS.map((f) => `<option${f === ed.format ? ' selected' : ''}>${f}</option>`).join('')}</select></label>
      </div>
      <label class="script-label">${esc(tr('scripts.editor.synopsis'))}<textarea id="scMetaSummary" rows="2" maxlength="3000" placeholder="${esc(tr('scripts.editor.synopsisPlaceholder'))}">${esc(ed.summary || '')}</textarea></label>
      <div class="script-cast" id="scriptCastRows"></div>
      <button class="mini-btn" id="scCastAdd">${IC('plus')} ${esc(tr('scripts.editor.addCast'))}</button>
    </section>
    <section class="script-block">
      <h3>${esc(tr('scripts.editor.aiWriter'))}</h3>
      <p class="hint">${esc(tr('scripts.editor.aiWriterHint'))}</p>
      <label class="script-label">${esc(tr('scripts.editor.brief'))}<textarea id="scBrief" rows="4" maxlength="6000" placeholder="${esc(tr('scripts.editor.briefPlaceholder'))}">${esc(state.scriptBriefText || '')}</textarea></label>
      <button class="generate-btn small" id="scGenerate">${esc(ed.scenes.length ? tr('scripts.editor.regenerateAi') : tr('scripts.editor.generateAi'))}</button>
    </section>
    <section class="script-block">
      <h3>${esc(tr('scripts.editor.technicalScript'))}</h3>
      <div id="scriptScenes"></div>
      <button class="mini-btn" id="scAddScene">${IC('plus')} ${esc(tr('scripts.editor.addScene'))}</button>
    </section>`;
  $('#scMetaTitle').addEventListener('input', (e) => { ed.title = e.target.value; $('#scriptViewTitle').textContent = ed.title || tr('scripts.title'); markScriptDirty(); });
  $('#scMetaFormat').addEventListener('change', (e) => { ed.format = e.target.value; markScriptDirty(); });
  $('#scMetaSummary').addEventListener('input', (e) => { ed.summary = e.target.value; markScriptDirty(); });
  $('#scBrief').addEventListener('input', (e) => { state.scriptBriefText = e.target.value; });
  $('#scCastAdd').addEventListener('click', () => {
    ed.characters.push({ id: tmpId(), characterId: '', name: '', role: '' });
    markScriptDirty();
    renderScriptCast();
  });
  $('#scAddScene').addEventListener('click', () => {
    ed.scenes.push(newScriptScene());
    markScriptDirty();
    renderScriptScenes();
  });
  $('#scGenerate').addEventListener('click', generateScriptWithAI);
  renderScriptCast();
  renderScriptScenes();
}

function renderScriptCastDatalist() {
  const list = $('#scriptCastList');
  if (list) list.innerHTML = state.scriptEditor.characters.filter((ch) => ch.name.trim()).map((ch) => `<option value="${esc(ch.name)}">`).join('');
}

function renderScriptCast() {
  const ed = state.scriptEditor;
  const wrap = $('#scriptCastRows');
  wrap.innerHTML = ed.characters.length ? ed.characters.map((ch, i) => `
    <div class="script-cast-row" data-i="${i}">
      <label>${esc(tr('assets.filters.character'))}<select class="select" data-f="characterId">
        <option value="">${esc(tr('scripts.editor.unlinked'))}</option>
        ${pinnedScope('character', state.characters, ch.characterId).map((c) => `<option value="${c.id}"${c.id === ch.characterId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select></label>
      <label>${esc(tr('scripts.editor.scriptName'))}<input data-f="name" maxlength="80" value="${esc(ch.name)}" placeholder="VALENTINA"></label>
      <label>${esc(tr('scripts.editor.role'))}<input data-f="role" maxlength="160" value="${esc(ch.role || '')}" placeholder="${esc(tr('scripts.editor.rolePlaceholder'))}"></label>
      <button class="icon-btn script-row-remove" title="${esc(tr('scripts.editor.removeCast'))}">${IC('x')}</button>
    </div>`).join('') : `<p class="hint">${esc(tr('scripts.editor.noCast'))}</p>`;
  wrap.querySelectorAll('.script-cast-row').forEach((row) => {
    const ch = ed.characters[Number(row.dataset.i)];
    row.querySelector('[data-f="characterId"]').addEventListener('change', (e) => {
      ch.characterId = e.target.value;
      const linked = state.characters.find((c) => c.id === ch.characterId);
      if (linked) { ch.name = linked.name; row.querySelector('[data-f="name"]').value = linked.name; renderScriptCastDatalist(); }
      markScriptDirty();
    });
    row.querySelector('[data-f="name"]').addEventListener('input', (e) => { ch.name = e.target.value; renderScriptCastDatalist(); markScriptDirty(); });
    row.querySelector('[data-f="role"]').addEventListener('input', (e) => { ch.role = e.target.value; markScriptDirty(); });
    row.querySelector('.script-row-remove').addEventListener('click', () => {
      ed.characters.splice(Number(row.dataset.i), 1);
      markScriptDirty();
      renderScriptCast();
    });
  });
  renderScriptCastDatalist();
}

function renderScriptScenes() {
  const ed = state.scriptEditor;
  const wrap = $('#scriptScenes');
  if (!wrap) return;
  wrap.innerHTML = '';
  if (!ed.scenes.length) {
    wrap.innerHTML = `<p class="hint">${esc(tr('scripts.editor.noScenes'))}</p>`;
    return;
  }
  ed.scenes.forEach((scene, si) => wrap.appendChild(buildSceneCard(scene, si)));
}

function buildSceneCard(scene, si) {
  const ed = state.scriptEditor;
  const card = document.createElement('article');
  card.className = 'script-scene';
  card.innerHTML = `
    <header class="script-scene-head">
      <strong>${esc(tr('scripts.scene', { number: si + 1 }))}</strong>
      <div class="script-mini-actions">
        <button class="mini-btn" data-a="up"${si === 0 ? ' disabled' : ''} title="${esc(tr('scripts.editor.moveSceneUp'))}">↑</button>
        <button class="mini-btn" data-a="down"${si === ed.scenes.length - 1 ? ' disabled' : ''} title="${esc(tr('scripts.editor.moveSceneDown'))}">↓</button>
        <button class="mini-btn danger" data-a="del">${IC('trash')} ${esc(tr('common.delete'))}</button>
      </div>
    </header>
    <div class="script-slug-row">
      <label>Int / Ext<select class="select" data-f="intExt"><option${scene.intExt !== 'EXT' ? ' selected' : ''}>INT</option><option${scene.intExt === 'EXT' ? ' selected' : ''}>EXT</option></select></label>
      <label>${esc(tr('elements.location'))}<input data-f="location" maxlength="120" value="${esc(scene.location || '')}" placeholder="SUITE DEL HOTEL"></label>
      <label>${esc(tr('scripts.editor.time'))}<select class="select" data-f="timeOfDay">${SCRIPT_TIMES.map((t) => `<option${t === scene.timeOfDay ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    <div class="script-shots"></div>
    <button class="mini-btn" data-a="addshot">${IC('plus')} ${esc(tr('scripts.editor.addShot'))}</button>`;
  card.querySelector('[data-a="up"]').addEventListener('click', () => { moveInArray(ed.scenes, si, -1); markScriptDirty(); renderScriptScenes(); });
  card.querySelector('[data-a="down"]').addEventListener('click', () => { moveInArray(ed.scenes, si, 1); markScriptDirty(); renderScriptScenes(); });
  card.querySelector('[data-a="del"]').addEventListener('click', () => {
    if (!confirm(tr('scripts.editor.deleteSceneConfirm', { number: si + 1 }))) return;
    ed.scenes.splice(si, 1);
    markScriptDirty();
    renderScriptScenes();
  });
  card.querySelector('[data-a="addshot"]').addEventListener('click', () => {
    scene.shots.push(newScriptShot());
    markScriptDirty();
    renderScriptScenes();
  });
  card.querySelector('[data-f="intExt"]').addEventListener('change', (e) => { scene.intExt = e.target.value; markScriptDirty(); });
  card.querySelector('[data-f="location"]').addEventListener('input', (e) => { scene.location = e.target.value; markScriptDirty(); });
  card.querySelector('[data-f="timeOfDay"]').addEventListener('change', (e) => { scene.timeOfDay = e.target.value; markScriptDirty(); });
  const shotsWrap = card.querySelector('.script-shots');
  scene.shots.forEach((shot, hi) => shotsWrap.appendChild(buildShotCard(scene, shot, si, hi)));
  return card;
}

function buildShotCard(scene, shot, si, hi) {
  const div = document.createElement('div');
  div.className = 'script-shot';
  div.innerHTML = `
    <div class="script-shot-head">
      <strong>${esc(tr('scripts.shot', { number: `${si + 1}.${hi + 1}` }))}</strong>
      <div class="script-mini-actions">
        <button class="mini-btn" data-a="insert" title="${esc(tr('scripts.editor.insertBelowTitle'))}">${IC('plus')} ${esc(tr('scripts.editor.insertBelow'))}</button>
        <button class="mini-btn" data-a="up"${hi === 0 ? ' disabled' : ''} title="${esc(tr('scripts.editor.moveShotUp'))}">↑</button>
        <button class="mini-btn" data-a="down"${hi === scene.shots.length - 1 ? ' disabled' : ''} title="${esc(tr('scripts.editor.moveShotDown'))}">↓</button>
        <button class="mini-btn danger" data-a="del"${scene.shots.length === 1 ? ' disabled' : ''} title="${esc(tr('scripts.editor.removeShot'))}">${IC('trash')}</button>
      </div>
    </div>
    <div class="script-camera-row">
      <label>${esc(tr('scripts.editor.shotSize'))}<select class="select" data-f="size">${SCRIPT_SIZES.map((x) => `<option${x === shot.size ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>${esc(tr('scripts.editor.lens'))}<select class="select" data-f="lens">${SCRIPT_LENSES.map((x) => `<option${x === shot.lens ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>${esc(tr('scripts.editor.camera'))}<textarea data-f="camera" rows="2" maxlength="600" placeholder="${esc(tr('scripts.editor.cameraPlaceholder'))}">${esc(shot.camera || '')}</textarea></label>
    </div>
    <div class="script-items"></div>
    <div class="script-shot-foot">
      <button class="mini-btn" data-a="addaction">${IC('plus')} ${esc(tr('scripts.editor.action'))}</button>
      <button class="mini-btn" data-a="adddialogue">${IC('plus')} ${esc(tr('scripts.editor.dialogue'))}</button>
    </div>`;
  div.querySelector('[data-a="insert"]').addEventListener('click', () => {
    scene.shots.splice(hi + 1, 0, newScriptShot());
    markScriptDirty();
    renderScriptScenes();
  });
  div.querySelector('[data-a="up"]').addEventListener('click', () => { moveInArray(scene.shots, hi, -1); markScriptDirty(); renderScriptScenes(); });
  div.querySelector('[data-a="down"]').addEventListener('click', () => { moveInArray(scene.shots, hi, 1); markScriptDirty(); renderScriptScenes(); });
  div.querySelector('[data-a="del"]').addEventListener('click', () => {
    scene.shots.splice(hi, 1);
    markScriptDirty();
    renderScriptScenes();
  });
  div.querySelector('[data-f="size"]').addEventListener('change', (e) => { shot.size = e.target.value; markScriptDirty(); });
  div.querySelector('[data-f="lens"]').addEventListener('change', (e) => { shot.lens = e.target.value; markScriptDirty(); });
  div.querySelector('[data-f="camera"]').addEventListener('input', (e) => { shot.camera = e.target.value; markScriptDirty(); });
  div.querySelector('[data-a="addaction"]').addEventListener('click', () => {
    shot.items.push({ id: tmpId(), kind: 'action', character: '', text: '' });
    markScriptDirty();
    renderScriptScenes();
  });
  div.querySelector('[data-a="adddialogue"]').addEventListener('click', () => {
    shot.items.push({ id: tmpId(), kind: 'dialogue', character: '', text: '' });
    markScriptDirty();
    renderScriptScenes();
  });
  const itemsWrap = div.querySelector('.script-items');
  shot.items.forEach((item, ii) => itemsWrap.appendChild(buildItemRow(shot, item, ii)));
  return div;
}

function buildItemRow(shot, item, ii) {
  const row = document.createElement('div');
  row.className = `script-item ${item.kind}`;
  if (item.kind === 'dialogue') {
    row.innerHTML = `
      <label>${esc(tr('assets.filters.character'))}<input data-f="character" maxlength="80" list="scriptCastList" value="${esc(item.character || '')}" placeholder="VALENTINA"></label>
      <label>${esc(tr('scripts.editor.line'))}<input data-f="text" maxlength="500" value="${esc(item.text || '')}" placeholder="${esc(tr('scripts.editor.linePlaceholder'))}"></label>
      <button class="icon-btn script-row-remove" title="${esc(tr('scripts.editor.removeDialogue'))}">${IC('x')}</button>`;
    row.querySelector('[data-f="character"]').addEventListener('input', (e) => { item.character = e.target.value; markScriptDirty(); });
  } else {
    row.innerHTML = `
      <label>${esc(tr('scripts.editor.action'))}<textarea data-f="text" rows="2" maxlength="1500" placeholder="${esc(tr('scripts.editor.actionPlaceholder'))}">${esc(item.text || '')}</textarea></label>
      <button class="icon-btn script-row-remove" title="${esc(tr('scripts.editor.removeAction'))}">${IC('x')}</button>`;
  }
  row.querySelector('[data-f="text"]').addEventListener('input', (e) => { item.text = e.target.value; markScriptDirty(); });
  row.querySelector('.script-row-remove').addEventListener('click', () => {
    shot.items.splice(ii, 1);
    markScriptDirty();
    renderScriptScenes();
  });
  return row;
}

async function saveScript() {
  const ed = state.scriptEditor;
  if (!ed) return false;
  try {
    const updated = await api(`/api/scripts/${ed.id}`, { method: 'PUT', body: {
      title: ed.title, summary: ed.summary, format: ed.format,
      characters: ed.characters, scenes: ed.scenes
    } });
    state.scripts[state.scripts.findIndex((x) => x.id === updated.id)] = updated;
    state.scriptEditor = structuredClone(updated);
    clearScriptDirty();
    renderScriptEditor();
    toast(tr('scripts.saved'));
    return true;
  } catch (err) {
    toast(err.message, 'err');
    return false;
  }
}
$('#btnSaveScript').addEventListener('click', saveScript);

async function generateScriptWithAI() {
  const ed = state.scriptEditor;
  if (!ed) return;
  const brief = $('#scBrief').value.trim();
  if (!brief) return toast(tr('scripts.editor.briefRequired'), 'err');
  if (ed.scenes.length && !confirm(tr('scripts.editor.replaceScenesConfirm'))) return;
  const btn = $('#scGenerate');
  btn.disabled = true;
  btn.textContent = tr('scripts.editor.writing');
  try {
    if (state.scriptDirty && !(await saveScript())) throw new Error(tr('scripts.editor.saveBeforeGenerateFailed'));
    const updated = await api(`/api/scripts/${state.scriptEditor.id}/generate`, { method: 'POST', body: { brief } });
    state.scripts[state.scripts.findIndex((x) => x.id === updated.id)] = updated;
    state.scriptEditor = structuredClone(updated);
    clearScriptDirty();
    renderScriptEditor();
    toast(tr('scripts.editor.generated', {
      scenes: trn('scripts.sceneCount', updated.scenes.length),
      shots: trn('scripts.shotCount', scriptShotCount(updated))
    }));
  } catch (err) {
    toast(err.message, 'err');
    renderScriptEditor();
  }
}

// --- asignación de assets: otra área del pipeline, con el guion solo lectura ---

function openStoryboard(id) {
  const sc = state.scripts.find((x) => x.id === id);
  if (!sc) return;
  state.storyboardScript = structuredClone(sc);
  $$('.nav-btn').forEach((b) => b.classList.remove('active'));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-storyboard'));
  renderStoryboard();
  window.scrollTo(0, 0);
}
$('#storyboardBack').addEventListener('click', () => {
  state.storyboardScript = null;
  $('.nav-btn[data-view="series"]').click();
});

function sbItemLine(item) {
  return item.kind === 'dialogue'
    ? `<div class="sb-dialogue"><strong>${esc(item.character || '¿?')}</strong>${esc(item.text)}</div>`
    : `<div class="sb-action">${esc(item.text)}</div>`;
}

// chip de audio reproducible (storyboard y Ver guion)
function sbAudioName(key) {
  return decodeURIComponent(key.split('/').pop() || key).replace(/\.[^.]+$/, '');
}
function audioChipHtml(key) {
  return `<button class="sb-audio-chip" data-audiokey="${esc(key)}" title="${esc(key)}">${IC('play')} ${esc(sbAudioName(key))}<span class="audio-dur" data-durkey="${esc(key)}"></span></button>`;
}

// duración de un audio, leída en el cliente (con caché) y rellenada donde
// aparezca un <span class="audio-dur" data-durkey="...">
const audioDurCache = new Map();
function fmtDuration(sec) {
  if (!isFinite(sec) || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function fillAudioDurations(root = document) {
  root.querySelectorAll('[data-durkey]').forEach((el) => {
    if (el.dataset.filled) return;
    const key = el.dataset.durkey;
    if (audioDurCache.has(key)) { el.textContent = audioDurCache.get(key); el.dataset.filled = '1'; return; }
    const a = new Audio();
    a.preload = 'metadata';
    let done = false;
    const finalize = () => {
      if (done || !isFinite(a.duration) || a.duration <= 0) return;
      done = true;
      const d = fmtDuration(a.duration);
      audioDurCache.set(key, d);
      el.textContent = d;
      el.dataset.filled = '1';
      a.removeAttribute('src');
    };
    a.addEventListener('loadedmetadata', () => {
      // muchos mp3 (VBR sin header) reportan duración Infinity hasta que se
      // busca hasta el final; ese seek fuerza al navegador a calcularla
      if (isFinite(a.duration) && a.duration > 0) finalize();
      else { try { a.currentTime = 1e101; } catch { /* seek no soportado */ } }
    });
    a.addEventListener('durationchange', finalize);
    a.addEventListener('error', () => { el.dataset.filled = '1'; });
    a.src = fileUrl(key);
  });
}
let sbAudioEl = null;
function playAudioChip(btn) {
  const key = btn.dataset.audiokey;
  const wasThis = sbAudioEl && sbAudioEl.dataset?.key === key && !sbAudioEl.paused;
  if (sbAudioEl) { sbAudioEl.pause(); sbAudioEl = null; }
  document.querySelectorAll('.sb-audio-chip.playing').forEach((c) => c.classList.remove('playing'));
  if (wasThis) return;
  sbAudioEl = new Audio(fileUrl(key));
  sbAudioEl.dataset.key = key;
  sbAudioEl.play().catch(() => {});
  btn.classList.add('playing');
  sbAudioEl.onended = () => btn.classList.remove('playing');
}

// bloque colapsable del prompt asignado a un plano — se usa en el storyboard
// y en "Ver guion"; arranca cerrado para no alargar la lectura del guion
function sbPromptView(shot) {
  if (!shot.prompt) return '';
  return `<details class="sb-prompt-view">
    <summary>${esc(tr('storyboard.promptUsed'))}${shot.promptTitle ? `: <strong>${esc(shot.promptTitle)}</strong>` : ''}</summary>
    <pre>${esc(shot.prompt)}</pre>
  </details>`;
}

function renderStoryboard() {
  const sb = state.storyboardScript;
  if (!sb) return;
  const serie = state.series.find((s) => s.id === sb.seriesId);
  $('#storyboardTitle').textContent = tr('storyboard.titleForScript', { title: sb.title });
  $('#storyboardSeries').textContent = serie ? tr('storyboard.seriesMeta', { title: serie.title, format: sb.format }) : '';
  const root = $('#storyboardRoot');
  if (!sb.scenes.length) {
    root.innerHTML = `<p class="hint">${esc(tr('storyboard.noScenes'))}</p>`;
    return;
  }
  root.innerHTML = sb.scenes.map((scene, si) => `
    <article class="sb-scene">
      <div class="sb-scene-head">
        <h4>${esc(tr('scripts.scene', { number: si + 1 }))}</h4>
        <span class="sb-slug">${esc(`${scene.intExt}. ${(scene.location || '').toUpperCase()} — ${scene.timeOfDay}`)}</span>
      </div>
      ${scene.shots.map((shot, hi) => `
        <div class="sb-shot">
          <div class="sb-shot-head">
            <div><strong>${esc(tr('scripts.shot', { number: `${si + 1}.${hi + 1}` }))}</strong> <span class="sb-shot-specs">· ${esc(shot.size)} · ${esc(shot.lens)}</span></div>
            <button class="mini-btn" data-sb="${si}:${hi}">${IC('image')} ${esc(tr('storyboard.assignAssets'))}${(shot.assetKeys || []).length ? ` (${shot.assetKeys.length})` : ''}</button>
          </div>
          ${shot.camera ? `<div class="sb-camera">${esc(shot.camera)}</div>` : ''}
          ${shot.items.length ? `<div class="sb-items">${shot.items.map(sbItemLine).join('')}</div>` : ''}
          <div class="sb-assets" data-sbstrip="${si}:${hi}">${(shot.assetKeys || []).map((k) => `<button class="script-asset-thumb" data-k="${esc(k)}" title="${esc(k)}">${seriesAssetThumb(k)}</button>`).join('')}</div>
          <div class="sb-audio-row">
            <button class="mini-btn" data-sbaudio="${si}:${hi}">${IC('mic')} ${esc(tr('storyboard.assignAudio'))}${(shot.audioKeys || []).length ? ` (${shot.audioKeys.length})` : ''}</button>
            <div class="sb-audios" data-sbaudiostrip="${si}:${hi}">${(shot.audioKeys || []).map(audioChipHtml).join('')}</div>
          </div>
          <div class="sb-prompt">
            <div class="sb-prompt-head"><span>${esc(tr('storyboard.shotPrompt'))}</span><div class="sb-prompt-actions">
              ${shot.prompt ? `<button class="mini-btn" data-sbcopy="${si}:${hi}">${IC('copy')} ${esc(tr('assets.info.copy'))}</button><button class="mini-btn danger" data-sbclearprompt="${si}:${hi}">${esc(tr('common.remove'))}</button>` : ''}
              <button class="mini-btn" data-sbpickprompt="${si}:${hi}">${IC('book')} ${esc(tr('storyboard.chooseFromPrompts'))}</button>
            </div></div>
            ${shot.prompt ? sbPromptView(shot) : `<span class="hint">${esc(tr('storyboard.noPrompt'))}</span>`}
          </div>
        </div>`).join('')}
    </article>`).join('');
  root.querySelectorAll('[data-sb]').forEach((b) => b.addEventListener('click', () => {
    const [si, hi] = b.dataset.sb.split(':').map(Number);
    openShotAssets(si, hi);
  }));
  root.querySelectorAll('.script-asset-thumb').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.k;
    const [si, hi] = b.closest('[data-sbstrip]').dataset.sbstrip.split(':').map(Number);
    const keys = (sb.scenes[si].shots[hi].assetKeys || []).filter((x) => !x.startsWith('audio/'));
    if (!key.startsWith('audio/')) openLightbox(key, keys);
  }));
  root.querySelectorAll('[data-sbaudio]').forEach((b) => b.addEventListener('click', () => {
    const [si, hi] = b.dataset.sbaudio.split(':').map(Number);
    openShotAssets(si, hi, 'audioKeys');
  }));
  root.querySelectorAll('[data-audiokey]').forEach((b) => b.addEventListener('click', () => playAudioChip(b)));
  root.querySelectorAll('[data-sbpickprompt]').forEach((b) => b.addEventListener('click', () => {
    const [si, hi] = b.dataset.sbpickprompt.split(':').map(Number);
    openShotPromptPicker(si, hi);
  }));
  root.querySelectorAll('[data-sbclearprompt]').forEach((b) => b.addEventListener('click', async () => {
    const [si, hi] = b.dataset.sbclearprompt.split(':').map(Number);
    const shot = sb.scenes[si].shots[hi];
    shot.prompt = ''; shot.promptId = ''; shot.promptTitle = '';
    await saveStoryboard(tr('storyboard.promptRemoved'));
    renderStoryboard();
  }));
  root.querySelectorAll('[data-sbcopy]').forEach((b) => b.addEventListener('click', () => {
    const [si, hi] = b.dataset.sbcopy.split(':').map(Number);
    copyPrompt(sb.scenes[si].shots[hi].prompt || '');
  }));
  fillAudioDurations(root);
}

// --- Ver guion: lectura completa (guion + prompts + assets por plano) ---

function openScriptView(id) {
  const sc = state.scripts.find((x) => x.id === id);
  if (!sc) return;
  state.scriptViewId = id;
  $$('.nav-btn').forEach((b) => b.classList.remove('active'));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-scriptview'));
  renderScriptView();
  window.scrollTo(0, 0);
}
$('#scriptViewBack').addEventListener('click', () => {
  state.scriptViewId = null;
  $('.nav-btn[data-view="series"]').click();
});

function renderScriptView() {
  const sc = state.scripts.find((x) => x.id === state.scriptViewId);
  if (!sc) return;
  const serie = state.series.find((s) => s.id === sc.seriesId);
  const shots = scriptShotCount(sc);
  $('#scriptViewTitle').textContent = sc.title;
  $('#scriptViewMeta').textContent = tr('scripts.viewMeta', {
    series: serie ? tr('scripts.viewSeriesPrefix', { title: serie.title }) : '',
    format: sc.format,
    scenes: trn('scripts.sceneCount', sc.scenes.length),
    shots: trn('scripts.shotCount', shots)
  });
  const root = $('#scriptViewRoot');
  const cast = sc.characters || [];
  root.innerHTML = `
    ${sc.summary ? `<p class="vg-summary">${esc(sc.summary)}</p>` : ''}
    ${cast.length ? `<div class="vg-cast">${cast.map((ch) => {
      const linked = state.characters.find((x) => x.id === ch.characterId);
      return `<span class="chip vg-cast-chip">${linked?.photos[0] ? `<img src="${fileUrl(linked.photos[0])}" alt="">` : ''}${esc(ch.name)}${ch.role ? ` <em>— ${esc(ch.role)}</em>` : ''}</span>`;
    }).join('')}</div>` : ''}
    ${sc.scenes.length ? sc.scenes.map((scene, si) => `
      <article class="sb-scene">
        <div class="sb-scene-head">
          <h4>${esc(tr('scripts.scene', { number: si + 1 }))}</h4>
          <span class="sb-slug">${esc(`${scene.intExt}. ${(scene.location || '').toUpperCase()} — ${scene.timeOfDay}`)}</span>
        </div>
        ${scene.shots.map((shot, hi) => `
          <div class="sb-shot">
            <div class="sb-shot-head"><div><strong>${esc(tr('scripts.shot', { number: `${si + 1}.${hi + 1}` }))}</strong> <span class="sb-shot-specs">· ${esc(shot.size)} · ${esc(shot.lens)}</span></div></div>
            ${shot.camera ? `<div class="sb-camera">${esc(shot.camera)}</div>` : ''}
            ${shot.items.length ? `<div class="sb-items">${shot.items.map(sbItemLine).join('')}</div>` : ''}
            ${sbPromptView(shot)}
            ${(shot.assetKeys || []).length ? `<div class="sb-assets" data-vgstrip="${si}:${hi}">${shot.assetKeys.map((k) =>
              `<button class="script-asset-thumb" data-k="${esc(k)}" title="${esc(k)}">${seriesAssetThumb(k)}</button>`).join('')}</div>` : ''}
            ${(shot.audioKeys || []).length ? `<div class="sb-audios">${IC('mic')} ${shot.audioKeys.map(audioChipHtml).join('')}</div>` : ''}
          </div>`).join('')}
      </article>`).join('') : `<p class="hint">${esc(tr('scripts.noScenes'))}</p>`}`;
  root.querySelectorAll('.script-asset-thumb').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.k;
    const [si, hi] = b.closest('[data-vgstrip]').dataset.vgstrip.split(':').map(Number);
    const keys = (sc.scenes[si].shots[hi].assetKeys || []).filter((x) => !x.startsWith('audio/'));
    if (!key.startsWith('audio/')) openLightbox(key, keys);
  }));
  root.querySelectorAll('[data-audiokey]').forEach((b) => b.addEventListener('click', () => playAudioChip(b)));
  fillAudioDurations(root);
}

// --- picker de prompts de la biblioteca para un plano ---

function openShotPromptPicker(si, hi) {
  if (!state.prompts.length) return toast(tr('storyboard.noSavedPrompts'), 'err');
  state.shotPromptTarget = { si, hi };
  $('#shotPromptTitle').textContent = tr('storyboard.promptForShot', { number: `${si + 1}.${hi + 1}` });
  $('#shotPromptSearch').value = '';
  const cats = promptCategories();
  $('#shotPromptCategory').innerHTML = `<option value="">${esc(tr('categories.all'))}</option>`
    + cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  renderShotPromptList();
  $('#shotPromptModal').hidden = false;
  setTimeout(() => $('#shotPromptSearch').focus(), 0);
}

function renderShotPromptList() {
  const query = $('#shotPromptSearch').value.trim().toLowerCase();
  const cat = $('#shotPromptCategory').value;
  const items = state.prompts.filter((p) => !isLoraPrompt(p) && (!cat || (p.category || 'General') === cat)
    && (!query || `${p.title} ${p.text} ${p.category || ''}`.toLowerCase().includes(query)));
  $('#shotPromptList').innerHTML = items.length ? items.map((p) => `
    <button class="shot-prompt-row" data-p="${p.id}">
      <div><strong>${esc(p.title)}</strong><span>${esc(p.category || 'General')}</span>${p.mode === 'video' ? IC('film') : p.mode === 'audio' ? IC('mic') : IC('image')}</div>
      <div class="shot-prompt-text">${esc(p.text)}</div>
    </button>`).join('') : `<div class="hint">${esc(tr('prompts.noMatch'))}</div>`;
  $('#shotPromptList').querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', async () => {
    const pr = state.prompts.find((x) => x.id === b.dataset.p);
    const target = state.shotPromptTarget;
    const shot = state.storyboardScript?.scenes[target?.si]?.shots[target?.hi];
    if (!pr || !shot) return;
    shot.prompt = pr.text;
    shot.promptId = pr.id;
    shot.promptTitle = pr.title;
    closeShotPromptPicker();
    await saveStoryboard(tr('storyboard.promptAssigned', { title: pr.title }));
    renderStoryboard();
  }));
}

$('#shotPromptSearch').addEventListener('input', renderShotPromptList);
$('#shotPromptCategory').addEventListener('change', renderShotPromptList);
function closeShotPromptPicker() {
  $('#shotPromptModal').hidden = true;
  state.shotPromptTarget = null;
}
$('#shotPromptClose').addEventListener('click', closeShotPromptPicker);
$('#shotPromptModal').addEventListener('click', (e) => { if (e.target.id === 'shotPromptModal') closeShotPromptPicker(); });

async function saveStoryboard(message) {
  const sb = state.storyboardScript;
  if (!sb) return;
  try {
    const updated = await api(`/api/scripts/${sb.id}`, { method: 'PUT', body: { scenes: sb.scenes } });
    state.scripts[state.scripts.findIndex((x) => x.id === updated.id)] = updated;
    state.storyboardScript = structuredClone(updated);
    if (message) toast(message);
  } catch (err) {
    toast(err.message, 'err');
  }
}

// el plano se identifica por índice (los ids se regeneran al guardar)
function currentShotAssetsShot() {
  const sb = state.storyboardScript;
  const target = state.shotAssetsTarget;
  if (!sb || !target) return null;
  return sb.scenes[target.si]?.shots[target.hi] || null;
}

// field: 'assetKeys' (imágenes y video) o 'audioKeys' (audio, espacio separado)
async function openShotAssets(si, hi, field = 'assetKeys') {
  const sb = state.storyboardScript;
  const shot = sb?.scenes[si]?.shots[hi];
  if (!shot) return;
  const audioMode = field === 'audioKeys';
  state.shotAssetsTarget = { si, hi };
  state.shotAssetsField = field;
  state.shotAssetsZone = audioMode ? 'audio' : 'series';
  const zonesEmpty = !state.assets.generated.length && !state.assets.uploads.length
    && !state.assets.video.length && !state.assets.audio.length;
  if (zonesEmpty) {
    try { state.assets = await api('/api/assets'); } catch { /* sin assets no bloqueamos el modal */ }
  }
  // solo se muestran las pestañas que corresponden al tipo
  $$('#shotAssetsTabs .tab').forEach((t) => {
    const z = t.dataset.szone;
    t.hidden = !(z === 'series' || (audioMode ? z === 'audio' : z !== 'audio'));
  });
  $('#shotAssetsTitle').textContent = tr(audioMode ? 'storyboard.audioForShot' : 'storyboard.assetsForShot', { number: `${si + 1}.${hi + 1}` });
  renderShotAssetsGrid();
  $('#shotAssetsModal').hidden = false;
}

function renderShotAssetsGrid() {
  const shot = currentShotAssetsShot();
  if (!shot) return;
  const field = state.shotAssetsField || 'assetKeys';
  const audioMode = field === 'audioKeys';
  $$('#shotAssetsTabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.szone === state.shotAssetsZone));
  const serie = state.series.find((s) => s.id === state.storyboardScript.seriesId);
  const isAudio = (k) => k.startsWith('audio/');
  let keys = state.shotAssetsZone === 'series'
    ? (serie?.assetKeys || []).filter((k) => audioMode ? isAudio(k) : !isAudio(k))
    : (state.assets[state.shotAssetsZone] || []).map((a) => a.key);
  const selected = shot[field] || [];
  $('#shotAssetsGrid').className = audioMode ? 'shot-audio-list' : 'shot-assets-grid';
  $('#shotAssetsGrid').innerHTML = keys.length ? keys.map((k) => audioMode
    ? `<div class="shot-audio-cell${selected.includes(k) ? ' selected' : ''}" data-k="${esc(k)}" title="${esc(k)}">
        <button class="shot-audio-play" data-audiokey="${esc(k)}" title="${esc(tr('storyboard.play'))}">${IC('play')}</button>
        <span class="shot-audio-cell-name">${esc(sbAudioName(k))}</span>
        <span class="audio-dur shot-audio-cell-dur" data-durkey="${esc(k)}"></span>
        <span class="shot-audio-cell-check">${selected.includes(k) ? IC('check') : ''}</span>
      </div>`
    : `<button class="shot-asset-cell${selected.includes(k) ? ' selected' : ''}" data-k="${esc(k)}" title="${esc(k)}">
        ${seriesAssetThumb(k)}${selected.includes(k) ? `<span class="shot-asset-check">${IC('check')}</span>` : ''}
      </button>`).join('')
    : `<div class="hint">${state.shotAssetsZone === 'series'
      ? esc(tr(audioMode ? 'storyboard.seriesNoAudio' : 'storyboard.seriesNoAssets'))
      : esc(tr('storyboard.noAudioZone'))}</div>`;
  $('#shotAssetsGrid').querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    shot[field] = shot[field] || [];
    shot[field] = shot[field].includes(k) ? shot[field].filter((x) => x !== k) : [...shot[field], k];
    renderShotAssetsGrid();
  }));
  // el play no debe alternar la selección de la celda
  $('#shotAssetsGrid').querySelectorAll('.shot-audio-play').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    playAudioChip(b);
  }));
  fillAudioDurations($('#shotAssetsGrid'));
}

$$('#shotAssetsTabs .tab').forEach((t) => t.addEventListener('click', () => {
  state.shotAssetsZone = t.dataset.szone;
  renderShotAssetsGrid();
}));

// al cerrar el modal se guarda solo la asignación (el guion no se toca acá)
async function closeShotAssets() {
  $('#shotAssetsModal').hidden = true;
  state.shotAssetsTarget = null;
  if (!state.storyboardScript) return;
  await saveStoryboard(tr('storyboard.assignmentSaved'));
  renderStoryboard();
}
$('#shotAssetsClose').addEventListener('click', closeShotAssets);
$('#shotAssetsDone').addEventListener('click', closeShotAssets);
$('#shotAssetsModal').addEventListener('click', (e) => { if (e.target.id === 'shotAssetsModal') closeShotAssets(); });

// ---------------------------------------------------------------------------
// personajes
// ---------------------------------------------------------------------------

$('#characterFilterSearch').addEventListener('input', renderCharacters);
let characterStatusFilter = 'all';
$('#characterStatusFilters').addEventListener('click',event=>{
  const button=event.target.closest('[data-character-status]');if(!button)return;
  characterStatusFilter=button.dataset.characterStatus;
  $$('#characterStatusFilters button').forEach(node=>node.classList.toggle('active',node===button));
  renderCharacters();
});

function renderCharacters() {
  sortEntities();
  renderCharacterGroupFilters({ openOnly: characterStatusFilter === 'active' });
  const grid = $('#charsGrid');
  if (!state.characters.length) {
    grid.innerHTML = `<div class="empty-note">${esc(tr('characters.empty'))}</div>`;
    return;
  }
  const search = normalizedAssetFilterText($('#characterFilterSearch').value);
  const activeIds = new Set([...state.series,...state.workspaceProjects].filter(item=>!item.archived).flatMap(item=>item.characterIds||[]));
  const characters = state.characters.filter(c => contentIsVisible(c)
    && (characterStatusFilter === 'retired' ? c.retired === true : !c.retired && (characterStatusFilter !== 'active' || activeIds.has(c.id)))
    && characterInGroupFilters(c)
    && (!search || normalizedAssetFilterText(c.name).includes(search)));
  if (!characters.length) {
    grid.innerHTML = `<div class="empty-note">${esc(tr('characters.searchEmpty'))}</div>`;
    return;
  }
  grid.innerHTML = '';
  for (const c of characters) {
    const card = document.createElement('div');
    card.className = 'char-card';
    const avatar = avatarHtml(c, 'user');
    const minis = c.photos.slice(1, 5).map((p) => `<img src="${fileUrl(p)}" alt="">`).join('')
      + (c.photos.length > 5 ? `<div class="more">+${c.photos.length - 5}</div>` : '');
    const linkedCount = state.assetLinks.filter((link) => link.characterId === c.id).length;
    const inSeries = state.series.filter((s) => (s.characterIds || []).includes(c.id));
    card.innerHTML = `
      <div class="char-top">${avatar}<div>
        <div class="char-name">${esc(c.name)}${nsfwBadgeHtml(c)}</div>
        <div class="char-voice">${c.voiceName ? IC('mic') + ' ' + esc(c.voiceName) : `<span style="color:#6f5f8d">${esc(tr('characters.noVoice'))}</span>`}</div>
      </div></div>
      <div class="char-desc">${esc(c.description || '')}</div>
      ${(c.variants || []).length ? `<div class="hint" style="margin-bottom:8px">${esc(trn('characters.outfitVariants', c.variants.length))}</div>` : ''}
      ${inSeries.length ? `<div class="char-series">${IC('layers')} ${inSeries.map((s) => esc(s.title)).join(' · ')}</div>` : ''}
      <div class="char-photos-mini">${minis}</div>
      <div class="char-actions">
        <button class="mini-btn" data-act="use">${IC('link')} ${esc(tr('characters.usePhotos'))}</button>
        <button class="mini-btn" data-act="edit">${IC('edit')} ${esc(tr('common.edit'))}</button>
        <button class="mini-btn" data-act="variants">${esc(tr('characters.variants'))}</button>
        <button class="mini-btn" data-act="gallery">${IC('eye')} ${esc(tr('characters.viewPhotos'))}</button>
        <button class="mini-btn" data-act="assets">${IC('image')} Assets${linkedCount ? ` (${linkedCount})` : ''}</button>
        ${pinnedWorkspace() ? pinnedOwnerButtonHtml('character', c.id, 'data-act') : `<button class="mini-btn" data-act="project">${IC('folder')} ${esc(tr('common.associateProject'))}</button>
        <button class="mini-btn" data-act="series">${IC('layers')} ${esc(tr('common.associateSeries'))}</button>`}
        <button class="mini-btn" data-act="retirement">${IC(c.retired ? 'refresh' : 'folder')} ${esc(tr(c.retired ? 'characters.restoreRetired' : 'characters.retire'))}</button>
        <a class="mini-btn" href="/api/characters/${c.id}/export" download>${IC('download')} ${esc(tr('characters.export'))}</a>
        <button class="mini-btn danger" data-act="del" title="${esc(tr('common.delete'))}">${IC('trash')}</button>
      </div>`;
    card.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', async () => {
        const act = b.dataset.act;
        if(act === 'retirement') {
          if(!c.retired && !confirm(tr('characters.retireConfirm',{name:c.name})))return;
          b.disabled=true;
          try {
            const updated=await api(`/api/characters/${c.id}/retirement`,{method:'PUT',body:{retired:!c.retired}});
            state.characters=state.characters.map(item=>item.id===c.id?updated:item);
            renderCharacters();
          } catch(error){toast(error.message,'err');} finally {b.disabled=false;}
          return;
        }
        if (act === 'pinned') assignOwnerToPinned('character', c.id);
        if (act === 'use') {
          setMode('image');
          for (const p of c.photos) addRef(p, false);
          goToCreate();
          toast(tr('characters.photosAdded', { name: c.name }));
        }
        if (act === 'edit') openCharModal(c.id);
        if (act === 'profile') openCharacterProfile(c.id);
        if (act === 'variants') openCharModal(c.id);
        if (act === 'gallery') openCharacterGallery(c.id);
        if (act === 'assets') openCharacterAssets(c.id);
        if (act === 'project') openCharacterProjectAssign(c.id);
        if (act === 'series') openCharacterSeriesAssign(c.id);
        if (act === 'del') {
          if (!confirm(tr('characters.deleteConfirm', { name: c.name }))) return;
          await api(`/api/characters/${c.id}`, { method: 'DELETE' });
          state.characters = state.characters.filter((x) => x.id !== c.id);
          state.workspaceProjects.forEach((project) => { project.characterIds = (project.characterIds || []).filter((id) => id !== c.id); });
          state.series.forEach((s) => { s.characterIds = (s.characterIds || []).filter((cid) => cid !== c.id); });
          renderCharacters();
        }
      });
    });
    grid.appendChild(card);
  }
}

let characterGalleryRequest = 0;

async function openCharacterGallery(id) {
  const c = state.characters.find((x) => x.id === id);
  if (!c) return;
  const request = ++characterGalleryRequest;
  $('#characterGalleryTitle').textContent = c.name;
  $('#characterGalleryBody').innerHTML = `<p class="hint">${esc(tr('characters.galleryLoading'))}</p>`;
  $('#characterGalleryModal').hidden = false;
  try {
  const { groups } = await api(`/api/characters/${id}/gallery`, { task: false });
  if (request !== characterGalleryRequest || $('#characterGalleryModal').hidden) return;
  $('#characterGalleryBody').innerHTML = groups.map((group) => `
    <section class="character-gallery-group">
      <div class="character-gallery-group-head"><h4>${esc(group.id === null ? tr('picker.original') : group.name)}</h4><span>${esc(trn('characters.photoCount', group.photos.length))}</span></div>
      ${group.description ? `<p>${esc(group.description)}</p>` : ''}
      <div class="character-gallery-grid">${group.photos.length
        ? group.photos.map((photo) => `<button data-gallery-photo="${esc(photo.key)}"><img src="${fileUrl(photo.key)}" loading="lazy" alt="">${photo.groups.length > 1 ? `<span class="gallery-photo-memberships">${photo.groups.map((owner) => esc(owner.id === null ? tr('picker.original') : owner.name)).join(' · ')}</span>` : ''}</button>`).join('')
        : `<div class="hint">${esc(tr('characters.noVariantPhotos'))}</div>`}</div>
    </section>`).join('');
  $('#characterGalleryBody').querySelectorAll('[data-gallery-photo]').forEach((button) => {
    button.addEventListener('click', () => openLightbox(button.dataset.galleryPhoto, groups.flatMap((group) => group.photos.map((photo) => photo.key))));
  });
  } catch (error) {
    if (request === characterGalleryRequest && !$('#characterGalleryModal').hidden) $('#characterGalleryBody').innerHTML = `<p class="hint">${esc(error.message)}</p>`;
  }
}

function openCharacterAssets(id) {
  ++characterGalleryRequest;
  const c = state.characters.find((x) => x.id === id);
  if (!c) return;
  $('#characterGalleryTitle').textContent = tr('characters.associatedAssetsTitle', { name: c.name });
  const groups = [
    { id: null, name: tr('picker.original') },
    ...(c.variants || []).map((v) => ({ id: v.id, name: v.name }))
  ];
  const links = state.assetLinks.filter((link) => link.characterId === id);
  $('#characterGalleryBody').innerHTML = groups.map((group) => {
    const items = links.filter((link) => (link.variantId || null) === group.id);
    return `<section class="character-gallery-group">
      <div class="character-gallery-group-head"><h4>${esc(group.name)}</h4><span>${esc(trn('characters.assetCount', items.length))}</span></div>
      <div class="character-gallery-grid linked-assets">${items.length ? items.map((link) => `
        <div class="linked-asset"><button data-gallery-photo="${esc(link.key)}"><img src="${fileUrl(link.key)}" loading="lazy" alt=""></button><button class="linked-remove" data-unlink="${esc(link.key)}" title="${esc(tr('characters.removeAssociation'))}">×</button></div>`).join('') : `<div class="hint">${esc(tr('characters.noAssociatedAssets'))}</div>`}</div>
    </section>`;
  }).join('');
  $('#characterGalleryBody').querySelectorAll('[data-gallery-photo]').forEach((button) => button.addEventListener('click', () => openLightbox(button.dataset.galleryPhoto, links.map((link) => link.key))));
  $('#characterGalleryBody').querySelectorAll('[data-unlink]').forEach((button) => button.addEventListener('click', async () => {
    const result = await api(`/api/asset-links?key=${encodeURIComponent(button.dataset.unlink)}`, { method: 'DELETE' });
    state.assetLinks = result.links;
    openCharacterAssets(id);
    renderCharacters();
  }));
  $('#characterGalleryModal').hidden = false;
}

$('#characterGalleryClose').addEventListener('click', () => { $('#characterGalleryModal').hidden = true; });
$('#characterGalleryModal').addEventListener('click', (e) => {
  if (e.target.id === 'characterGalleryModal') $('#characterGalleryModal').hidden = true;
});

$('#btnNewChar').addEventListener('click', () => openCharModal(null));
$('#btnImportCharacter').addEventListener('click', () => $('#characterImportInput').click());
$('#characterImportInput').addEventListener('change', async (e) => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const created = await api('/api/characters/import', { method: 'POST', body: { zipBase64: dataUrl.split(',')[1] } });
    if (created.importSkipped) { toast(tr(created.hidden ? 'transfer.hidden' : 'transfer.duplicate')); return; }
    state.characters = [created, ...state.characters.filter(item => item.id !== created.id)];
    const pinned = await joinPinnedAfterCreate('character', created.id);
    renderCharacters();
    toast(tr('characters.imported', { name: created.name, photos: created.photos.length, variants: created.variants.length })
      + (pinned ? ` · ${tr('pin.ownerAssigned', { owner: created.name, name: pinned.label })}` : ''));
  } catch (err) { toast(tr('characters.importFailed', { error: err.message }), 'err'); }
});
$('#charModalClose').addEventListener('click', () => {
  $('#charModal').hidden = true;
  state.editingCharId = null;
  state.pendingCharacterAsset = null;
});
// Close the character sheet alone when it was opened over a project/series editor.
$('#charModal').addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  event.preventDefault(); event.stopPropagation(); $('#charModalClose').click();
});

function openCharModal(id, assetKey = null) {
  state.editingCharId = id || '';
  state.pendingCharacterAsset = id ? null : assetKey;
  state.characterMembershipDraft = characterMembershipDraft(id);
  $('#charModal').hidden = false;
  $('#charModalTitle').textContent = id ? tr('characters.editTitle') : tr('characters.new');
  if (state.voices === null) loadVoices(false);
  renderCharModal();
}

function renderCharModal() {
  const id = state.editingCharId;
  const c = state.characters.find((x) => x.id === id) || { name: '', description: '', voiceId: '', photos: [] };
  const voices = state.voices || [];
  const body = $('#charModalBody');
  body.innerHTML = `
    ${state.pendingCharacterAsset ? `<div class="character-source"><img src="${fileUrl(state.pendingCharacterAsset)}" alt=""><div><strong>${esc(tr('characters.editor.initialPhoto'))}</strong><span>${esc(tr('characters.editor.initialPhotoHint'))}</span></div></div>` : ''}
    <div><label>${esc(tr('assets.associate.name'))}</label><input type="text" id="chName" value="${esc(c.name)}" placeholder="${esc(tr('characters.editor.namePlaceholder'))}"></div>
    <div><label>${esc(tr('common.description'))}</label><textarea id="chDesc" placeholder="${esc(tr('characters.editor.descriptionPlaceholder'))}">${esc(c.description || '')}</textarea></div>
    <label class="check-row"><input type="checkbox" id="chNsfw"${c.nsfw ? ' checked' : ''}> ${esc(tr('common.nsfwContent'))}</label>
    ${characterMembershipEditorHtml(id)}
    <div><label>${esc(tr('characters.editor.elevenVoice'))}</label>
      <select id="chVoice">
        <option value="">— ${esc(tr('characters.noVoice'))} —</option>
        ${voices.map((v) => `<option value="${v.id}" ${v.id === c.voiceId ? 'selected' : ''}>${esc(v.name)}${v.category ? ' · ' + esc(v.category) : ''}</option>`).join('')}
      </select>
      ${voices.length ? '' : `<div class="hint" style="margin-top:4px">${esc(tr('characters.editor.voiceConfigHint'))}</div>`}
    </div>
    <div><label>${esc(tr('characters.editor.seedanceAsset'))}</label>
      <input type="text" id="chArkAsset" value="${esc(c.arkAssetId || '')}" placeholder="ej: asset-20260222234430-mxpgh">
      <div class="hint" style="margin-top:4px">${esc(tr('characters.editor.seedanceHint'))}</div>
    </div>
    ${id ? `
    ${c.photos.length ? `<div><label>${esc(tr('characters.editor.cover'))}</label><div id="chCover"></div></div>` : ''}
    <div>
      <div class="variant-manager-head"><label>${esc(tr('characters.editor.photos', { count: c.photos.length }))}</label><div>
        <button type="button" class="mini-btn" id="chAddPhoto">${IC('upload')} ${esc(tr('common.upload'))}</button>
        <button type="button" class="mini-btn" id="chAddPhotoFromAssets">${IC('image')} ${esc(tr('characters.editor.fromAssets'))}</button>
      </div></div>
      ${c.photos.length > 1 ? `<div class="hint" style="margin-bottom:6px">${esc(tr('characters.editor.reorderHint'))}</div>` : ''}
      <div class="char-photos-grid" id="chPhotos">
        ${c.photos.map((p, pi) => `<div class="ref-thumb${pi === 0 ? ' is-profile' : ''}${p === c.sheet ? ' is-sheet' : ''}" draggable="true" data-photo="${esc(p)}"><img src="${fileUrl(p)}" draggable="false" alt=""><button class="ficha-btn" data-ficha="${esc(p)}" title="${esc(p === c.sheet ? tr('characters.editor.removeCharacterSheet') : tr('characters.editor.markCharacterSheet'))}">${IC('star')}</button><button class="rm" data-key="${esc(p)}">×</button></div>`).join('')}
      </div>
    </div>
    <div class="variant-manager">
      <div class="variant-manager-head"><label>${esc(tr('characters.editor.variants', { count: (c.variants || []).length }))}</label><button type="button" class="mini-btn" id="chAddVariant">${IC('plus')} ${esc(tr('assets.associate.newVariant'))}</button></div>
      <div class="variant-list">${(c.variants || []).map((v) => `
        <div class="variant-item" data-variant="${v.id}">
          <div class="variant-item-head"><strong>${esc(v.name)}</strong><div>
            <button type="button" class="mini-btn" data-vact="rename">${esc(tr('common.edit'))}</button>
            <button type="button" class="mini-btn" data-vact="photo">${IC('upload')} ${esc(tr('common.upload'))}</button>
            <button type="button" class="mini-btn" data-vact="fromassets">${IC('image')} ${esc(tr('characters.editor.fromAssets'))}</button>
            <button type="button" class="mini-btn danger" data-vact="delete">${IC('trash')}</button>
          </div></div>
          ${v.description ? `<div class="hint">${esc(v.description)}</div>` : ''}
          <div data-distinctive-variant="${esc(v.id)}"></div>
          <div class="variant-photos">${v.photos.map((p) => `<span class="ref-thumb${p === v.sheet ? ' is-sheet' : ''}"><img src="${fileUrl(p)}" alt=""><button class="ficha-btn" data-vficha="${esc(p)}" title="${esc(p === v.sheet ? tr('characters.editor.removeVariantSheet') : tr('characters.editor.markVariantSheet'))}">${IC('star')}</button><button class="rm" data-vphoto="${esc(p)}">×</button></span>`).join('') || `<span class="hint">${esc(tr('characters.editor.noPhotos'))}</span>`}</div>
        </div>`).join('')}</div>
    </div>` : `<p class="hint">${esc(tr('characters.editor.saveBeforePhotos'))}</p>`}
    <button class="generate-btn small" id="chSave">${esc(id ? tr('categories.saveChanges') : tr('characters.editor.create'))}</button>`;

  if (id && c.photos.length) {
    $('#chCover').appendChild(buildCoverPositioner(c, async (avatarPos) => {
      const updated = await api(`/api/characters/${id}`, { method: 'PUT', body: { avatarPos } });
      state.characters[state.characters.findIndex((x) => x.id === id)] = updated;
      renderCharacters();
    }));
  }

  $('#chSave').addEventListener('click', async () => {
    const voices2 = state.voices || [];
    const voiceId = $('#chVoice').value;
    const payload = {
      name: $('#chName').value,
      description: $('#chDesc').value,
      nsfw: $('#chNsfw').checked,
      voiceId,
      voiceName: voices2.find((v) => v.id === voiceId)?.name || '',
      arkAssetId: $('#chArkAsset').value.trim()
    };
    const saveButton = $('#chSave');
    saveButton.disabled = true;
    try {
      if (id) {
        const updated = await api(`/api/characters/${id}`, { method: 'PUT', body: payload });
        const i = state.characters.findIndex((x) => x.id === id);
        state.characters[i] = updated;
        await saveCharacterMemberships(id);
        $('#charModal').hidden = true;
        state.editingCharId = null;
        toast(tr('characters.updated'));
        if (!contentIsVisible(updated)) state.characters = state.characters.filter((item) => item.id !== updated.id);
      } else {
        let created = await api('/api/characters', { method: 'POST', body: payload });
        if (state.pendingCharacterAsset) {
          created = await api(`/api/characters/${created.id}/photos`, {
            method: 'POST', body: { assetKey: state.pendingCharacterAsset }
          });
        }
        state.characters.unshift(created);
        state.editingCharId = created.id;
        state.pendingCharacterAsset = null;
        $('#charModalTitle').textContent = tr('characters.editTitle');
        try {
          await saveCharacterMemberships(created.id);
        } finally {
          renderCharModal();
        }
        toast(created.photos.length ? tr('characters.createdWithPhoto') : tr('characters.createdAddPhotos'));
      }
      renderCharacters();
    } catch (e) {
      toast(e.message, 'err');
    } finally {
      saveButton.disabled = false;
    }
  });
  bindCharacterMembershipEditor();

  $('#chAddPhoto')?.addEventListener('click', () => {
    $('#fileInput').onchange = async (e) => {
      const files = [...e.target.files];
      e.target.value = '';
      for (const f of files) {
        try {
          const dataUrl = await readFileAsDataUrl(f);
          const updated = await api(`/api/characters/${id}/photos`, { method: 'POST', body: { name: f.name, dataUrl } });
          const i = state.characters.findIndex((x) => x.id === id);
          state.characters[i] = updated;
        } catch (err) {
          toast(`${f.name}: ${err.message}`, 'err');
        }
      }
      renderCharModal();
      renderCharacters();
    };
    $('#fileInput').click();
  });
  $('#chAddPhotoFromAssets')?.addEventListener('click', () => openCharAssetPicker({
    entity: 'character', ownerId: id, variantId: null
  }));

  $('#chAddVariant')?.addEventListener('click', () => openVariantEditor(id));

  $$('#charModalBody .variant-item').forEach((item) => {
    const variantId = item.dataset.variant;
    const variant = (c.variants || []).find((v) => v.id === variantId);
    item.querySelector('[data-vact="rename"]').addEventListener('click', () => openVariantEditor(id, variantId));
    item.querySelector('[data-vact="delete"]').addEventListener('click', async () => {
      if (!confirm(tr('characters.editor.deleteVariantConfirm', { name: variant.name }))) return;
      const updated = await api(`/api/characters/${id}/variants/${variantId}`, { method: 'DELETE' });
      state.characters[state.characters.findIndex((x) => x.id === id)] = updated;
      renderCharModal(); renderCharacters();
    });
    item.querySelector('[data-vact="fromassets"]').addEventListener('click', () => openCharAssetPicker(id, variantId));
    item.querySelector('[data-vact="photo"]').addEventListener('click', () => {
      $('#fileInput').onchange = async (e) => {
        const files = [...e.target.files]; e.target.value = '';
        let updated;
        for (const f of files) {
          const dataUrl = await readFileAsDataUrl(f);
          updated = await api(`/api/characters/${id}/variants/${variantId}/photos`, { method: 'POST', body: { name: f.name, dataUrl } });
        }
        if (updated) state.characters[state.characters.findIndex((x) => x.id === id)] = updated;
        renderCharModal(); renderCharacters();
      };
      $('#fileInput').click();
    });
    item.querySelectorAll('[data-vphoto]').forEach((button) => button.addEventListener('click', async () => {
      const updated = await api(`/api/characters/${id}/variants/${variantId}/photos?key=${encodeURIComponent(button.dataset.vphoto)}`, { method: 'DELETE' });
      state.characters[state.characters.findIndex((x) => x.id === id)] = updated;
      renderCharModal(); renderCharacters();
    }));
    // ficha de la variante: marca/quita esta foto como imagen canónica
    item.querySelectorAll('[data-vficha]').forEach((button) => button.addEventListener('click', async () => {
      const key = button.dataset.vficha;
      const sheet = variant.sheet === key ? '' : key;
      const updated = await api(`/api/characters/${id}/variants/${variantId}`, { method: 'PUT', body: { sheet } });
      state.characters[state.characters.findIndex((x) => x.id === id)] = updated;
      renderCharModal();
    }));
  });

  $$('#chPhotos .rm').forEach((b) => {
    b.addEventListener('click', async () => {
      const updated = await api(`/api/characters/${id}/photos?key=${encodeURIComponent(b.dataset.key)}`, { method: 'DELETE' });
      const i = state.characters.findIndex((x) => x.id === id);
      state.characters[i] = updated;
      renderCharModal();
      renderCharacters();
    });
  });

  // ficha del Original: marca/quita esta foto como imagen canónica
  $$('#chPhotos [data-ficha]').forEach((b) => {
    b.addEventListener('click', async () => {
      const key = b.dataset.ficha;
      const sheet = c.sheet === key ? '' : key;
      const updated = await api(`/api/characters/${id}`, { method: 'PUT', body: { sheet } });
      state.characters[state.characters.findIndex((x) => x.id === id)] = updated;
      renderCharModal();
    });
  });

  renderDistinctiveSections(c);
  setupCharPhotoDrag(id);
}

function setupCharPhotoDrag(id) {
  const grid = $('#chPhotos');
  if (!grid || grid.querySelectorAll('[data-photo]').length < 2) return;
  let dragging = null;

  grid.querySelectorAll('[data-photo]').forEach((thumb) => {
    thumb.addEventListener('dragstart', (e) => {
      dragging = thumb;
      thumb.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', thumb.dataset.photo);
    });
    thumb.addEventListener('dragend', () => {
      thumb.classList.remove('dragging');
      dragging = null;
    });
  });

  grid.addEventListener('dragover', (e) => {
    if (!dragging) return;
    e.preventDefault();
    const target = e.target.closest('[data-photo]');
    if (!target || target === dragging) return;
    const rect = target.getBoundingClientRect();
    const before = e.clientX < rect.left + rect.width / 2;
    grid.insertBefore(dragging, before ? target : target.nextSibling);
  });

  grid.addEventListener('drop', async (e) => {
    if (!dragging) return;
    e.preventDefault();
    const order = [...grid.querySelectorAll('[data-photo]')].map((el) => el.dataset.photo);
    const i = state.characters.findIndex((x) => x.id === id);
    const previous = state.characters[i]?.photos || [];
    if (order.join('\n') === previous.join('\n')) return;
    try {
      const updated = await api(`/api/characters/${id}/photos`, { method: 'PUT', body: { order } });
      state.characters[i] = updated;
      renderCharModal();
      renderCharacters();
      renderRefs();
    } catch (err) {
      toast(err.message, 'err');
      renderCharModal();
    }
  });
}

// elegir un asset como foto (de variante de personaje, o de locación/objeto y
// sus variantes) sin salir del modal correspondiente
async function openCharAssetPicker(target) {
  // acepta la forma vieja (characterId, variantId) y la nueva ({entity, ownerId, variantId})
  const t = typeof target === 'object' && target !== null && target.ownerId !== undefined
    ? target
    : { entity: 'character', ownerId: arguments[0], variantId: arguments[1] };
  // added: assetKey → key de la foto ya creada en esta sesión, para dar feedback
  // y permitir quitar (las fotos se copian con otro nombre, no hay vínculo directo)
  state.charAssetPicker = { ...t, zone: 'generated', added: new Map() };
  if (!state.assets.generated.length && !state.assets.uploads.length) {
    try { state.assets = await api('/api/assets'); } catch { /* sin assets igual mostramos el modal */ }
  }
  const owner = (t.entity === 'element' ? state.elements : state.characters).find((x) => x.id === t.ownerId);
  const v = (owner?.variants || []).find((x) => x.id === t.variantId);
  $('#charAssetPickerTitle').textContent = tr('characters.assetPicker.photosFor', { name: v?.name || owner?.name || '' });
  renderCharAssetPickerGrid();
  $('#charAssetPickerModal').hidden = false;
}

function pickerTargetPhotos(entity, cp = state.charAssetPicker) {
  if (!cp) return [];
  const owner = entity || (cp.entity === 'element' ? state.elements : state.characters).find((x) => x.id === cp.ownerId);
  if (!owner) return [];
  return cp.variantId ? ((owner.variants || []).find((v) => v.id === cp.variantId)?.photos || []) : (owner.photos || []);
}

function refreshPickerEntity(updated, cp = state.charAssetPicker) {
  if (!cp) return;
  if (cp.entity === 'element') {
    state.elements[state.elements.findIndex((x) => x.id === cp.ownerId)] = updated;
    if (state.editingElementId === cp.ownerId) renderElementModal();
    renderElements();
  } else {
    state.characters[state.characters.findIndex((x) => x.id === cp.ownerId)] = updated;
    if (state.editingCharId === cp.ownerId) renderCharModal();
    renderCharacters();
  }
}

function renderCharAssetPickerGrid() {
  const cp = state.charAssetPicker;
  if (!cp) return;
  $$('#charAssetPickerTabs .tab').forEach((t) => t.classList.toggle('active', t.dataset.czone === cp.zone));
  const items = (state.assets[cp.zone] || []).filter((a) => /\.(png|jpe?g|webp)$/i.test(a.key));
  const added = cp.added.size;
  $('#charAssetPickerHint').textContent = cp.pending?.size ? tr('characters.assetPicker.saving') : added ? trn('characters.assetPicker.addedBatch', added) : '';
  $('#charAssetPickerGrid').innerHTML = items.length ? items.map((a) => {
    const on = cp.added.has(a.key);
    return `<button class="shot-asset-cell${on ? ' selected' : ''}" data-k="${esc(a.key)}" title="${esc(a.name)}"${cp.pending?.has(a.key) ? ' disabled' : ''}>
      <img src="${fileUrl(a.key)}" loading="lazy" alt="">${on ? `<span class="shot-asset-check">${IC('check')}</span>` : ''}</button>`;
  }).join('') : `<div class="hint">${esc(tr('characters.assetPicker.empty'))}</div>`;
  $('#charAssetPickerGrid').querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', async () => {
    const key = b.dataset.k;
    if (!cp.ownerId || cp.pending?.has(key)) return;
    cp.pending ||= new Set();
    cp.pending.add(key);
    b.disabled = true;
    $('#charAssetPickerHint').textContent = tr('characters.assetPicker.saving');
    // Serialize writes and capture their destination even if this picker closes.
    cp.queue = (cp.queue || Promise.resolve()).then(async () => {
    const base = cp.entity === 'element' ? `/api/elements/${cp.ownerId}` : `/api/characters/${cp.ownerId}`;
    const endpoint = cp.variantId ? `${base}/variants/${cp.variantId}/photos` : `${base}/photos`;
    try {
      if (cp.added.has(key)) {
        const photoKey = cp.added.get(key);
        const updated = await api(`${endpoint}?key=${encodeURIComponent(photoKey)}`, { method: 'DELETE' });
        cp.added.delete(key);
        refreshPickerEntity(updated, cp);
        toast(tr('characters.photoRemoved'));
      } else {
        const before = pickerTargetPhotos(undefined, cp);
        const updated = await api(endpoint, { method: 'POST', body: { assetKey: key } });
        const newKey = pickerTargetPhotos(updated, cp).find((k) => !before.includes(k));
        if (newKey) cp.added.set(key, newKey);
        refreshPickerEntity(updated, cp);
        toast(tr('characters.photoAdded'));
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      cp.pending.delete(key);
      if (state.charAssetPicker === cp) renderCharAssetPickerGrid();
    }
    });
    await cp.queue;
  }));
}

$$('#charAssetPickerTabs .tab').forEach((t) => t.addEventListener('click', () => {
  if (!state.charAssetPicker) return;
  state.charAssetPicker.zone = t.dataset.czone;
  renderCharAssetPickerGrid();
}));

function closeCharAssetPicker() {
  $('#charAssetPickerModal').hidden = true;
  state.charAssetPicker = null;
}
$('#charAssetPickerClose').addEventListener('click', closeCharAssetPicker);
$('#charAssetPickerDone').addEventListener('click', closeCharAssetPicker);
$('#charAssetPickerModal').addEventListener('click', (e) => { if (e.target.id === 'charAssetPickerModal') closeCharAssetPicker(); });

// sirve para variantes de personajes Y de locaciones/objetos (entity)
function openVariantEditor(ownerId, variantId = null, entity = 'character') {
  const owner = (entity === 'element' ? state.elements : state.characters).find((c) => c.id === ownerId);
  const variant = (owner?.variants || []).find((v) => v.id === variantId);
  state.variantEditor = { ownerId, variantId, entity };
  $('#variantEditorTitle').textContent = variant ? tr('characters.variant.editTitle') : tr('characters.variant.newTitle');
  $('#variantEditorName').value = variant?.name || '';
  $('#variantEditorDescription').value = variant?.description || '';
  $('#variantEditorModal').hidden = false;
  setTimeout(() => $('#variantEditorName').focus(), 0);
}

function closeVariantEditor() { $('#variantEditorModal').hidden = true; state.variantEditor = null; }
$('#variantEditorClose').addEventListener('click', closeVariantEditor);
$('#variantEditorCancel').addEventListener('click', closeVariantEditor);
$('#variantEditorModal').addEventListener('click', (e) => { if (e.target.id === 'variantEditorModal') closeVariantEditor(); });
$('#variantEditorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const { ownerId, variantId, entity } = state.variantEditor || {};
  if (!ownerId) return;
  const body = { name: $('#variantEditorName').value.trim(), description: $('#variantEditorDescription').value.trim() };
  if (!body.name) return;
  const base = entity === 'element' ? `/api/elements/${ownerId}/variants` : `/api/characters/${ownerId}/variants`;
  try {
    const updated = await api(variantId ? `${base}/${variantId}` : base, { method: variantId ? 'PUT' : 'POST', body });
    if (entity === 'element') {
      state.elements[state.elements.findIndex((x) => x.id === ownerId)] = updated;
      closeVariantEditor();
      renderElementModal(); renderElements();
    } else {
      state.characters[state.characters.findIndex((x) => x.id === ownerId)] = updated;
      closeVariantEditor();
      renderCharModal(); renderCharacters();
    }
    toast(variantId ? tr('characters.variant.updated') : tr('characters.variant.created'));
  } catch (err) {
    toast(err.message, 'err');
  }
});

// ---------------------------------------------------------------------------
// locaciones y objetos ("elementos")
// ---------------------------------------------------------------------------

const ELEMENT_KIND_LABEL = { location: tr('elements.location'), object: tr('elements.object') };

function elementCategories(kind = '') {
  return [...new Set(state.elements
    .filter((el) => !kind || el.kind === kind)
    .map((el) => (el.category || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, i18n.localeTag()));
}

function renderElements() {
  sortEntities();
  const catSel = $('#elementCategoryFilter');
  const cats = elementCategories(state.elementKindFilter);
  catSel.innerHTML = `<option value="">${esc(tr('common.allFeminine'))}</option>` + cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  catSel.value = cats.includes(state.elementCategoryFilter) ? state.elementCategoryFilter : '';
  state.elementCategoryFilter = catSel.value;
  $$('#elementKindChips .chip').forEach((c) => c.classList.toggle('active', c.dataset.ekind === state.elementKindFilter));

  renderElementGroupFilters();
  const grid = $('#elementsGrid');
  const items = state.elements.filter((el) =>
    contentIsVisible(el) && (!state.elementKindFilter || el.kind === state.elementKindFilter)
    && (!state.elementCategoryFilter || (el.category || '') === state.elementCategoryFilter)
    && elementInGroupFilters(el));
  if (!items.length) {
    grid.innerHTML = `<div class="empty-note">${esc(tr('elements.empty'))}</div>`;
    return;
  }
  grid.innerHTML = '';
  for (const el of items) {
    const card = document.createElement('div');
    card.className = 'char-card';
    const avatar = avatarHtml(el, 'globe');
    const minis = el.photos.slice(1, 5).map((p) => `<img src="${fileUrl(p)}" alt="">`).join('')
      + (el.photos.length > 5 ? `<div class="more">+${el.photos.length - 5}</div>` : '');
    const linkedCount = state.elementLinks.filter((link) => link.elementId === el.id).length;
    card.innerHTML = `
      <div class="char-top">${avatar}<div>
        <div class="char-name">${esc(el.name)}${nsfwBadgeHtml(el)}</div>
        <div class="element-meta"><span class="element-kind-badge ${el.kind}">${ELEMENT_KIND_LABEL[el.kind] || el.kind}</span>${el.category ? `<span class="element-category">${esc(el.category)}</span>` : ''}</div>
      </div></div>
      <div class="char-desc">${esc(el.description || '')}</div>
      ${(el.variants || []).length ? `<div class="hint" style="margin-bottom:8px">${esc(trn('elements.variantCount', el.variants.length))}</div>` : ''}
      <div class="char-photos-mini">${minis}</div>
      <div class="char-actions">
        <button class="mini-btn" data-eact="use">${IC('link')} ${esc(tr('characters.usePhotos'))}</button>
        <button class="mini-btn" data-eact="edit">${IC('edit')} ${esc(tr('common.edit'))}</button>
        <button class="mini-btn" data-eact="gallery">${IC('eye')} ${esc(tr('characters.viewPhotos'))}</button>
        <button class="mini-btn" data-eact="assets">${IC('image')} Assets${linkedCount ? ` (${linkedCount})` : ''}</button>
        ${pinnedOwnerButtonHtml('element', el.id, 'data-eact')}
        <button class="mini-btn danger" data-eact="del" title="${esc(tr('common.delete'))}">${IC('trash')}</button>
      </div>`;
    card.querySelectorAll('[data-eact]').forEach((b) => {
      b.addEventListener('click', async () => {
        const act = b.dataset.eact;
        if (act === 'use') {
          if (!el.photos.length) return toast(tr('elements.noPhotos'), 'err');
          setMode('image');
          for (const p of el.photos) addRef(p, false);
          goToCreate();
          toast(tr('characters.photosAdded', { name: el.name }));
        }
        if (act === 'edit') openElementModal(el.id);
        if (act === 'gallery') openElementGallery(el.id);
        if (act === 'assets') openElementAssets(el.id);
        if (act === 'pinned') assignOwnerToPinned('element', el.id);
        if (act === 'del') {
          if (!confirm(tr('elements.deleteConfirm', { name: el.name }))) return;
          await api(`/api/elements/${el.id}`, { method: 'DELETE' });
          state.elements = state.elements.filter((x) => x.id !== el.id);
          state.elementLinks = state.elementLinks.filter((link) => link.elementId !== el.id);
          renderElements();
        }
      });
    });
    grid.appendChild(card);
  }
}

$('#btnNewElement').addEventListener('click', () => openElementModal(null));
$$('#elementKindChips .chip').forEach((c) => c.addEventListener('click', () => {
  state.elementKindFilter = c.dataset.ekind;
  renderElements();
}));
$('#elementCategoryFilter').addEventListener('change', () => {
  state.elementCategoryFilter = $('#elementCategoryFilter').value;
  renderElements();
});

function openElementModal(id, assetKey = null) {
  state.editingElementId = id || null;
  state.pendingElementAsset = id ? null : assetKey;
  state.elementMembershipDraft = elementMembershipDraft(id || '');
  $('#elementModalTitle').textContent = id ? tr('elements.editTitle') : tr('elements.new');
  renderElementModal();
  $('#elementModal').hidden = false;
}
function closeElementModal() {
  $('#elementModal').hidden = true;
  state.editingElementId = null;
  state.pendingElementAsset = null;
}
$('#elementModalClose').addEventListener('click', closeElementModal);
$('#elementModal').addEventListener('click', (e) => { if (e.target.id === 'elementModal') closeElementModal(); });

function renderElementModal() {
  const id = state.editingElementId;
  const el = id ? state.elements.find((x) => x.id === id) : null;
  const thumb = (p, attr) => `<span class="ref-thumb"><img src="${fileUrl(p)}" alt=""><button class="rm" ${attr}="${esc(p)}" title="${esc(tr('common.remove'))}">×</button></span>`;
  $('#elementModalBody').innerHTML = `
    ${!el && state.pendingElementAsset ? `<div class="character-source"><img src="${fileUrl(state.pendingElementAsset)}" alt=""><div><strong>${esc(tr('characters.editor.initialPhoto'))}</strong><span>${esc(tr('elements.initialPhotoHint'))}</span></div></div>` : ''}
    <label>${esc(tr('assets.info.type'))}
      <select id="elKind" class="select">
        <option value="location"${(el?.kind || 'location') === 'location' ? ' selected' : ''}>${esc(tr('elements.location'))}</option>
        <option value="object"${el?.kind === 'object' ? ' selected' : ''}>${esc(tr('elements.object'))}</option>
      </select>
    </label>
    <label>${esc(tr('assets.associate.name'))}<input id="elName" type="text" maxlength="120" value="${esc(el?.name || '')}" placeholder="${esc(tr('elements.namePlaceholder'))}"></label>
    <label>${esc(tr('categories.category'))}<input id="elCategory" type="text" maxlength="80" value="${esc(el?.category || '')}" placeholder="${esc(tr('elements.categoryPlaceholder'))}"></label>
    <div id="elCategoryChips" class="chips"></div>
    <label>${esc(tr('common.description'))}<textarea id="elDescription" rows="3">${esc(el?.description || '')}</textarea></label>
    <label class="check-row"><input type="checkbox" id="elNsfw"${el?.nsfw ? ' checked' : ''}> ${esc(tr('common.nsfwContent'))}</label>
    ${elementMembershipEditorHtml(id || '')}
    ${el ? `
    ${el.photos.length ? `<div class="variant-manager"><label>${esc(tr('characters.editor.cover'))}</label><div id="elCover"></div></div>` : ''}
    <div class="variant-manager">
      <div class="variant-manager-head"><label>${esc(tr('characters.editor.photos', { count: el.photos.length }))}</label><div>
        <button type="button" class="mini-btn" id="elAddPhoto">${IC('upload')} ${esc(tr('common.upload'))}</button>
        <button type="button" class="mini-btn" id="elAddFromAssets">${IC('image')} ${esc(tr('characters.editor.fromAssets'))}</button>
      </div></div>
      <div class="variant-photos">${el.photos.map((p) => thumb(p, 'data-elphoto')).join('') || `<span class="hint">${esc(tr('characters.editor.noPhotos'))}</span>`}</div>
    </div>
    <div class="variant-manager">
      <div class="variant-manager-head"><label>${esc(tr('elements.variants', { count: (el.variants || []).length }))}</label><button type="button" class="mini-btn" id="elAddVariant">${IC('plus')} ${esc(tr('assets.associate.newVariant'))}</button></div>
      <div class="variant-list">${(el.variants || []).map((v) => `
        <div class="variant-item" data-elvariant="${v.id}">
          <div class="variant-item-head"><strong>${esc(v.name)}</strong><div>
            <button type="button" class="mini-btn" data-evact="rename">${esc(tr('common.edit'))}</button>
            <button type="button" class="mini-btn" data-evact="photo">${IC('upload')} ${esc(tr('common.upload'))}</button>
            <button type="button" class="mini-btn" data-evact="fromassets">${IC('image')} ${esc(tr('characters.editor.fromAssets'))}</button>
            <button type="button" class="mini-btn danger" data-evact="delete">${IC('trash')}</button>
          </div></div>
          ${v.description ? `<div class="hint">${esc(v.description)}</div>` : ''}
          <div class="variant-photos">${v.photos.map((p) => thumb(p, 'data-evphoto')).join('') || `<span class="hint">${esc(tr('characters.editor.noPhotos'))}</span>`}</div>
        </div>`).join('')}</div>
    </div>` : state.pendingElementAsset ? '' : `<p class="hint">${esc(tr('elements.saveBeforePhotos'))}</p>`}
    <button class="generate-btn small" id="elSave">${esc(el ? tr('categories.saveChanges') : tr('categories.create'))}</button>`;

  const body = $('#elementModalBody');
  const renderElCategoryChips = () => chipRow($('#elCategoryChips'), elementCategories(), $('#elCategory').value.trim(), (c) => {
    $('#elCategory').value = c;
    renderElCategoryChips();
  });
  renderElCategoryChips();
  $('#elCategory').addEventListener('input', renderElCategoryChips);
  bindElementMembershipEditor();

  const refreshElement = (updated) => {
    if (!contentIsVisible(updated)) {
      state.elements = state.elements.filter((item) => item.id !== updated.id);
      closeElementModal();
      renderElements();
      return;
    }
    state.elements[state.elements.findIndex((x) => x.id === updated.id)] = updated;
    renderElementModal();
    renderElements();
  };

  $('#elSave').addEventListener('click', async () => {
    const payload = {
      kind: $('#elKind').value,
      name: $('#elName').value.trim(),
      category: $('#elCategory').value.trim(),
      description: $('#elDescription').value.trim(),
      nsfw: $('#elNsfw').checked
    };
    if (!payload.name) return toast(tr('assets.info.nameRequired'), 'err');
    try {
      if (id) {
        const updated = await api(`/api/elements/${id}`, { method: 'PUT', body: payload });
        await saveElementMemberships(id);
        refreshElement(updated);
        toast(tr('common.saved'));
      } else {
        let created = await api('/api/elements', { method: 'POST', body: payload });
        if (state.pendingElementAsset) {
          created = await api(`/api/elements/${created.id}/photos`, { method: 'POST', body: { assetKey: state.pendingElementAsset } });
        }
        state.elements.unshift(created);
        try { await saveElementMemberships(created.id); } finally { state.elementMembershipDraft = elementMembershipDraft(created.id); }
        state.editingElementId = created.id;
        state.pendingElementAsset = null;
        $('#elementModalTitle').textContent = tr('elements.editTitle');
        renderElementModal();
        renderElements();
        toast(created.photos.length ? tr('elements.createdWithPhoto', { name: created.name }) : tr('elements.createdAddPhotos', { name: created.name }));
      }
    } catch (err) { toast(err.message, 'err'); }
  });

  if (!el) return;

  const uploadPhotos = (endpoint) => {
    $('#fileInput').onchange = async (e) => {
      const files = [...e.target.files]; e.target.value = '';
      let updated;
      for (const f of files) {
        try {
          const dataUrl = await readFileAsDataUrl(f);
          updated = await api(endpoint, { method: 'POST', body: { name: f.name, dataUrl } });
        } catch (err) { toast(`${f.name}: ${err.message}`, 'err'); }
      }
      if (updated) refreshElement(updated);
    };
    $('#fileInput').click();
  };

  if (el.photos.length) {
    $('#elCover').appendChild(buildCoverPositioner(el, async (avatarPos) => {
      refreshElement(await api(`/api/elements/${id}`, { method: 'PUT', body: { avatarPos } }));
    }));
  }

  $('#elAddPhoto')?.addEventListener('click', () => uploadPhotos(`/api/elements/${id}/photos`));
  $('#elAddFromAssets')?.addEventListener('click', () => openCharAssetPicker({ entity: 'element', ownerId: id, variantId: null }));
  $('#elAddVariant')?.addEventListener('click', () => openVariantEditor(id, null, 'element'));

  body.querySelectorAll('[data-elphoto]').forEach((b) => b.addEventListener('click', async () => {
    refreshElement(await api(`/api/elements/${id}/photos?key=${encodeURIComponent(b.dataset.elphoto)}`, { method: 'DELETE' }));
  }));
  body.querySelectorAll('.variant-photos img').forEach((img) => img.addEventListener('click', () => {
    const key = img.src.includes('/files/') ? decodeURIComponent(img.src.split('/files/')[1]) : null;
    if (key) openLightbox(key, [...el.photos, ...(el.variants || []).flatMap((v) => v.photos)]);
  }));

  body.querySelectorAll('.variant-item').forEach((item) => {
    const variantId = item.dataset.elvariant;
    const variant = (el.variants || []).find((v) => v.id === variantId);
    item.querySelector('[data-evact="rename"]').addEventListener('click', () => openVariantEditor(id, variantId, 'element'));
    item.querySelector('[data-evact="photo"]').addEventListener('click', () => uploadPhotos(`/api/elements/${id}/variants/${variantId}/photos`));
    item.querySelector('[data-evact="fromassets"]').addEventListener('click', () => openCharAssetPicker({ entity: 'element', ownerId: id, variantId }));
    item.querySelector('[data-evact="delete"]').addEventListener('click', async () => {
      if (!confirm(tr('characters.editor.deleteVariantConfirm', { name: variant.name }))) return;
      refreshElement(await api(`/api/elements/${id}/variants/${variantId}`, { method: 'DELETE' }));
    });
    item.querySelectorAll('[data-evphoto]').forEach((b) => b.addEventListener('click', async () => {
      refreshElement(await api(`/api/elements/${id}/variants/${variantId}/photos?key=${encodeURIComponent(b.dataset.evphoto)}`, { method: 'DELETE' }));
    }));
  });
}

function openElementGallery(id) {
  const el = state.elements.find((x) => x.id === id);
  if (!el) return;
  $('#characterGalleryTitle').textContent = `${el.name} · ${ELEMENT_KIND_LABEL[el.kind] || ''}`;
  const groups = [{ name: tr('picker.original'), description: el.description || '', photos: el.photos || [] }, ...(el.variants || [])];
  $('#characterGalleryBody').innerHTML = groups.map((group) => `
    <section class="character-gallery-group">
      <div class="character-gallery-group-head"><h4>${esc(group.name)}</h4><span>${esc(trn('characters.photoCount', group.photos.length))}</span></div>
      ${group.description ? `<p>${esc(group.description)}</p>` : ''}
      <div class="character-gallery-grid">${group.photos.length
        ? group.photos.map((photo) => `<button data-gallery-photo="${esc(photo)}"><img src="${fileUrl(photo)}" loading="lazy" alt=""></button>`).join('')
        : `<div class="hint">${esc(tr('characters.noVariantPhotos'))}</div>`}</div>
    </section>`).join('');
  $('#characterGalleryBody').querySelectorAll('[data-gallery-photo]').forEach((button) => {
    button.addEventListener('click', () => openLightbox(button.dataset.galleryPhoto, groups.flatMap((group) => group.photos || [])));
  });
  $('#characterGalleryModal').hidden = false;
}

function openElementAssets(id) {
  const el = state.elements.find((x) => x.id === id);
  if (!el) return;
  $('#characterGalleryTitle').textContent = tr('characters.associatedAssetsTitle', { name: el.name });
  const groups = [{ id: null, name: tr('picker.original') }, ...(el.variants || []).map((v) => ({ id: v.id, name: v.name }))];
  const links = state.elementLinks.filter((link) => link.elementId === id);
  $('#characterGalleryBody').innerHTML = groups.map((group) => {
    const items = links.filter((link) => (link.variantId || null) === group.id);
    return `<section class="character-gallery-group">
      <div class="character-gallery-group-head"><h4>${esc(group.name)}</h4><span>${esc(trn('characters.assetCount', items.length))}</span></div>
      <div class="character-gallery-grid linked-assets">${items.length ? items.map((link) => `
        <div class="linked-asset"><button data-gallery-photo="${esc(link.key)}"><img src="${fileUrl(link.key)}" loading="lazy" alt=""></button><button class="linked-remove" data-elunlink="${esc(link.key)}" title="${esc(tr('characters.removeAssociation'))}">×</button></div>`).join('') : `<div class="hint">${esc(tr('characters.noAssociatedAssets'))}</div>`}</div>
    </section>`;
  }).join('');
  $('#characterGalleryBody').querySelectorAll('[data-gallery-photo]').forEach((button) => button.addEventListener('click', () => openLightbox(button.dataset.galleryPhoto, links.map((link) => link.key))));
  $('#characterGalleryBody').querySelectorAll('[data-elunlink]').forEach((button) => button.addEventListener('click', async () => {
    const result = await api(`/api/element-links?key=${encodeURIComponent(button.dataset.elunlink)}`, { method: 'DELETE' });
    state.elementLinks = result.links;
    openElementAssets(id);
    renderElements();
  }));
  $('#characterGalleryModal').hidden = false;
}

// ---------------------------------------------------------------------------
// Estilos de texto del Subtitulador: tipografías propias, presets y vista previa
// ---------------------------------------------------------------------------

const DEFAULT_TITLE_OVERLAY = {
  enabled: false, text: '', font: 'sans-serif', fontSizePx: 96, fontWeight: 900,
  fontItalic: false, fontUnderline: false, fontStrikeThrough: false, textTransform: 'none',
  color: '#ffffff', strokeColor: '#000000', strokeWidthPx: 3,
  position: 'top', x: 50, y: 14, align: 'center', maxWidthPct: 88,
  bg: false, bgColor: '#000000', bgOpacity: 0.45
};
const SYSTEM_OVERLAY_FONTS = ['sans-serif', 'serif', 'monospace', 'Impact', 'Georgia', 'Arial Black'];
const loadedCustomFontIds = new Set();

function customFontUrl(font) {
  return `/fonts/${encodeURIComponent(font.file)}`;
}

async function registerCustomFont(font) {
  if (!font?.id || loadedCustomFontIds.has(font.id)) return;
  const face = new FontFace(font.family, `url("${customFontUrl(font)}")`);
  await face.load();
  document.fonts.add(face);
  loadedCustomFontIds.add(font.id);
}

async function registerCustomFonts(fonts) {
  const results = await Promise.allSettled((fonts || []).map(registerCustomFont));
  const failed = results.filter((result) => result.status === 'rejected').length;
  if (failed) console.warn(`${failed} fuente(s) personalizada(s) no pudieron cargarse.`);
}

function overlayFontOptions(selected, { inherit = false } = {}) {
  const options = [];
  if (inherit) options.push({ value: '', label: tr('textStyle.sameAsNormalFont') });
  for (const font of SYSTEM_OVERLAY_FONTS) options.push({ value: font, label: font });
  for (const font of state.fonts || []) options.push({ value: font.family, label: tr('textStyle.customFont', { name: font.name }) });
  if (selected && !options.some((option) => option.value === selected)) {
    options.push({ value: selected, label: tr('textStyle.unavailableFont', { name: selected }) });
  }
  return options.map((option) =>
    `<option value="${esc(option.value)}"${option.value === selected ? ' selected' : ''}>${esc(option.label)}</option>`
  ).join('');
}

function overlayPresetOptions() {
  const items = state.overlayPresets || [];
  return `<option value="">— ${esc(tr('textStyle.presets.chooseSaved'))} —</option>` + items.map((item) =>
    `<option value="${esc(item.id)}">${esc(item.name)}</option>`
  ).join('');
}

// La misma estructura de estilo que interpreta el motor Remotion del servidor.
function applySubtitlePreviewStyles({ preview, text, titleText, overlay, titleOverlay, visibleTitle = '' }) {
  if (!preview || !text || !titleText) return;
  const h = preview.clientHeight || 320;
  const scale = h / 1080;
  const normalSize = Math.max(4, (overlay.fontSizePx || 64) * scale);
  const highlightSize = Math.max(4, (overlay.highlightFontSizePx || overlay.fontSizePx || 64) * scale);
  Object.assign(text.style, {
    lineHeight: `${Math.max(normalSize, highlightSize) * 1.2}px`,
    left: (overlay.x ?? 50) + '%', top: (overlay.y ?? 88) + '%',
    maxWidth: (overlay.maxWidthPct || 88) + '%', textAlign: overlay.align || 'center',
    transform: `translate(${overlay.align === 'left' ? '0' : overlay.align === 'right' ? '-100%' : '-50%'}, -50%)`
  });
  text.querySelectorAll('.ov-normal').forEach((normal) => Object.assign(normal.style, {
    fontFamily: overlay.font, fontSize: normalSize + 'px', fontWeight: overlay.fontWeight || 700,
    fontStyle: overlay.fontItalic ? 'italic' : 'normal', textTransform: overlay.textTransform || 'none',
    textDecorationLine: [overlay.fontUnderline && 'underline', overlay.fontStrikeThrough && 'line-through'].filter(Boolean).join(' ') || 'none',
    color: overlay.color, webkitTextStroke: `${Math.max(0, (overlay.strokeWidthPx || 0) * scale)}px ${overlay.strokeColor}`
  }));
  const highlight = text.querySelector('.ov-hl');
  if (highlight) Object.assign(highlight.style, {
    fontFamily: overlay.highlightFont || overlay.font, fontSize: highlightSize + 'px', fontWeight: overlay.highlightFontWeight || 800,
    fontStyle: overlay.highlightFontItalic ? 'italic' : 'normal', textTransform: overlay.highlightTextTransform || 'none',
    textDecorationLine: [overlay.highlightFontUnderline && 'underline', overlay.highlightFontStrikeThrough && 'line-through'].filter(Boolean).join(' ') || 'none',
    color: overlay.highlightColor || '#fbbf24',
    webkitTextStroke: `${Math.max(0, (overlay.highlightStrokeWidthPx || 0) * scale)}px ${overlay.highlightStrokeColor || '#000000'}`
  });
  text.classList.toggle('has-bg', !!overlay.bg);

  const titleSize = Math.max(4, (titleOverlay.fontSizePx || 96) * scale);
  titleText.hidden = !titleOverlay.enabled || !visibleTitle;
  titleText.textContent = visibleTitle;
  Object.assign(titleText.style, {
    fontFamily: titleOverlay.font || 'sans-serif', fontSize: titleSize + 'px', fontWeight: titleOverlay.fontWeight || 900,
    fontStyle: titleOverlay.fontItalic ? 'italic' : 'normal', textTransform: titleOverlay.textTransform || 'none',
    textDecorationLine: [titleOverlay.fontUnderline && 'underline', titleOverlay.fontStrikeThrough && 'line-through'].filter(Boolean).join(' ') || 'none',
    color: titleOverlay.color || '#ffffff',
    webkitTextStroke: `${Math.max(0, (titleOverlay.strokeWidthPx || 0) * scale)}px ${titleOverlay.strokeColor || '#000000'}`,
    left: (titleOverlay.x ?? 50) + '%', top: (titleOverlay.y ?? 14) + '%', maxWidth: (titleOverlay.maxWidthPct || 88) + '%',
    textAlign: titleOverlay.align || 'center', lineHeight: `${titleSize * 1.15}px`,
    transform: `translate(${titleOverlay.align === 'left' ? '0' : titleOverlay.align === 'right' ? '-100%' : '-50%'}, -50%)`
  });
  titleText.classList.toggle('has-bg', !!titleOverlay.bg);
}

function bindAssetOpeners(root) {
  root?.querySelectorAll('[data-open-asset]').forEach((button) => {
    if (button.dataset.assetBound === '1') return;
    button.dataset.assetBound = '1';
    button.addEventListener('click', () => openLightbox(button.dataset.openAsset));
  });
}

// ---------------------------------------------------------------------------
// Subtitulador · Scribe v2 + editor de líneas + motor Remotion compartido
// ---------------------------------------------------------------------------

function subtitlerTypeCard(kind, cfg) {
  const isHighlight = kind === 'highlight';
  const isTitle = kind === 'title';
  const id = isTitle ? 'subTitle' : isHighlight ? 'subOvHl' : 'subOv';
  const font = isHighlight ? (cfg.highlightFont || '') : cfg.font;
  const size = isHighlight ? cfg.highlightFontSizePx : cfg.fontSizePx;
  const weight = isHighlight ? cfg.highlightFontWeight : cfg.fontWeight;
  const transform = isHighlight ? cfg.highlightTextTransform : cfg.textTransform;
  const italic = isHighlight ? cfg.highlightFontItalic : cfg.fontItalic;
  const underline = isHighlight ? cfg.highlightFontUnderline : cfg.fontUnderline;
  const strike = isHighlight ? cfg.highlightFontStrikeThrough : cfg.fontStrikeThrough;
  const color = isHighlight ? cfg.highlightColor : cfg.color;
  const stroke = isHighlight ? cfg.highlightStrokeColor : cfg.strokeColor;
  const strokeWidth = isHighlight ? cfg.highlightStrokeWidthPx : cfg.strokeWidthPx;
  return `<div class="overlay-type-card${isHighlight ? ' highlight' : isTitle ? ' title' : ''}">
    <h5>${esc(tr(isHighlight ? 'textStyle.highlightedText' : isTitle ? 'subtitler.videoTitleLabel' : 'textStyle.normalText'))}</h5>
    <label><span>${esc(tr('textStyle.font'))}</span><span class="overlay-font-line"><select class="select" id="${id}Font">${overlayFontOptions(font, { inherit: isHighlight })}</select><button type="button" class="mini-btn" data-sub-import-font="${kind}">${esc(tr('common.import'))}</button></span></label>
    <label><span>${esc(tr('textStyle.size'))}</span><input type="number" id="${id}Size" min="8" max="300" step="1" value="${size}"></label>
    <label><span>${esc(tr('textStyle.weight'))}</span><select class="select" id="${id}Weight">${[400, 500, 600, 700, 800, 900].map((value) => `<option value="${value}"${value === weight ? ' selected' : ''}>${value}</option>`).join('')}</select></label>
    <label><span>${esc(tr('textStyle.letterCase'))}</span><select class="select" id="${id}Transform">${[['none', tr('textStyle.asWritten')], ['uppercase', tr('textStyle.uppercase')], ['lowercase', tr('textStyle.lowercase')], ['capitalize', tr('textStyle.capitalize')]].map(([value, label]) => `<option value="${value}"${value === (transform || 'none') ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
    <div class="overlay-format-options"><label><input type="checkbox" id="${id}Italic"${italic ? ' checked' : ''}> <em>${esc(tr('textStyle.italic'))}</em></label><label><input type="checkbox" id="${id}Underline"${underline ? ' checked' : ''}> <u>${esc(tr('textStyle.underline'))}</u></label><label><input type="checkbox" id="${id}Strike"${strike ? ' checked' : ''}> <s>${esc(tr('textStyle.strike'))}</s></label></div>
    <label><span>${esc(tr('textStyle.color'))}</span><input type="color" id="${id}Color" value="${esc(color || '#ffffff')}"></label>
    <label><span>${esc(tr('textStyle.strokeColor'))}</span><input type="color" id="${id}Stroke" value="${esc(stroke || '#000000')}"></label>
    <label><span>${esc(tr('textStyle.strokeWidth'))}</span><input type="number" id="${id}StrokeW" min="0" max="30" step="0.5" value="${strokeWidth || 0}"></label>
  </div>`;
}

function subtitlerLineMarkup(line, index) {
  return `<div class="subtitler-line" data-sub-line="${esc(line.id)}">
    <b class="subtitler-line-index">${index + 1}</b>
    <label><span>${esc(tr('subtitler.start'))}</span><input type="number" data-sub-start min="0" step="0.01" value="${Number(line.start).toFixed(2)}"></label>
    <label><span>${esc(tr('subtitler.end'))}</span><input type="number" data-sub-end min="0" step="0.01" value="${Number(line.end).toFixed(2)}"></label>
    <label class="subtitler-line-text"><span>${line.speakerId ? `${esc(line.speakerId)} · ` : ''}${esc(tr('subtitler.interpretedText'))}</span><textarea data-sub-text rows="2" maxlength="2000">${esc(line.text)}</textarea></label>
    <button type="button" class="icon-btn" data-sub-remove-line title="${esc(tr('subtitler.removeLine'))}">${IC('trash')}</button>
  </div>`;
}

function readSubtitlerLines(root, originalLines) {
  return [...root.querySelectorAll('[data-sub-line]')].map((row, index) => {
    const previous = originalLines.find((line) => line.id === row.dataset.subLine) || {};
    const start = Math.max(0, Number(row.querySelector('[data-sub-start]').value) || 0);
    const end = Math.max(start + .04, Number(row.querySelector('[data-sub-end]').value) || start + .04);
    return { ...previous, id: previous.id || `line-${index + 1}`, start, end, text: row.querySelector('[data-sub-text]').value.trim() };
  }).filter((line) => line.text);
}

function subtitleSrtTime(seconds) {
  const totalMs = Math.max(0, Math.round((Number(seconds) || 0) * 1000));
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const millis = totalMs % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

function downloadSubtitleFile({ name, extension, content, mime }) {
  const safeName = String(name || 'subtitulos')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').replace(/\s+/g, ' ').trim()
    .slice(0, 120) || 'subtitulos';
  const blob = new Blob([`\uFEFF${content}`], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.${extension}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function saveSubtitler(patch = {}, { rerender = false } = {}) {
  const previous = state.subtitler || {};
  state.subtitler = await api('/api/subtitler', {
    method: 'PUT', task: false,
    body: {
      projectId: previous.activeProjectId || previous.id,
      ...patch,
      config: patch.config ? { ...(previous.config || {}), ...patch.config } : undefined
    }
  });
  if (rerender) renderSubtitler();
  return state.subtitler;
}

function renderSubtitler() {
  const root = $('#subtitlerRoot');
  const studio = state.subtitler;
  if (!root || !studio) return;
  const ov = { ...(studio.config?.overlay || {}) };
  const titleOv = { ...DEFAULT_TITLE_OVERLAY, ...(studio.config?.titleOverlay || {}) };
  const dynamicText = { enabled: true, titleAnimation: 'rise', captionAnimation: 'word-pop', wordsPerPage: 5, ...(studio.config?.dynamicText || {}) };
  const videos = state.assets.video || [];
  const source = videos.find((video) => video.key === studio.sourceVideoKey);
  const latest = studio.outputs?.[0];
  const projects = studio.projects || [];
  const transcriptStatus = studio.transcript
    ? tr('subtitler.transcript.status', {
      lines: trn('subtitler.lineCount', studio.lines.length),
      language: studio.transcript.languageCode || tr('subtitler.transcript.detectedLanguage'),
      probability: studio.transcript.languageProbability ? ` · ${Math.round(studio.transcript.languageProbability * 100)}%` : '',
      date: fmtDate(studio.transcript.transcribedAt)
    })
    : tr('subtitler.transcript.notTranscribed');
  root.innerHTML = `<section class="work-panel subtitler-project-panel">
    <div class="subtitler-project-copy"><h3>${esc(tr('subtitler.project.title'))}</h3><span class="hint">${esc(tr('subtitler.project.hint'))}</span></div>
    <label><span>${esc(tr('subtitler.project.saved'))}</span><select class="select" id="subProjectSelect">${projects.map((project) => `<option value="${esc(project.id)}"${project.id === studio.activeProjectId ? ' selected' : ''}>${esc(project.name)}${project.lineCount ? ` · ${esc(trn('subtitler.lineCount', project.lineCount))}` : ''}</option>`).join('')}</select></label>
    <label><span>${esc(tr('common.name'))}</span><input type="text" id="subProjectName" maxlength="160" value="${esc(studio.name || '')}" placeholder="${esc(tr('subtitler.project.namePlaceholder'))}"></label>
    <div class="subtitler-project-actions"><button type="button" class="mini-btn" id="subProjectNew">${IC('plus')} ${esc(tr('common.new'))}</button><button type="button" class="mini-btn accent" id="subProjectSave">${IC('save')} ${esc(tr('subtitler.project.save'))}</button><button type="button" class="mini-btn danger" id="subProjectDelete"${projects.length <= 1 ? ' disabled' : ''}>${IC('trash')} ${esc(tr('common.delete'))}</button></div>
    <span class="subtitler-motion-badge${dynamicText.enabled ? ' active' : ''}">${IC('spark')} ${esc(tr(dynamicText.enabled ? 'subtitler.animations.active' : 'subtitler.animations.disabled'))}</span>
  </section>
  <div class="subtitler-source-grid">
    <section class="work-panel subtitler-source-panel">
      <div class="work-panel-heading"><div><h3>${esc(tr('subtitler.source.title'))}</h3><span class="hint">${esc(tr('subtitler.source.hint'))}</span></div></div>
      <label><span>${esc(tr('common.video'))}</span><select class="select" id="subSourceVideo"><option value="">— ${esc(tr('subtitler.source.chooseVideo'))} —</option>${videos.map((video) => `<option value="${esc(video.key)}"${video.key === studio.sourceVideoKey ? ' selected' : ''}>${esc(video.name)}</option>`).join('')}</select></label>
      ${source ? `<video src="${fileUrl(source.key)}" controls preload="metadata"></video><span class="hint">${esc(source.name)}</span>` : `<div class="empty-note">${esc(tr('subtitler.source.empty'))}</div>`}
    </section>
    <section class="work-panel subtitler-transcribe-panel">
      <div class="work-panel-heading"><div><h3>${esc(tr('subtitler.transcript.title'))}</h3><span class="hint">${esc(tr('subtitler.transcript.hint'))}</span></div></div>
      <div class="subtitler-transcribe-controls">
        <label><span>${esc(tr('subtitler.transcript.language'))}</span><select class="select" id="subLanguage"><option value=""${studio.languageCode ? '' : ' selected'}>${esc(tr('subtitler.transcript.autoDetect'))}</option><option value="spa"${studio.languageCode === 'spa' ? ' selected' : ''}>Español</option><option value="eng"${studio.languageCode === 'eng' ? ' selected' : ''}>English</option><option value="por"${studio.languageCode === 'por' ? ' selected' : ''}>Português</option></select></label>
        <label class="poser-toggle"><input type="checkbox" id="subNoVerbatim"${studio.noVerbatim !== false ? ' checked' : ''}> ${esc(tr('subtitler.transcript.cleanDisfluencies'))}</label>
        <button type="button" class="generate-btn small" id="subTranscribe"${source ? '' : ' disabled'}>${IC('mic')} ${esc(tr(studio.transcript ? 'subtitler.transcript.retranscribe' : 'subtitler.transcript.extractAndTranscribe'))}</button>
      </div>
      <span class="work-stage-status" id="subTranscriptStatus">${esc(transcriptStatus)}</span>
    </section>
  </div>
  <section class="work-panel subtitler-lines-panel">
    <div class="work-panel-heading"><div><h3>${esc(tr('subtitler.lines.title'))}</h3><span class="hint">${esc(tr('subtitler.lines.hint'))}</span></div><div class="subtitler-line-actions"><button type="button" class="mini-btn" id="subExportTxt"${studio.lines.length ? '' : ' disabled'}>${IC('download')} TXT</button><button type="button" class="mini-btn" id="subExportSrt"${studio.lines.length ? '' : ' disabled'}>${IC('download')} SRT</button><button type="button" class="mini-btn" id="subAddLine">${IC('plus')} ${esc(tr('subtitler.line'))}</button><button type="button" class="mini-btn accent" id="subSaveLines"${studio.lines.length ? '' : ' disabled'}>${IC('save')} ${esc(tr('subtitler.lines.saveCorrections'))}</button></div></div>
    <div class="subtitler-lines">${studio.lines.length ? studio.lines.map(subtitlerLineMarkup).join('') : `<div class="empty-note">${esc(tr('subtitler.lines.empty'))}</div>`}</div>
  </section>
  <section class="work-panel subtitler-style-panel">
    <div class="overlay-preset-bar"><div><h4>${esc(tr('subtitler.style.title'))}</h4><span class="hint">${esc(tr('subtitler.style.hint'))}</span></div><select class="select" id="subPreset">${overlayPresetOptions()}</select><button type="button" class="mini-btn" id="subPresetApply" disabled>${IC('check')} ${esc(tr('common.apply'))}</button><button type="button" class="mini-btn accent" id="subPresetSave">${IC('save')} ${esc(tr('textStyle.presets.saveCurrent'))}</button><button type="button" class="mini-btn danger" id="subPresetDelete" disabled title="${esc(tr('common.delete'))}">${IC('trash')}</button></div>
    <div class="dynamic-text-panel${dynamicText.enabled ? ' enabled' : ''}" id="subDynamicPanel"><div class="dynamic-text-head"><div><h4>${esc(tr('textStyle.motion.title'))}</h4><span class="hint">${esc(tr('subtitler.animations.hint'))}</span></div><label class="poser-toggle"><input type="checkbox" id="subDynamicEnabled"${dynamicText.enabled ? ' checked' : ''}> ${esc(tr('subtitler.animations.enable'))}</label></div><div class="dynamic-text-grid">
      <label><span>${esc(tr('textStyle.motion.titleAnimation'))}</span><select class="select" id="subTitleAnimation"><option value="rise"${dynamicText.titleAnimation === 'rise' ? ' selected' : ''}>${esc(tr('textStyle.motion.rise'))}</option><option value="slam"${dynamicText.titleAnimation === 'slam' ? ' selected' : ''}>${esc(tr('textStyle.motion.slam'))}</option><option value="typewriter"${dynamicText.titleAnimation === 'typewriter' ? ' selected' : ''}>${esc(tr('textStyle.motion.typewriter'))}</option></select></label>
      <label><span>${esc(tr('textStyle.motion.captionAnimation'))}</span><select class="select" id="subCaptionAnimation"><option value="word-pop"${dynamicText.captionAnimation === 'word-pop' ? ' selected' : ''}>${esc(tr('textStyle.motion.wordPop'))}</option><option value="karaoke"${dynamicText.captionAnimation === 'karaoke' ? ' selected' : ''}>${esc(tr('textStyle.motion.karaoke'))}</option><option value="bounce"${dynamicText.captionAnimation === 'bounce' ? ' selected' : ''}>${esc(tr('textStyle.motion.bounce'))}</option></select></label>
      <label><span>${esc(tr('textStyle.motion.wordsPerGroup'))}</span><input type="number" id="subWordsPerPage" min="1" max="12" value="${dynamicText.wordsPerPage}"></label>
    </div></div>
    <h4>${esc(tr('textStyle.title'))}</h4><div class="overlay-typography-grid">${subtitlerTypeCard('normal', ov)}${subtitlerTypeCard('highlight', ov)}</div>
    <div class="overlay-layout-controls"><label><span>${esc(tr('textStyle.verticalPosition'))}</span><select class="select" id="subOvPos">${[['top', tr('textStyle.top')], ['center', tr('textStyle.center')], ['bottom', tr('textStyle.bottom')]].map(([value, label]) => `<option value="${value}"${value === ov.position ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label><span>${esc(tr('subtitler.alignment'))}</span><select class="select" id="subOvAlign">${[['left', tr('textStyle.left')], ['center', tr('textStyle.center')], ['right', tr('textStyle.right')]].map(([value, label]) => `<option value="${value}"${value === ov.align ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label><span>${esc(tr('textStyle.maxWidth'))}</span><input type="number" id="subOvMaxWidth" min="20" max="100" value="${ov.maxWidthPct || 88}"></label><button type="button" class="mini-btn" id="subOvCenter">${esc(tr('textStyle.centerHorizontally'))}</button><label class="poser-toggle"><input type="checkbox" id="subOvBg"${ov.bg ? ' checked' : ''}> ${esc(tr('textStyle.backgroundBox'))}</label></div>
    <div class="title-overlay-panel${titleOv.enabled ? ' enabled' : ''}" id="subTitlePanel"><div class="title-overlay-heading"><div><h4>${esc(tr('subtitler.videoTitleLabel'))}</h4><span class="hint">${esc(tr('subtitler.titleHint'))}</span></div><label class="poser-toggle"><input type="checkbox" id="subTitleEnabled"${titleOv.enabled ? ' checked' : ''}> ${esc(tr('textStyle.includeTitle'))}</label></div><label><span>${esc(tr('subtitler.titleText'))}</span><input type="text" id="subTitleText" maxlength="300" value="${esc(titleOv.text || '')}" placeholder="${esc(tr('subtitler.videoTitle'))}"></label><div class="overlay-typography-grid single">${subtitlerTypeCard('title', titleOv)}</div><div class="overlay-layout-controls"><label><span>${esc(tr('textStyle.verticalPosition'))}</span><select class="select" id="subTitlePos">${[['top', tr('textStyle.top')], ['center', tr('textStyle.center')], ['bottom', tr('textStyle.bottom')]].map(([value, label]) => `<option value="${value}"${value === titleOv.position ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label><span>${esc(tr('subtitler.alignment'))}</span><select class="select" id="subTitleAlign">${[['left', tr('textStyle.left')], ['center', tr('textStyle.center')], ['right', tr('textStyle.right')]].map(([value, label]) => `<option value="${value}"${value === titleOv.align ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label><span>${esc(tr('textStyle.maxWidth'))}</span><input type="number" id="subTitleMaxWidth" min="20" max="100" value="${titleOv.maxWidthPct || 88}"></label><button type="button" class="mini-btn" id="subTitleCenter">${esc(tr('textStyle.centerHorizontally'))}</button><label class="poser-toggle"><input type="checkbox" id="subTitleBg"${titleOv.bg ? ' checked' : ''}> ${esc(tr('textStyle.backgroundBox'))}</label></div></div>
    <input type="file" id="subFontFile" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" hidden>
    <div class="ov-preview subtitler-preview" id="subPreview" style="aspect-ratio:${source ? '9/16' : '9/16'}">${source ? `<video class="ov-preview-bg" src="${fileUrl(source.key)}" muted loop autoplay playsinline></video>` : ''}<div class="ov-title" id="subPreviewTitle">${esc(titleOv.text || '')}</div><div class="ov-text" id="subPreviewText"><span class="ov-normal">${esc(tr('textStyle.previewBefore'))}</span><span class="ov-hl">${esc(tr('textStyle.previewHighlight'))}</span><span class="ov-normal">${esc(tr('subtitler.previewAfter'))}</span></div></div>
  </section>
  <section class="work-panel subtitler-render-panel"><div><h3>${esc(tr('subtitler.render.title'))}</h3><p>${esc(tr('subtitler.render.hint'))}</p><span class="hint" id="subRenderStatus">${latest ? esc(tr('subtitler.render.latest', { words: trn('subtitler.wordCount', latest.wordCount), date: fmtDate(latest.renderedAt) })) : esc(tr('subtitler.render.none'))}</span></div><button type="button" class="generate-btn" id="subRender"${source && studio.lines.length ? '' : ' disabled'}>${IC('film')} ${esc(tr('subtitler.render.button'))}</button>${latest ? `<div class="final-assembly-preview"><video src="${fileUrl(latest.videoKey)}" controls preload="metadata"></video><button type="button" class="mini-btn" data-open-asset="${esc(latest.videoKey)}">${esc(tr('subtitler.render.openResult'))}</button></div>` : ''}</section>`;

  const preview = $('#subPreview'), previewText = $('#subPreviewText'), previewTitle = $('#subPreviewTitle');
  const updatePreview = () => {
    applySubtitlePreviewStyles({ preview, text: previewText, titleText: previewTitle, overlay: ov, titleOverlay: titleOv, visibleTitle: titleOv.text || tr('subtitler.videoTitle') });
    $('#subDynamicPanel').classList.toggle('enabled', dynamicText.enabled);
    $('#subTitlePanel').classList.toggle('enabled', titleOv.enabled);
    const motionBadge = root.querySelector('.subtitler-motion-badge');
    motionBadge?.classList.toggle('active', dynamicText.enabled);
    if (motionBadge) motionBadge.innerHTML = `${IC('spark')} ${tr(dynamicText.enabled ? 'subtitler.animations.active' : 'subtitler.animations.disabled')}`;
  };
  const config = () => ({ overlay: ov, titleOverlay: titleOv, dynamicText });
  const persistConfig = () => saveSubtitler({ config: config() });
  const projectSnapshot = () => ({
    name: $('#subProjectName').value.trim() || studio.name || tr('subtitler.project.defaultName'),
    lines: readSubtitlerLines(root, studio.lines),
    config: config()
  });
  $('#subProjectSelect').addEventListener('change', async (event) => {
    const nextId = event.target.value;
    try {
      await saveSubtitler(projectSnapshot());
      state.subtitler = await api(`/api/subtitler/projects/${nextId}/open`, { method: 'POST', task: false });
      renderSubtitler();
    } catch (error) { toast(error.message, 'err'); }
  });
  $('#subProjectName').addEventListener('change', async () => {
    try { await saveSubtitler({ name: $('#subProjectName').value.trim() || studio.name }, { rerender: true }); }
    catch (error) { toast(error.message, 'err'); }
  });
  $('#subProjectSave').addEventListener('click', async () => {
    try { await saveSubtitler(projectSnapshot()); toast(tr('subtitler.project.savedToast'), 'ok'); }
    catch (error) { toast(error.message, 'err'); }
  });
  $('#subProjectNew').addEventListener('click', async () => {
    const name = window.prompt(tr('subtitler.project.newNamePrompt'), tr('subtitler.project.newDefaultName'));
    if (!name?.trim()) return;
    try {
      await saveSubtitler(projectSnapshot());
      state.subtitler = await api('/api/subtitler/projects', { method: 'POST', body: { name: name.trim() }, task: false });
      renderSubtitler();
      toast(tr('subtitler.project.created'), 'ok');
    } catch (error) { toast(error.message, 'err'); }
  });
  $('#subProjectDelete').addEventListener('click', async () => {
    if (!confirm(tr('subtitler.project.deleteConfirm', { name: studio.name }))) return;
    try {
      state.subtitler = await api(`/api/subtitler/projects/${studio.activeProjectId}`, { method: 'DELETE', task: false });
      renderSubtitler();
      toast(tr('subtitler.project.deleted'));
    } catch (error) { toast(error.message, 'err'); }
  });
  const bind = (id, target, prop, transform = (value) => value) => {
    const element = $('#' + id);
    element.addEventListener('input', () => { target[prop] = transform(element.type === 'checkbox' ? element.checked : element.value); updatePreview(); });
    element.addEventListener('change', persistConfig);
  };
  bind('subDynamicEnabled', dynamicText, 'enabled'); bind('subTitleAnimation', dynamicText, 'titleAnimation'); bind('subCaptionAnimation', dynamicText, 'captionAnimation'); bind('subWordsPerPage', dynamicText, 'wordsPerPage', (value) => Math.max(1, Math.min(12, Number(value) || 5)));
  [['subOvFont', 'font'], ['subOvSize', 'fontSizePx', Number], ['subOvWeight', 'fontWeight', Number], ['subOvTransform', 'textTransform'], ['subOvItalic', 'fontItalic'], ['subOvUnderline', 'fontUnderline'], ['subOvStrike', 'fontStrikeThrough'], ['subOvColor', 'color'], ['subOvStroke', 'strokeColor'], ['subOvStrokeW', 'strokeWidthPx', Number], ['subOvHlFont', 'highlightFont'], ['subOvHlSize', 'highlightFontSizePx', Number], ['subOvHlWeight', 'highlightFontWeight', Number], ['subOvHlTransform', 'highlightTextTransform'], ['subOvHlItalic', 'highlightFontItalic'], ['subOvHlUnderline', 'highlightFontUnderline'], ['subOvHlStrike', 'highlightFontStrikeThrough'], ['subOvHlColor', 'highlightColor'], ['subOvHlStroke', 'highlightStrokeColor'], ['subOvHlStrokeW', 'highlightStrokeWidthPx', Number], ['subOvAlign', 'align'], ['subOvMaxWidth', 'maxWidthPct', Number], ['subOvBg', 'bg']].forEach(([id, prop, transform]) => bind(id, ov, prop, transform));
  [['subTitleEnabled', 'enabled'], ['subTitleText', 'text'], ['subTitleFont', 'font'], ['subTitleSize', 'fontSizePx', Number], ['subTitleWeight', 'fontWeight', Number], ['subTitleTransform', 'textTransform'], ['subTitleItalic', 'fontItalic'], ['subTitleUnderline', 'fontUnderline'], ['subTitleStrike', 'fontStrikeThrough'], ['subTitleColor', 'color'], ['subTitleStroke', 'strokeColor'], ['subTitleStrokeW', 'strokeWidthPx', Number], ['subTitleAlign', 'align'], ['subTitleMaxWidth', 'maxWidthPct', Number], ['subTitleBg', 'bg']].forEach(([id, prop, transform]) => bind(id, titleOv, prop, transform));
  const setPosition = (selectId, target, top, bottom) => { target.position = $('#' + selectId).value; target.y = target.position === 'top' ? top : target.position === 'center' ? 50 : bottom; target.x = 50; updatePreview(); persistConfig(); };
  $('#subOvPos').addEventListener('change', () => setPosition('subOvPos', ov, 12, 88));
  $('#subTitlePos').addEventListener('change', () => setPosition('subTitlePos', titleOv, 14, 86));
  $('#subOvCenter').addEventListener('click', () => { ov.x = 50; updatePreview(); persistConfig(); });
  $('#subTitleCenter').addEventListener('click', () => { titleOv.x = 50; updatePreview(); persistConfig(); });

  $('#subSourceVideo').addEventListener('change', async (event) => {
    const picked = videos.find((video) => video.key === event.target.value);
    await saveSubtitler({ sourceVideoKey: picked?.key || '', sourceName: picked?.name || '', transcript: null, lines: [] }, { rerender: true });
  });
  $('#subTranscribe').addEventListener('click', async (event) => {
    const button = event.currentTarget; button.disabled = true;
    try {
      state.subtitler = await api('/api/subtitler/transcribe', { method: 'POST', body: { projectId: studio.activeProjectId, sourceVideoKey: studio.sourceVideoKey, languageCode: $('#subLanguage').value, noVerbatim: $('#subNoVerbatim').checked } });
      renderSubtitler(); toast(tr('subtitler.transcript.completed'), 'ok');
    } catch (error) { button.disabled = false; toast(error.message, 'err'); }
  });
  const saveLines = async () => { studio.lines = readSubtitlerLines(root, studio.lines); await saveSubtitler({ lines: studio.lines }); toast(tr('subtitler.lines.saved')); };
  $('#subSaveLines').addEventListener('click', saveLines);
  $('#subExportTxt').addEventListener('click', () => {
    const lines = readSubtitlerLines(root, studio.lines);
    if (!lines.length) return toast(tr('subtitler.lines.noneToExport'), 'err');
    downloadSubtitleFile({
      name: $('#subProjectName').value.trim() || studio.name,
      extension: 'txt',
      mime: 'text/plain',
      content: lines.map((line) => line.text).join('\r\n')
    });
    toast(tr('subtitler.lines.exportedTxt'), 'ok');
  });
  $('#subExportSrt').addEventListener('click', () => {
    const lines = readSubtitlerLines(root, studio.lines);
    if (!lines.length) return toast(tr('subtitler.lines.noneToExport'), 'err');
    downloadSubtitleFile({
      name: $('#subProjectName').value.trim() || studio.name,
      extension: 'srt',
      mime: 'application/x-subrip',
      content: lines.map((line, index) => `${index + 1}\r\n${subtitleSrtTime(line.start)} --> ${subtitleSrtTime(line.end)}\r\n${line.text}`).join('\r\n\r\n') + '\r\n'
    });
    toast(tr('subtitler.lines.exportedSrt'), 'ok');
  });
  root.querySelectorAll('[data-sub-remove-line]').forEach((button) => button.addEventListener('click', async () => { button.closest('[data-sub-line]').remove(); await saveLines(); renderSubtitler(); }));
  $('#subAddLine').addEventListener('click', async () => { const last = studio.lines.at(-1); studio.lines.push({ id: `line-${Date.now()}`, start: last?.end || 0, end: (last?.end || 0) + 2, text: tr('subtitler.lines.newLine'), sourceText: '', sourceWords: [] }); await saveSubtitler({ lines: studio.lines }, { rerender: true }); });
  $('#subRender').addEventListener('click', async (event) => {
    const button = event.currentTarget; button.disabled = true;
    try {
      const lines = readSubtitlerLines(root, studio.lines);
      state.subtitler = await api('/api/subtitler/render', { method: 'POST', body: { projectId: studio.activeProjectId, sourceVideoKey: studio.sourceVideoKey, lines, config: config() } });
      await refreshAssets(); renderSubtitler(); toast(tr('subtitler.render.completed'), 'ok');
    } catch (error) { button.disabled = false; toast(error.message, 'err'); }
  });
  $('#subPreset').addEventListener('change', (event) => { const enabled = Boolean(event.target.value); $('#subPresetApply').disabled = !enabled; $('#subPresetDelete').disabled = !enabled; });
  $('#subPresetApply').addEventListener('click', async () => { const preset = state.overlayPresets.find((item) => item.id === $('#subPreset').value); if (!preset) return; Object.assign(ov, preset.overlay || {}); Object.assign(titleOv, preset.titleOverlay || {}); Object.assign(dynamicText, preset.dynamicText || {}); await saveSubtitler({ config: config() }, { rerender: true }); });
  $('#subPresetSave').addEventListener('click', async () => { const name = window.prompt(tr('textStyle.presets.namePrompt')); if (!name?.trim()) return; const item = await api('/api/overlay-presets', { method: 'POST', body: { name: name.trim(), overlay: ov, titleOverlay: titleOv, dynamicText } }); state.overlayPresets.unshift(item); renderSubtitler(); toast(tr('textStyle.presets.saved', { name: item.name })); });
  $('#subPresetDelete').addEventListener('click', async () => { const preset = state.overlayPresets.find((item) => item.id === $('#subPreset').value); if (!preset || !confirm(tr('textStyle.presets.deleteConfirm', { name: preset.name }))) return; await api(`/api/overlay-presets/${preset.id}`, { method: 'DELETE' }); state.overlayPresets = state.overlayPresets.filter((item) => item.id !== preset.id); renderSubtitler(); });
  let fontTarget = 'normal';
  root.querySelectorAll('[data-sub-import-font]').forEach((button) => button.addEventListener('click', () => { fontTarget = button.dataset.subImportFont; $('#subFontFile').value = ''; $('#subFontFile').click(); }));
  $('#subFontFile').addEventListener('change', async (event) => { const file = event.target.files?.[0]; if (!file) return; const font = await api('/api/fonts', { method: 'POST', body: { fileName: file.name, name: file.name.replace(/\.[^.]+$/, ''), dataUrl: await readFileAsDataUrl(file) } }); state.fonts.unshift(font); await registerCustomFont(font); if (fontTarget === 'title') titleOv.font = font.family; else if (fontTarget === 'highlight') ov.highlightFont = font.family; else ov.font = font.family; await saveSubtitler({ config: config() }, { rerender: true }); });
  const makeDraggable = (element, target) => { let dragging = false; element.addEventListener('pointerdown', (event) => { dragging = true; element.setPointerCapture(event.pointerId); event.preventDefault(); }); element.addEventListener('pointermove', (event) => { if (!dragging) return; const rect = preview.getBoundingClientRect(); target.x = Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100)); target.y = Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100)); updatePreview(); }); const end = () => { if (!dragging) return; dragging = false; persistConfig(); }; element.addEventListener('pointerup', end); element.addEventListener('pointercancel', end); };
  makeDraggable(previewText, ov); makeDraggable(previewTitle, titleOv);
  const previewVideo = preview.querySelector('video');
  previewVideo?.addEventListener('loadedmetadata', () => {
    if (previewVideo.videoWidth && previewVideo.videoHeight) {
      preview.style.aspectRatio = `${previewVideo.videoWidth}/${previewVideo.videoHeight}`;
      updatePreview();
    }
  });
  bindAssetOpeners(root);
  requestAnimationFrame(updatePreview);
  if (window.ResizeObserver) new ResizeObserver(updatePreview).observe(preview);
}

$('#subtitlerUpload').addEventListener('click', () => { $('#subtitlerVideoInput').value = ''; $('#subtitlerVideoInput').click(); });
$('#subtitlerVideoInput').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 100 * 1024 * 1024) return toast(tr('subtitler.uploadTooLarge'), 'err');
  try {
    const uploaded = await api('/api/assets/visual', { method: 'POST', body: { name: file.name, dataUrl: await readFileAsDataUrl(file), category: 'Subtitulador', tags: ['subtitulado'] } });
    await refreshAssets();
    await saveSubtitler({ sourceVideoKey: uploaded.key, sourceName: uploaded.name, transcript: null, lines: [] }, { rerender: true });
    toast(tr('subtitler.uploaded'), 'ok');
  } catch (error) { toast(error.message, 'err'); }
});

// ---------------------------------------------------------------------------
// consumo y precios
// ---------------------------------------------------------------------------

function imgPrice(modelId, res) {
  const t = state.pricing?.image?.[modelId] || {};
  return t[res] ?? t.auto ?? t['1K'] ?? Object.values(t)[0] ?? 0;
}

// HappyWan bills the output plus the input video: an edit about doubles the source, an extension
// bills what it returns and automatic length assumes the 45 s maximum. Unknown clips count 10 s.
function happyWanBilledSeconds(model) {
  const sourceSeconds = Math.min(45, state.refs.filter((ref) => referenceKind(ref) === 'video')
    .reduce((sum, ref) => sum + (Number(ref.seconds) || 10), 0));
  const output = state.video.duration === -1 ? Math.max(...model.durations) : state.video.duration;
  if (state.video.mode === 'edit') return sourceSeconds * 2;
  if (state.video.mode === 'extend') return output;
  return output + (state.video.mode === 'reference' ? sourceSeconds : 0);
}

function updateEstimate() {
  const el = $('#costEstimate');
  if (!state.pricing) { el.textContent = ''; return; }
  if (state.mode === 'image') {
    const referenceCost = (state.pricing.image?.[state.modelId]?.inputPerImage || 0) * state.refs.length;
    const p = imgPrice(state.modelId, state.resolution) * state.batch + referenceCost * (currentModel()?.nativeBatch ? 1 : state.batch);
    el.textContent = p ? `≈ $${p.toFixed(3)}` : currentModel()?.provider === 'siray' ? tr('siray.unknownPrice') : '';
  } else if (state.mode === 'video') {
    const model = currentVideoModel();
    if (model?.provider === 'heygen') {
      if (state.video.heygenAuthMode === 'oauth') {
        el.textContent = tr('create.estimate.heygenPlan');
      } else {
        const seconds = Math.max(1, Math.ceil(promptBox.value.trim().length / 14));
        const amount = seconds * Number(model.apiPricePerSecond || 0);
        el.textContent = `≈ $${amount.toFixed(3)} (~${seconds}s)`;
      }
      return;
    }
    const t = state.pricing.video?.[state.video.modelId] || {};
    if (model?.pricedPerClip) {
      const clip = Number(state.refs.some(ref => referenceKind(ref) === 'audio') ? t.clipWithAudio : t.clip) || 0;
      el.textContent = clip ? `≈ $${clip.toFixed(3)} (${tr('nezhagate.perClip')})` : '';
      return;
    }
    const perSec = t[state.video.resolution] ?? Object.values(t)[0] ?? 0;
    const wanInputEstimate = model?.provider === 'wan' && state.refs.some(ref => referenceKind(ref) === 'video') ? 15 : 0;
    const estimatedSeconds = model?.happywan ? happyWanBilledSeconds(model)
      : state.video.duration === -1 ? 30 : model?.provider === 'wan' ? Math.min(30, state.video.duration + wanInputEstimate) : state.video.duration;
    const sirayInputSeconds = model?.provider === 'siray' && model.family === 'Wan' && state.refs.some(ref => referenceKind(ref) === 'video') ? 5 : 0;
    const sirayExtraImages = model?.id === 'siray-minimax-h3-spicy' ? Math.max(0, state.refs.filter(ref => referenceKind(ref) === 'image').length - 5) * 0.4 : 0;
    const p = perSec * (estimatedSeconds + sirayInputSeconds) + sirayExtraImages;
    el.textContent = p ? `≈ $${p.toFixed(3)} (${videoDurationLabel(model, state.video.duration)})` : '';
  } else if (state.mode === 'music') {
    const perTrack = state.pricing.music?.perTrack ?? 0;
    el.textContent = perTrack ? `≈ $${(perTrack * 2).toFixed(3)} (${tr('create.estimate.variants')})` : '';
  } else if (state.mode === 'comfyui') {
    el.textContent = tr('create.estimate.localFree');
  } else {
    const per1k = state.pricing.audio?.[state.audioModelId]?.per1kChars
      ?? state.pricing.audio?.['eleven-v3']?.per1kChars
      ?? 0;
    const chars = promptBox.value.length;
    el.textContent = chars
      ? `≈ $${((chars / 1000) * per1k).toFixed(3)} (${tr('create.estimate.charactersShort', { count: i18n?.formatNumber(chars) ?? chars })})`
      : tr('create.estimate.perCharacters', { price: per1k.toFixed(2) });
  }
}

const fmtUsd = (n) => `$${(n || 0).toFixed(n >= 10 ? 2 : 3)}`;

async function loadCosts() {
  let data;
  try {
    data = await api('/api/costs');
  } catch (e) {
    return toast(e.message, 'err');
  }
  state.pricing = data.pricing;
  updateEstimate();

  const [y, m] = data.currentMonth.split('-');
  const monthName = new Date(Number(y), Number(m) - 1).toLocaleString(i18n.localeTag(), { month: 'long', year: 'numeric' });
  $('#costsSummary').innerHTML = `
    <div class="cost-tile">
      <div class="ct-label">${esc(tr('costs.thisMonth'))}</div>
      <div class="ct-value">${fmtUsd(data.currentMonthTotal)}</div>
      <div class="ct-sub">${esc(monthName)}</div>
    </div>
    <div class="cost-tile">
      <div class="ct-label">${esc(tr('costs.historicalTotal'))}</div>
      <div class="ct-value">${fmtUsd(data.total)}</div>
      <div class="ct-sub">${esc(tr('costs.sinceStarted'))}</div>
    </div>
    <div class="cost-tile">
      <div class="ct-label">${esc(tr('costs.registeredOperations'))}</div>
      <div class="ct-value">${data.recent.length >= 100 ? '100+' : data.recent.length}</div>
      <div class="ct-sub">${esc(tr('costs.estimatesDisclaimer'))}</div>
    </div>`;

  const byModel = Object.entries(data.byModelThisMonth).sort((a, b) => b[1].cost - a[1].cost);
  $('#costsByModel').innerHTML = byModel.length
    ? byModel.map(([k, v]) => `<div class="cost-row">
        <span class="cr-label">${esc(k)}<span class="cr-sub">×${v.count}</span></span>
        <span class="cr-value">${fmtUsd(v.cost)}</span></div>`).join('')
    : `<div class="empty-note" style="padding:8px 0">${esc(tr('costs.noUsageThisMonth'))}</div>`;

  const byMonth = Object.entries(data.byMonth).sort((a, b) => b[0].localeCompare(a[0], i18n.localeTag()));
  $('#costsByMonth').innerHTML = byMonth.length
    ? byMonth.map(([k, v]) => `<div class="cost-row"><span class="cr-label">${esc(k)}</span><span class="cr-value">${fmtUsd(v)}</span></div>`).join('')
    : `<div class="empty-note" style="padding:8px 0">${esc(tr('costs.noRecords'))}</div>`;

  const pricingNote = data.pricing.note === 'Editado a mano'
    ? tr('costs.manuallyEdited')
    : data.pricing.note === 'Actualizado por OpenAI (búsqueda web)'
      ? tr('costs.updatedByOpenAI')
      : data.pricing.note === 'Valores iniciales estimados — actualizalos con el botón de OpenAI o a mano.'
        ? tr('costs.initialValuesNote')
        : data.pricing.note || '';
  $('#pricingUpdated').textContent = data.pricing.updatedAt
    ? `· ${esc(pricingNote)} · ${fmtDate(data.pricing.updatedAt)}`
    : `· ${esc(tr('costs.initialEstimatedValues'))}`;

  let rows = '';
  for (const [modelId, table] of Object.entries(data.pricing.image)) {
    const name = state.models.find((x) => x.id === modelId)?.name || modelId;
    rows += `<div class="pricing-row"><span class="pr-name">${esc(name)}</span>` +
      Object.entries(table).map(([res, val]) =>
        `<label class="pr-unit">${res === 'inputPerImage' ? esc(tr('qwen.inputPrice')) : esc(res)} <input type="number" step="0.001" min="0" data-model="${esc(modelId)}" data-res="${esc(res)}" value="${val}"></label>`
      ).join('') + `<span class="pr-unit">${esc(tr('costs.usdPerImage'))}</span></div>`;
  }
  for (const [modelId, table] of Object.entries(data.pricing.video || {})) {
    const model = state.videoModels.find((x) => x.id === modelId);
    const name = !model ? modelId : ManifestadorModelVendor(model).official ? model.name : `${model.name} · ${ManifestadorModelVendor(model).name}`;
    rows += `<div class="pricing-row"><span class="pr-name">${esc(name)}</span>` +
      Object.entries(table).map(([res, val]) =>
        `<label class="pr-unit">${model?.pricedPerClip ? esc(tr(`nezhagate.price.${res}`)) : res} <input type="number" step="0.001" min="0" data-vmodel="${esc(modelId)}" data-res="${esc(res)}" value="${val}"></label>`
      ).join('') + `<span class="pr-unit">${esc(tr(model?.pricedPerClip ? 'nezhagate.usdPerClip' : 'costs.usdPerSecond'))}</span></div>`;
  }
  for (const [modelId, table] of Object.entries(data.pricing.audio || {})) {
    const name = (state.audioModels || []).find((model) => model.id === modelId)?.name || modelId;
    rows += `<div class="pricing-row"><span class="pr-name">${esc(name)}</span>
      <label class="pr-unit">${esc(tr('costs.thousandCharactersShort'))} <input type="number" step="0.001" min="0" data-audio-model="${esc(modelId)}" value="${table.per1kChars}"></label>
      <span class="pr-unit">${esc(tr('costs.usdPerThousandCharacters'))}</span></div>`;
  }
  $('#pricingTable').innerHTML = `<div class="pricing-table">${rows}</div>`;

  const costUnit = (entry) => {
    const raw = String(entry.unitLabel || '').toLowerCase();
    const key = entry.type === 'image' || raw.includes('imagen') ? 'image'
      : entry.type === 'music' || raw.includes('pista') ? 'track'
        : entry.type === 'script' || raw.includes('token') ? 'token'
          : raw.includes('caracter') ? 'character'
            : raw === 'video' ? 'video'
              : entry.type === 'video' || raw.includes('segundo') ? 'second'
                : '';
    return key ? trn(`costs.unit.${key}`, Number(entry.units) || 0) : entry.unitLabel || '';
  };
  const costLabel = (entry) => {
    if (entry.type === 'script') return tr('costs.aiScreenwriter');
    return String(entry.label || entry.modelId || '')
      .replace(/\s\(plan web\)$/u, ` (${tr('costs.webPlan')})`)
      .replace(/\s\(plan HeyGen\)$/u, ` (${tr('costs.heygenPlan')})`)
      .replace(/\s\(voz\)$/u, ` (${tr('costs.voice')})`);
  };
  $('#costsLedger').innerHTML = data.recent.length
    ? data.recent.slice(0, 40).map((e) => `<div class="cost-row">
        <span class="cr-label">${e.type === 'image' ? IC('image') : e.type === 'video' ? IC('film') : e.type === 'audio' ? IC('mic') : IC('globe')} ${esc(costLabel(e))}
          <span class="cr-sub">${e.units} ${esc(costUnit(e))} · ${fmtDate(e.ts)}</span></span>
        <span class="cr-value">${fmtUsd(e.cost)}</span></div>`).join('')
    : `<div class="empty-note" style="padding:8px 0">${esc(tr('costs.noGenerations'))}</div>`;
}

$('#btnRefreshPricing').addEventListener('click', async () => {
  const btn = $('#btnRefreshPricing');
  btn.disabled = true;
  const prev = btn.innerHTML;
  btn.innerHTML = esc(tr('costs.checkingWeb'));
  try {
    const { changes } = await api('/api/pricing/refresh', { method: 'POST' });
    await loadCosts();
    if (changes?.length) toast(tr('costs.pricesUpdated', { changes: changes.join(' · ') }));
    else toast(tr('costs.pricesUnchanged'));
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.innerHTML = prev;
  }
});

$('#btnSavePricing').addEventListener('click', async () => {
  const image = {};
  $$('#pricingTable input[data-model]').forEach((inp) => {
    const m = inp.dataset.model;
    image[m] = image[m] || {};
    image[m][inp.dataset.res] = Number(inp.value) || 0;
  });
  const video = {};
  $$('#pricingTable input[data-vmodel]').forEach((inp) => {
    const m = inp.dataset.vmodel;
    video[m] = video[m] || {};
    video[m][inp.dataset.res] = Number(inp.value) || 0;
  });
  const audio = {};
  $$('#pricingTable input[data-audio-model]').forEach((input) => {
    audio[input.dataset.audioModel] = { per1kChars: Number(input.value) || 0 };
  });
  try {
    state.pricing = await api('/api/pricing', {
      method: 'PUT',
      body: { image, video, audio }
    });
    updateEstimate();
    toast(tr('costs.ratesSaved'));
    loadCosts();
  } catch (e) {
    toast(e.message, 'err');
  }
});

// ---------------------------------------------------------------------------
// configuración
// ---------------------------------------------------------------------------

function fillConfigForm() {
  const f = $('#configForm');
  const c = state.config;
  f.language.value = c.language === 'en' ? 'en' : 'es';
  f.key_gemini.value = c.keys.gemini || '';
  f.key_googleTranslate.value = c.keys.googleTranslate || '';
  f.key_ark.value = c.keys.ark || '';
  f.key_wavespeed.value = c.keys.wavespeed || '';
  f.key_qwen.value = c.keys.qwen || '';
  f.key_siray.value = c.keys.siray || '';
  f.key_nezhagate.value = c.keys.nezhagate || '';
  f.r2_accountId.value = c.r2?.accountId || '';
  f.r2_bucket.value = c.r2?.bucket || '';
  f.key_r2AccessKeyId.value = c.keys.r2AccessKeyId || '';
  f.key_r2SecretAccessKey.value = c.keys.r2SecretAccessKey || '';
  f.key_venice.value = c.keys.venice || '';
  f.key_elevenlabs.value = c.keys.elevenlabs || '';
  f.key_openai.value = c.keys.openai || '';
  f.key_minimax.value = c.keys.minimax || '';
  f.key_suno.value = c.keys.suno || '';
  f.key_heygen.value = c.keys.heygen || '';
  f.openaiModel.value = c.openaiModel || 'gpt-5-mini';
  f.llmGlobalContext.value = c.llmGlobalContext || '';
  f.path_generated.value = c.paths.generated || '';
  f.path_uploads.value = c.paths.uploads || '';
  f.path_audio.value = c.paths.audio || '';
  f.path_video.value = c.paths.video || '';
  f.seedreamModelId.value = c.seedreamModelId || '';
  f.seedreamProModelId.value = c.seedreamProModelId || '';
  f.seedance25ModelId.value = c.seedance25ModelId || '';
  f.seedanceModelId.value = c.seedanceModelId || '';
  f.seedanceMiniModelId.value = c.seedanceMiniModelId || '';
  f.sunoModelId.value = c.sunoModelId || 'V6';
  f.endpoint_ark.value = c.endpoints.ark || '';
  f.endpoint_wavespeed.value = c.endpoints.wavespeed || '';
  f.endpoint_qwen.value = c.endpoints.qwen || '';
  f.endpoint_happywan.value = c.endpoints.happywan || '';
  f.endpoint_suno.value = c.endpoints.suno || '';
  f.endpoint_minimax.value = c.endpoints.minimax || '';
  f.poserPrompt.value = c.poserPrompt || '';
  f.photoshopPath.value = c.photoshopPath || '';
  f.ffmpegPath.value = c.ffmpegPath || '';
  f.convertAudioReferencesToWav.checked = c.convertAudioReferencesToWav !== false;
  f.nsfwEnabled.checked = Boolean(c.nsfwEnabled);
  f.nsfwAdminPassword.value = '';
  f.nsfwUploadDefault.checked = Boolean(c.nsfwUploadDefault);
  f.comfyui_host.value = c.comfyui?.host || '127.0.0.1';
  f.comfyui_port.value = c.comfyui?.port || 8188;
  renderComfyWorkflowsList();
  renderConfigAudioTags();
  $('#accessStatus').textContent = c.accessProtected
    ? tr('config.access.protected')
    : tr('config.access.unprotected');
}

async function loadHeyGenOAuthStatus(showError = false) {
  try {
    state.heygenOAuth = await api('/api/heygen/oauth/status');
  } catch (error) {
    state.heygenOAuth = { connected: false, localhostSupported: true, error: error.message };
    if (showError) toast(error.message, 'err');
  }
  const title = $('#heygenOauthTitle');
  const status = $('#heygenOauthStatus');
  if (title) title.textContent = tr(state.heygenOAuth.connected ? 'config.heygenOAuth.connected' : 'config.heygenOAuth.disconnected');
  if (status) status.textContent = state.heygenOAuth.connected
    ? [state.heygenOAuth.account?.email || state.heygenOAuth.account?.name, state.heygenOAuth.account?.billingType].filter(Boolean).join(' · ') || tr('config.heygenOAuth.activeSession')
    : i18n.errorMessage(state.heygenOAuth) || tr('config.heygenOAuth.hint');
  if ($('#heygenOauthConnect')) $('#heygenOauthConnect').textContent = tr(state.heygenOAuth.connected ? 'config.heygenOAuth.reconnect' : 'config.heygenOAuth.connect');
  if ($('#heygenOauthDisconnect')) $('#heygenOauthDisconnect').hidden = !state.heygenOAuth.connected;
  if (state.mode === 'video' && currentVideoModel()?.provider === 'heygen') renderVideoControls();
}

$('#heygenOauthConnect').addEventListener('click', async () => {
  const popup = window.open('about:blank', 'manifestador-heygen-oauth', 'width=720,height=780');
  try {
    const result = await api('/api/heygen/oauth/start', { method: 'POST' });
    if (!popup) throw new Error(tr('config.heygenOAuth.popupBlocked'));
    popup.location = result.url;
  } catch (error) {
    popup?.close(); toast(error.message, 'err');
  }
});
$('#heygenOauthDisconnect').addEventListener('click', async () => {
  try { await api('/api/heygen/oauth/disconnect', { method: 'POST' }); await loadHeyGenOAuthStatus(); }
  catch (error) { toast(error.message, 'err'); }
});
window.addEventListener('message', async (event) => {
  if (event.origin !== location.origin || event.data?.type !== 'manifestador-heygen-oauth') return;
  if (event.data.ok) { await loadHeyGenOAuthStatus(); toast(tr('config.heygenOAuth.connectedToast')); }
  else toast(event.data.detail || tr('config.heygenOAuth.failed'), 'err');
});

// Probar conexión: usa lo que haya en el formulario (aunque no esté guardado);
// si el campo está vacío, el servidor prueba con la key ya guardada.
$$('.test-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const service = btn.dataset.service;
    const f = $('#configForm');
    const out = $(`.test-result[data-result="${service}"]`);
    btn.disabled = true;
    out.className = 'test-result busy';
    out.textContent = tr('config.testing');
    try {
      const body = service === 'comfyui'
        ? { service, comfyui: { host: f.comfyui_host.value.trim(), port: Number(f.comfyui_port.value) || undefined } }
        : service === 'r2'
        ? { service, r2: { accountId: f.r2_accountId.value.trim(), bucket: f.r2_bucket.value.trim() },
          keys: { r2AccessKeyId: f.key_r2AccessKeyId.value.trim(), r2SecretAccessKey: f.key_r2SecretAccessKey.value.trim() } }
        : { service, key: f[`key_${service === 'wan' ? 'qwen' : service}`].value.trim() };
      if (service === 'ark') {
        body.endpoint = f.endpoint_ark.value.trim();
        body.seedreamModelId = f.seedreamModelId.value.trim();
      }
      if (service === 'wavespeed') body.endpoint = f.endpoint_wavespeed.value.trim();
      if (['qwen', 'wan'].includes(service)) body.endpoint = f.endpoint_qwen.value.trim();
      if (service === 'suno') body.endpoint = f.endpoint_suno.value.trim();
      if (service === 'minimax') body.endpoint = f.endpoint_minimax.value.trim();
      const r = await api('/api/test', { method: 'POST', body });
      out.className = `test-result ${r.ok ? 'ok' : 'err'}`;
      // Numeric details (balances) follow the active locale.
      const params = Object.fromEntries(Object.entries(r.detailParams || {}).map(([name, value]) => [name,
        typeof value === 'number' ? i18n?.formatNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? value : value]));
      const detail = r.detailCode && i18n?.has(r.detailCode)
        ? tr(r.detailCode, params)
        : r.detail;
      out.textContent = `${r.ok ? '✓' : '✗'} ${detail}`;
    } catch (e) {
      out.className = 'test-result err';
      out.textContent = `✗ ${e.message}`;
    } finally {
      btn.disabled = false;
    }
  });
});

$('#psDetectBtn').addEventListener('click', async () => {
  const btn = $('#psDetectBtn');
  btn.disabled = true;
  btn.textContent = tr('config.photoshop.detecting');
  try {
    const r = await api('/api/photoshop/detect', { method: 'POST' });
    $('#configForm').photoshopPath.value = r.path;
    if (state.config) state.config.photoshopPath = r.path;
    toast(tr('config.photoshop.detected'));
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.textContent = tr('config.photoshop.detect');
  }
});

$('#poserPromptDefaultBtn').addEventListener('click', () => {
  $('#configForm').poserPrompt.value = state.config?.poserPromptDefault || '';
});

$('#configForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.accessPassword.value && f.accessPassword.value !== f.accessPasswordConfirm.value) {
    return toast(tr('config.access.passwordMismatch'), 'err');
  }
  try {
    const previousNsfwEnabled = Boolean(state.config?.nsfwEnabled);
    const previousLanguage = state.config?.language === 'en' ? 'en' : 'es';
    if (previousNsfwEnabled !== f.nsfwEnabled.checked && !f.nsfwAdminPassword.value) {
      return toast(tr('config.content.adminPasswordRequired'), 'err');
    }
    state.config = await api('/api/config', {
      method: 'PUT',
      body: {
        language: f.language.value,
        keys: {
          gemini: f.key_gemini.value.trim(),
          googleTranslate: f.key_googleTranslate.value.trim(),
          ark: f.key_ark.value.trim(),
          wavespeed: f.key_wavespeed.value.trim(),
          qwen: f.key_qwen.value.trim(),
          siray: f.key_siray.value.trim(),
          nezhagate: f.key_nezhagate.value.trim(),
          r2AccessKeyId: f.key_r2AccessKeyId.value.trim(),
          r2SecretAccessKey: f.key_r2SecretAccessKey.value.trim(),
          venice: f.key_venice.value.trim(),
          elevenlabs: f.key_elevenlabs.value.trim(),
          openai: f.key_openai.value.trim(),
          minimax: f.key_minimax.value.trim(),
          suno: f.key_suno.value.trim(),
          heygen: f.key_heygen.value.trim()
        },
        openaiModel: f.openaiModel.value.trim() || 'gpt-5-mini',
        r2: { accountId: f.r2_accountId.value.trim(), bucket: f.r2_bucket.value.trim() },
        llmGlobalContext: f.llmGlobalContext.value,
        paths: {
          generated: f.path_generated.value.trim(),
          uploads: f.path_uploads.value.trim(),
          audio: f.path_audio.value.trim(),
          video: f.path_video.value.trim()
        },
        endpoints: {
          ark: f.endpoint_ark.value.trim(),
          wavespeed: f.endpoint_wavespeed.value.trim(),
          qwen: f.endpoint_qwen.value.trim(),
          happywan: f.endpoint_happywan.value.trim(),
          suno: f.endpoint_suno.value.trim(),
          minimax: f.endpoint_minimax.value.trim()
        },
        seedreamModelId: f.seedreamModelId.value.trim(),
        seedreamProModelId: f.seedreamProModelId.value.trim(),
        seedance25ModelId: f.seedance25ModelId.value.trim(),
        seedanceModelId: f.seedanceModelId.value.trim(),
        seedanceMiniModelId: f.seedanceMiniModelId.value.trim(),
        sunoModelId: f.sunoModelId.value.trim() || 'V6',
        poserPrompt: f.poserPrompt.value.trim(),
        photoshopPath: f.photoshopPath.value.trim(),
        ffmpegPath: f.ffmpegPath.value.trim(),
        convertAudioReferencesToWav: f.convertAudioReferencesToWav.checked,
        nsfwEnabled: f.nsfwEnabled.checked,
        nsfwAdminPassword: f.nsfwAdminPassword.value,
        nsfwUploadDefault: f.nsfwUploadDefault.checked,
        comfyui: {
          host: f.comfyui_host.value.trim(),
          port: Number(f.comfyui_port.value) || 8188
        },
        accessPassword: f.accessPassword.value
      }
    });
    const languageChanged = previousLanguage !== state.config.language;
    setAppLanguage(state.config.language);
    renderTagPalette();
    f.accessPassword.value = '';
    f.accessPasswordConfirm.value = '';
    fillConfigForm();
    if (previousNsfwEnabled !== Boolean(state.config.nsfwEnabled) || languageChanged) {
      location.reload();
      return;
    }
    toast(tr('config.saved', {}, 'Configuración guardada (queda solo en tu máquina)'));
    state.voices = null; // por si cambió la key de ElevenLabs
  } catch (err) {
    toast(err.message, 'err');
  }
});

// ---------------------------------------------------------------------------
// init
// ---------------------------------------------------------------------------

async function init() {
  try {
    const s = await api('/api/state');
    state.config = s.config;
    setAppLanguage(state.config?.language || 'es');
    state.models = s.models;
    state.videoModels = s.videoModels || [];
    state.audioModels = s.audioModels || (s.audioModel ? [s.audioModel] : []);
    state.audioModelId = state.audioModels.some((model) => model.id === s.config?.audioModelId)
      ? s.config.audioModelId
      : (state.audioModels[0]?.id || 'eleven-v3');
    state.musicModel = s.musicModel || null;
    if (s.musicModel?.defaultVersion) state.music.version = s.config?.sunoModelId || s.musicModel.defaultVersion;
    state.characters = s.characters;
    state.prompts = s.prompts;
    state.vocabulary = s.vocabulary || [];
    state.vocabularyCategoriesExtra = s.vocabularyCategories || [];
    state.fonts = s.fonts || [];
    state.overlayPresets = s.overlayPresets || [];
    state.comfyuiWorkflows = s.comfyWorkflows || [];
    await registerCustomFonts(state.fonts);
    state.promptCategoriesExtra = s.promptCategories || {};
    state.snippets = s.snippets || [];
    state.snippetCategoriesExtra = s.snippetCategories || [];
    state.assetLinks = s.assetLinks || [];
    state.workspaceProjects = s.projects || [];
    state.series = s.series || [];
    state.scripts = s.scripts || [];
    state.elements = s.elements || [];
    state.elementLinks = s.elementLinks || [];
    state.subtitler = s.subtitler || null;
    state.history = s.history;
    state.pricing = s.pricing;
    state.modelId = s.models[0]?.id;
    await loadHeyGenOAuthStatus(false);
  } catch (e) {
    toast(tr('app.loadFailed', { error: e.message }, `No pude cargar el estado: ${e.message}`), 'err');
    return;
  }
  renderImageControls();
  if (state.workspacePin && !pinnedWorkspace()) clearWorkspacePin();
  applyPinFilters();
  renderWorkspacePinCard();
  renderTagPalette();
  renderHistory();
  renderCharacters();
  fillConfigForm();
  setMode('image');
  syncWanGenerationJobs();
  setInterval(syncWanGenerationJobs, 10000);
  syncSirayGenerationJobs();
  setInterval(syncSirayGenerationJobs, 10000);
  syncNezhaGateGenerationJobs();
  setInterval(syncNezhaGateGenerationJobs, 10000);
  syncWaveSpeedGenerationJobs();
  setInterval(syncWaveSpeedGenerationJobs, 10000);

  // deep-links: #audio, #assets, #characters, #series, #subtitler, #prompts, #vocabulary, #costs, #config
  const h = location.hash.slice(1);
  if (h === 'audio') setMode('audio');
  else if (['assets', 'asset-editor', 'projects', 'characters', 'series', 'subtitler', 'prompts', 'vocabulary', 'snippets', 'costs', 'config'].includes(h)) {
    $(`.nav-btn[data-view="${h}"]`)?.click();
  }
}

init();

// ---------------------------------------------------------------------------
// puente para el módulo Poser (poser.js, ES module)
// ---------------------------------------------------------------------------

window.manifestadorBridge = {
  api, toast, esc, fileUrl, addRef, IC, readFileAsDataUrl, goToCreate, tr, trn,
  localeTag: () => i18n.localeTag(),
  getState: () => state,
  setComfyPoseRef: (slot, key) => {
    state.comfyui.refs[slot] = key;
    setMode('comfyui');
  }
};
