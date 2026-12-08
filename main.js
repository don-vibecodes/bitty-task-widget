const { app, BrowserWindow, ipcMain, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PET_W = 120, PET_H = 140, PANEL_W = 250, POP_H = 330;
const STATUSES = ['To Do', 'In Progress', 'Waiting', 'Done'];
let win, full, layout = { open: false };

// ---------------------------------------------------------------------------
// Task store: the main process owns tasks.json; windows send single-task
// changes and get the full list pushed back, so every window stays in sync.
// ---------------------------------------------------------------------------
const file = () => path.join(app.getPath('userData'), 'tasks.json');
let tasks = null, lastWritten = '';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isYmd = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Normalise a task; also upgrades the old widget format ({text, done}).
function clean(t) {
  return {
    id: t.id ?? crypto.randomUUID(),
    title: str(t.title ?? t.text),
    who: str(t.who),
    due: isYmd(t.due) ? t.due : '',
    notes: typeof t.notes === 'string' ? t.notes : '',
    status: STATUSES.includes(t.status) ? t.status : t.done ? 'Done' : 'To Do',
    created: isYmd(t.created) ? t.created : ymd(typeof t.id === 'number' ? new Date(t.id) : new Date()),
  };
}

function readFile() {
  try {
    const raw = fs.readFileSync(file(), 'utf8');
    lastWritten = raw;
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data.map(clean) : [];
  } catch { return []; }
}

function getTasks() {
  if (!tasks) tasks = readFile();
  return tasks;
}

function commit() {
  const text = JSON.stringify(tasks, null, 2);
  const tmp = file() + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file()); // atomic replace, never a half-written file
  lastWritten = text;
  broadcast();
}

function broadcast() {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send('tasks', tasks);
}

ipcMain.handle('tasks:get', () => getTasks());
ipcMain.handle('tasks:upsert', (_e, t) => {
  const task = clean(t);
  if (!task.title) return null;
  const list = getTasks();
  const i = list.findIndex((x) => x.id === task.id);
  if (i >= 0) list[i] = task; else list.push(task);
  commit();
  return task;
});
ipcMain.handle('tasks:remove', (_e, id) => {
  tasks = getTasks().filter((x) => x.id !== id);
  commit();
});

// ---------------------------------------------------------------------------
// Widget window
// ---------------------------------------------------------------------------
function petPos() {
  const b = win.getBounds();
  if (!layout.open) return { x: b.x, y: b.y };
  return { x: layout.left ? b.x + PANEL_W : b.x, y: layout.up ? b.y + POP_H - PET_H : b.y };
}
const size = () => layout.open ? { width: PET_W + PANEL_W, height: POP_H } : { width: PET_W, height: PET_H };

ipcMain.on('move', (_e, dx, dy) => {
  const [x, y] = win.getPosition();
  win.setBounds({ x: x + dx, y: y + dy, ...size() }); // fixed size avoids DPI size drift
});
ipcMain.handle('popup', (_e, open) => {
  const p = petPos();
  if (!open) {
    layout = { open: false };
    win.setBounds({ ...p, width: PET_W, height: PET_H });
    return layout;
  }
  const wa = screen.getDisplayNearestPoint(p).workArea;
  const left = p.x + PET_W + PANEL_W > wa.x + wa.width;
  const up = p.y + POP_H > wa.y + wa.height;
  layout = { open: true, left, up };
  win.setBounds({ x: left ? p.x - PANEL_W : p.x, y: up ? p.y + PET_H - POP_H : p.y, ...size() });
  win.focus();
  return layout;
});

// ---------------------------------------------------------------------------
// Full app window
// ---------------------------------------------------------------------------
ipcMain.on('full', () => {
  if (full && !full.isDestroyed()) { if (full.isMinimized()) full.restore(); return full.focus(); }
  const wa = screen.getPrimaryDisplay().workArea;
  full = new BrowserWindow({
    width: Math.min(1120, wa.width - 40), height: Math.min(660, wa.height - 20),
    minWidth: 860, minHeight: 520, backgroundColor: '#f3f6f7', title: 'Bitty Tasks',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  full.setMenu(null);
  full.loadFile(path.join(__dirname, 'full.html'));
});

app.whenReady().then(() => {
  getTasks();
  // Pick up edits made to tasks.json outside the app.
  fs.watchFile(file(), { interval: 1000 }, () => {
    let raw; try { raw = fs.readFileSync(file(), 'utf8'); } catch { return; }
    if (raw === lastWritten) return;
    tasks = readFile();
    broadcast();
  });

  const wa = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    x: wa.x + wa.width - PET_W - 20, y: wa.y + 40, width: PET_W, height: PET_H,
    frame: false, transparent: true, alwaysOnTop: true, resizable: false, skipTaskbar: true,
    hasShadow: false, webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => app.quit());
});

app.on('window-all-closed', () => app.quit());
