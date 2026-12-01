/* Prompts that belong to a series or project: list them from its card, use or remove them,
   and add others from the library without pinning anything. */
let workspacePromptsTarget = null; // { kind: 'series' | 'project', id }
let workspacePromptsBusy = false;

function workspacePromptsItem(kind, id) {
  return (kind === 'series' ? state.series : state.workspaceProjects).find((item) => item.id === id) || null;
}

function workspacePromptCount(item) {
  const ids = new Set(item?.promptIds || []);
  return state.prompts.filter((prompt) => ids.has(prompt.id) && contentIsVisible(prompt)).length;
}

function workspacePromptsButtonHtml(item, actionAttribute) {
  const count = workspacePromptCount(item);
  return `<button class="mini-btn" ${actionAttribute}="prompts">${IC('book')} ${esc(tr('workspacePrompts.button'))}${count ? ` (${count})` : ''}</button>`;
}

function openWorkspacePrompts(kind, id) {
  workspacePromptsTarget = { kind, id };
  $('#workspacePromptsSearch').value = '';
  $('#workspacePromptsAdd').open = false;
  renderWorkspacePrompts();
  $('#workspacePromptsModal').hidden = false;
}

function closeWorkspacePrompts() {
  $('#workspacePromptsModal').hidden = true;
  workspacePromptsTarget = null;
}

function workspacePromptRowHtml(prompt, action) {
  const icon = prompt.mode === 'audio' ? 'mic' : prompt.mode === 'video' ? 'film' : 'image';
  const text = isLoraPrompt(prompt) ? (prompt.lora?.description || prompt.lora?.fileName || '') : prompt.text;
  const buttons = action === 'add'
    ? `<button type="button" class="mini-btn" data-wp-add="${esc(prompt.id)}">${IC('plus')} ${esc(tr('workspacePrompts.addOne'))}</button>`
    : `${isLoraPrompt(prompt) ? '' : `<button type="button" class="mini-btn accent" data-wp-use="${esc(prompt.id)}">${IC('spark')} ${esc(tr('workspacePrompts.use'))}</button>`}${action === 'remove'
      ? `<button type="button" class="icon-btn" data-wp-remove="${esc(prompt.id)}" title="${esc(tr('workspacePrompts.remove'))}" aria-label="${esc(tr('workspacePrompts.remove'))}">${IC('x')}</button>` : ''}`;
  return `<div class="workspace-prompt-row"><span class="p-mode">${IC(icon)}</span><div class="workspace-prompt-copy"><strong>${esc(prompt.category || 'General')} · ${esc(prompt.title)}</strong>${nsfwBadgeHtml(prompt, 'compact')}<span>${esc(text || '')}</span></div><div class="workspace-prompt-actions">${buttons}</div></div>`;
}

function renderWorkspacePrompts() {
  const target = workspacePromptsTarget;
  if (!target) return;
  const item = workspacePromptsItem(target.kind, target.id);
  if (!item || !contentIsVisible(item)) { closeWorkspacePrompts(); return; }
  $('#workspacePromptsTitle').textContent = tr('workspacePrompts.title', { name: target.kind === 'series' ? item.title : item.name });
  const ids = new Set(item.promptIds || []);
  const visible = state.prompts.filter(contentIsVisible);
  const linked = visible.filter((prompt) => ids.has(prompt.id));
  // Finished series and archived projects keep their prompts but can't change them.
  const editable = !item.archived;
  $('#workspacePromptsReadOnly').hidden = editable;
  $('#workspacePromptsList').innerHTML = linked.length
    ? linked.map((prompt) => workspacePromptRowHtml(prompt, editable ? 'remove' : 'use')).join('')
    : `<div class="empty-note">${esc(tr('workspacePrompts.empty'))}</div>`;
  $('#workspacePromptsAdd').hidden = !editable;
  if (editable) {
    const query = normalizedAssetFilterText($('#workspacePromptsSearch').value);
    const candidates = visible.filter((prompt) => !ids.has(prompt.id)
      && (!query || normalizedAssetFilterText(`${prompt.title} ${prompt.text || ''} ${prompt.category || ''}`).includes(query)));
    $('#workspacePromptsCandidates').innerHTML = candidates.length
      ? candidates.slice(0, 60).map((prompt) => workspacePromptRowHtml(prompt, 'add')).join('')
      : `<div class="empty-note">${esc(tr('workspacePrompts.noCandidates'))}</div>`;
  }
}

async function setWorkspacePromptMembership(promptId, wanted) {
  const target = workspacePromptsTarget;
  const item = target && workspacePromptsItem(target.kind, target.id);
  if (!item || workspacePromptsBusy) return;
  workspacePromptsBusy = true;
  try {
    const change = { [item.id]: wanted };
    await sendMemberships('prompt', promptId, target.kind === 'series' ? { series: change, projects: {} } : { series: {}, projects: change });
    toast(tr(wanted ? 'pin.promptAssigned' : 'pin.promptRemoved', { name: target.kind === 'series' ? item.title : item.name }));
    renderWorkspacePrompts();
    if (!$('#promptsPanel').hidden) renderPromptsPanel();
  } catch (error) {
    toast(error.message, 'err');
  } finally { workspacePromptsBusy = false; }
}

$('#workspacePromptsModal').addEventListener('click', (event) => {
  if (event.target.id === 'workspacePromptsModal') return closeWorkspacePrompts();
  const use = event.target.closest('[data-wp-use]');
  const remove = event.target.closest('[data-wp-remove]');
  const add = event.target.closest('[data-wp-add]');
  if (use) {
    const prompt = state.prompts.find((item) => item.id === use.dataset.wpUse);
    if (!prompt) return;
    closeWorkspacePrompts();
    usePrompt(prompt);
  }
  if (remove) setWorkspacePromptMembership(remove.dataset.wpRemove, false);
  if (add) setWorkspacePromptMembership(add.dataset.wpAdd, true);
});
$('#workspacePromptsClose').addEventListener('click', closeWorkspacePrompts);
$('#workspacePromptsSearch').addEventListener('input', renderWorkspacePrompts);
