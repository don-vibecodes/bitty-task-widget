const $ = (id) => document.getElementById(id);
const wrap = $('wrap'), panel = $('panel'), pet = $('pet'), form = $('form');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let tasks = [];
const ticking = new Set(); // ids struck through, waiting to be marked Done

// --- Pet reactions -------------------------------------------------------------
// Play a one-shot CSS animation class on el; resolves when done (or interrupted).
function animate(el, name, all = [name]) {
  return new Promise((resolve) => {
    if (reduced.matches) return resolve();
    el.classList.remove(...all);
    void el.offsetWidth; // restart animation
    el.classList.add(name);
    let fallback;
    const done = () => { clearTimeout(fallback); el.removeEventListener('animationend', onEnd); el.classList.remove(name); resolve(); };
    const onEnd = (e) => { if (e.target === el) done(); };
    el.addEventListener('animationend', onEnd);
    fallback = setTimeout(done, 1200);
  });
}
const react = (name) => animate(pet, name, ['squish', 'jump', 'cheer', 'spin']);

// --- Idle / sleep ----------------------------------------------------------------
let sleepTimer;
function wake() {
  document.body.classList.remove('asleep');
  clearTimeout(sleepTimer);
  sleepTimer = setTimeout(() => document.body.classList.add('asleep'), 2 * 60 * 1000);
}
for (const ev of ['mousemove', 'mousedown', 'keydown']) addEventListener(ev, wake);
wake();

// --- Popup -------------------------------------------------------------------------
let isOpen = false, busy = false;
async function setPopup(open) {
  if (busy || open === isOpen) return;
  busy = true;
  document.body.style.visibility = 'hidden'; // hide the one-frame layout jump while resizing
  const l = await window.api.popup(open);
  isOpen = open;
  wrap.classList.toggle('open', open);
  wrap.classList.toggle('left', !!l.left);
  wrap.classList.toggle('up', !!l.up);
  if (!open) showForm(false);
  requestAnimationFrame(() => requestAnimationFrame(() => { document.body.style.visibility = ''; busy = false; }));
}

function render() {
  const list = $('list');
  list.innerHTML = '';
  const open = tasks.filter((t) => t.status !== 'Done').sort(byUrgency);
  $('empty').style.display = open.length ? 'none' : '';
  for (const t of open) {
    const li = document.createElement('li');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.title = 'Mark done';
    if (ticking.has(t.id)) { li.classList.add('done'); cb.checked = cb.disabled = true; }
    cb.onchange = () => {
      ticking.add(t.id);
      li.classList.add('done'); cb.disabled = true;
      react('cheer');
      setTimeout(async () => {
        const latest = tasks.find((x) => x.id === t.id);
        if (latest) await window.api.upsert({ ...latest, status: 'Done' });
        ticking.delete(t.id);
        render();
      }, 700);
    };
    const body = document.createElement('div');
    const title = document.createElement('div');
    title.className = 't';
    title.textContent = t.title;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.appendChild(dueBadge(t));
    if (t.who) meta.append('from ' + t.who);
    body.append(title, meta);
    li.append(cb, body);
    list.appendChild(li);
  }
}

function showForm(on) {
  panel.classList.toggle('form', on);
  if (on) form.title.focus(); else form.reset();
}
$('add').onclick = () => showForm(true);
$('cancel').onclick = () => showForm(false);
$('openFull').onclick = () => window.api.full();
form.onsubmit = async (e) => {
  e.preventDefault();
  const saved = await window.api.upsert({ title: form.title.value, who: form.who.value, due: form.due.value, status: 'To Do' });
  if (!saved) return form.title.focus();
  showForm(false);
  react('jump');
};

// Close on click outside: on the transparent part of our own window...
wrap.addEventListener('mousedown', (e) => {
  if (isOpen && !panel.contains(e.target) && e.target !== pet) setPopup(false);
});
// ...or anywhere outside the window (it loses focus). The date picker steals focus, so skip that case.
addEventListener('blur', () => {
  if (isOpen && document.activeElement?.type !== 'date') setPopup(false);
});

// --- Pet: drag (= running), click, double-click ----------------------------------
const run = $('run'), petBox = $('petBox');
let dragged = false, clickTimer, dir = 1, lastPuff = 0;

function face(d) {
  if (d === dir) return;
  dir = d;
  run.style.setProperty('--dir', d);
}
function puff() {
  if (reduced.matches || performance.now() - lastPuff < 110) return;
  lastPuff = performance.now();
  const p = document.createElement('div');
  p.className = 'puff';
  p.style.left = (dir > 0 ? 20 : 88) + Math.random() * 6 - 3 + 'px'; // behind the feet
  p.style.bottom = 3 + Math.random() * 6 + 'px';
  p.style.setProperty('--dx', -dir * (10 + Math.random() * 8) + 'px');
  petBox.appendChild(p);
  setTimeout(() => p.remove(), 600);
}
function startRun() {
  run.classList.remove('skid');
  document.body.classList.add('running');
}
async function endRun() {
  document.body.classList.remove('running');
  await animate(run, 'skid');
  await react('squish');
}

pet.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  let x = e.screenX, y = e.screenY, total = 0;
  dragged = false;
  const move = (m) => {
    const dx = m.screenX - x, dy = m.screenY - y;
    if (!dx && !dy) return;
    total += Math.abs(dx) + Math.abs(dy);
    if (!dragged && total > 4) { dragged = true; startRun(); }
    window.api.move(dx, dy);
    if (dragged) {
      if (Math.abs(dx) >= 2) face(Math.sign(dx));
      puff();
    }
    x = m.screenX; y = m.screenY;
  };
  const up = () => {
    removeEventListener('mousemove', move); removeEventListener('mouseup', up);
    if (dragged) endRun();
  };
  addEventListener('mousemove', move); addEventListener('mouseup', up);
});
pet.addEventListener('click', (e) => {
  if (dragged || e.detail > 1) return;
  clickTimer = setTimeout(async () => { // wait so a double-click can cancel this
    if (isOpen) return setPopup(false);
    await react('squish');
    setPopup(true);
  }, 260);
});
pet.addEventListener('dblclick', async () => {
  clearTimeout(clickTimer);
  if (dragged) return;
  await react('spin');
  window.api.full();
});

window.api.onTasks((t) => { tasks = t; render(); });
window.api.tasks().then((t) => { tasks = t; render(); });
