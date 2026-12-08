// Shared task helpers (loaded by both the widget and the full app).
const STATUSES = ['To Do', 'In Progress', 'Waiting', 'Done'];

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const todayStr = () => ymd(new Date());
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const shortDate = (s) => parseYmd(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const isOverdue = (t) => !!t.due && t.status !== 'Done' && t.due < todayStr();

function dueLabel(t) {
  if (!t.due) return { text: 'No due date', cls: 'none' };
  const days = Math.round((parseYmd(t.due) - parseYmd(todayStr())) / 864e5);
  if (isOverdue(t)) return { text: `Overdue · ${shortDate(t.due)}`, cls: 'overdue' };
  if (days === 0) return { text: 'Due today', cls: 'today' };
  if (days === 1) return { text: 'Due tomorrow', cls: 'soon' };
  return { text: `Due ${shortDate(t.due)}`, cls: '' };
}

// Overdue first, then by due date (no due date last), then oldest created.
function byUrgency(a, b) {
  const oa = isOverdue(a), ob = isOverdue(b);
  if (oa !== ob) return oa ? -1 : 1;
  if (!a.due !== !b.due) return a.due ? -1 : 1;
  return (a.due || '').localeCompare(b.due || '') || (a.created || '').localeCompare(b.created || '');
}

function dueBadge(t) {
  const { text, cls } = dueLabel(t);
  const el = document.createElement('span');
  el.className = 'due ' + cls;
  el.textContent = text;
  return el;
}
