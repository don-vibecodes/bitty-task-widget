const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

let tasks = [];
let view = 'board';
let sort = { key: 'due', dir: 'asc' };
let weekStart = mondayOf(todayStr());
let editingId = null; // id of task in the side panel, or 'new'

function mondayOf(s) { const d = parseYmd(s); return addDays(s, -((d.getDay() + 6) % 7)); }

// --- Rendering ---------------------------------------------------------------
function render() {
  if (view === 'board') renderBoard();
  else if (view === 'list') renderList();
  else renderWeek();
}

function card(t) {
  const c = el('div', 'card');
  c.dataset.status = t.status;
  c.dataset.id = t.id;
  if (t.status === 'Done') c.classList.add('done');
  if (isOverdue(t)) c.classList.add('overdue');
  if (t.id === editingId) c.classList.add('sel');
  c.appendChild(el('div', 'title', t.title));
  const meta = el('div', 'meta');
  meta.appendChild(dueBadge(t));
  if (t.who) meta.append('from ' + t.who);
  c.appendChild(meta);
  c.onclick = () => openPanel(t.id);
  return c;
}

function renderBoard() {
  const board = $('board');
  board.textContent = '';
  for (const s of STATUSES) {
    const items = tasks.filter((t) => t.status === s).sort(byUrgency);
    const col = el('div', 'col');
    col.dataset.status = s;
    const h = el('h2');
    h.append(el('span', 'pill', s), el('span', 'count', items.length));
    const list = el('div', 'cards');
    for (const t of items) {
      const c = card(t);
      c.draggable = true;
      c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', String(t.id)); e.dataTransfer.effectAllowed = 'move'; c.classList.add('dragging'); });
      c.addEventListener('dragend', () => c.classList.remove('dragging'));
      list.appendChild(c);
    }
    col.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; col.classList.add('over'); });
    col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
    col.addEventListener('drop', (e) => {
      e.preventDefault();
      col.classList.remove('over');
      const id = e.dataTransfer.getData('text/plain');
      const t = tasks.find((x) => String(x.id) === id);
      if (t && t.status !== s) window.api.upsert({ ...t, status: s });
    });
    col.append(h, list);
    board.appendChild(col);
  }
}

function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const rows = tasks.filter((t) => !q || [t.title, t.who, t.notes].some((f) => f.toLowerCase().includes(q)));
  const mul = sort.dir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    let r;
    if (sort.key === 'status') r = STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
    else r = !a.due !== !b.due ? (a.due ? -1 : 1) * mul : a.due.localeCompare(b.due); // empty due always last
    return r * mul || byUrgency(a, b);
  });
  for (const b of document.querySelectorAll('th button')) {
    if (b.dataset.sort === sort.key) b.dataset.dir = sort.dir; else delete b.dataset.dir;
  }
  const body = $('rows');
  body.textContent = '';
  if (!rows.length) {
    const tr = el('tr', 'emptyrow'); const td = el('td', null, q ? 'No tasks match your search.' : 'No tasks yet.');
    td.colSpan = 5; tr.appendChild(td); body.appendChild(tr); return;
  }
  for (const t of rows) {
    const tr = el('tr');
    tr.dataset.status = t.status;
    if (isOverdue(t)) tr.classList.add('overdue');
    if (t.status === 'Done') tr.classList.add('done');
    if (t.id === editingId) tr.classList.add('sel');
    const ttl = el('td', 'ttl', t.title); ttl.title = t.title;
    const due = el('td'); due.appendChild(dueBadge(t));
    const st = el('td'); st.appendChild(el('span', 'pill', t.status));
    tr.append(ttl, el('td', null, t.who || '—'), due, st, el('td', null, t.created ? shortDate(t.created) : '—'));
    tr.onclick = () => openPanel(t.id);
    body.appendChild(tr);
  }
}

function renderWeek() {
  const end = addDays(weekStart, 6);
  $('weekLabel').textContent = `${shortDate(weekStart)} – ${shortDate(end)}, ${parseYmd(end).getFullYear()}`;
  const noDue = tasks.filter((t) => !t.due && t.status !== 'Done').length;
  $('noDue').textContent = noDue ? `${noDue} open task${noDue > 1 ? 's' : ''} without a due date (see List)` : '';
  const week = $('week');
  week.textContent = '';
  const today = todayStr();
  for (let i = 0; i < 7; i++) {
    const day = addDays(weekStart, i);
    const d = parseYmd(day);
    const col = el('div', 'day' + (day === today ? ' today' : ''));
    const h = el('h3');
    h.append(el('b', null, d.toLocaleDateString(undefined, { weekday: 'short' })), el('span', null, shortDate(day)));
    const list = el('div', 'cards');
    for (const t of tasks.filter((x) => x.due === day).sort(byUrgency)) list.appendChild(card(t));
    col.append(h, list);
    week.appendChild(col);
  }
}

// --- Tabs ------------------------------------------------------------------------
function setView(v) {
  view = v;
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.view === v));
  for (const s of document.querySelectorAll('.view')) s.classList.toggle('active', s.id === 'view-' + v);
  render();
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => setView(b.dataset.view);

$('search').addEventListener('input', renderList);
for (const b of document.querySelectorAll('th button')) {
  b.onclick = () => {
    sort = { key: b.dataset.sort, dir: sort.key === b.dataset.sort && sort.dir === 'asc' ? 'desc' : 'asc' };
    renderList();
  };
}
$('prevWeek').onclick = () => { weekStart = addDays(weekStart, -7); renderWeek(); };
$('nextWeek').onclick = () => { weekStart = addDays(weekStart, 7); renderWeek(); };
$('thisWeek').onclick = () => { weekStart = mondayOf(todayStr()); renderWeek(); };

// --- Side panel ------------------------------------------------------------------
const form = $('edit');
for (const s of STATUSES) form.status.appendChild(el('option', null, s));

function openPanel(id) {
  const t = id === 'new'
    ? { title: '', who: '', due: '', notes: '', status: 'To Do', created: todayStr() }
    : tasks.find((x) => x.id === id);
  if (!t) return;
  editingId = id;
  $('sideTitle').textContent = id === 'new' ? 'New task' : 'Edit task';
  $('delete').style.display = id === 'new' ? 'none' : '';
  for (const k of ['title', 'who', 'due', 'notes', 'status', 'created']) form[k].value = t[k];
  $('side').classList.add('open');
  render();
  form.title.focus();
}
function closePanel() {
  editingId = null;
  $('side').classList.remove('open');
  render();
}

$('newTask').onclick = () => openPanel('new');
$('closeSide').onclick = closePanel;
$('cancelEdit').onclick = closePanel;
form.onsubmit = async (e) => {
  e.preventDefault();
  const data = {};
  for (const k of ['title', 'who', 'due', 'notes', 'status', 'created']) data[k] = form[k].value;
  if (editingId !== 'new') data.id = editingId;
  if (await window.api.upsert(data)) closePanel();
};
$('delete').onclick = async () => {
  const t = tasks.find((x) => x.id === editingId);
  if (!t || !confirm(`Delete "${t.title}"?`)) return;
  await window.api.remove(t.id);
  closePanel();
};
addEventListener('keydown', (e) => { if (e.key === 'Escape' && editingId) closePanel(); });

// --- Data ----------------------------------------------------------------------------
window.api.onTasks((t) => {
  tasks = t;
  if (editingId && editingId !== 'new' && !tasks.some((x) => x.id === editingId)) closePanel(); // deleted elsewhere
  else render();
});
window.api.tasks().then((t) => { tasks = t; render(); });
