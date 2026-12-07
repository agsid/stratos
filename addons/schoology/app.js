// Stratos' Schoology app: the core (state, routing, helpers). Views are in home.js and pages.js.
// Everything comes from window.stratosClasses: the browser talks to api.schoology.com with
// the student's own key and hands back JSON. Nothing here can write to Schoology.
'use strict';
const api = window.stratosClasses;
const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
let S = null;          // classes state from the browser (cards, schedule, host…)
let ME = null;         // { uid, host }
let got = 0;           // when S arrived (the countdown runs from it)
let fresh = false;     // next requests skip the two-minute cache (after Refresh)
let scUrl = null;      // what "Open in Schoology" opens for the current view
let renderId = 0;

// ---------------------------------------------------------------- helpers
const PALETTE = ['#7c6cf0', '#e0664f', '#2fa596', '#d9a93c', '#4a8ee6', '#d35aa3', '#62b25b', '#e05252', '#3aa0c8', '#b07ce8'];
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const colorOf = (c) => c?.cls?.color || PALETTE[hash(c?.title || '') % PALETTE.length];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const hm = (m) => { const h = Math.floor(m / 60); return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`; };
const initials = (t) => String(t).split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(and|of|the|to|in)$/i.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayStart = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
// "2026-12-08 23:59:00" is wall-clock time where the student is.
function wall(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(s || ''));
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime() : null;
}
const unix = (n) => (n ? Number(n) * 1000 : null);
function dueWhen(t) {
  if (!t) return { text: 'No due date', cls: '' };
  const d = new Date(t);
  const diff = Math.round((dayStart(t) - dayStart(Date.now())) / 86400000);
  const time = d.getHours() === 23 && d.getMinutes() === 59 ? '' : ` ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  if (t < Date.now()) return { text: diff === 0 ? `Today${time}` : diff === -1 ? 'Yesterday' : d.toLocaleDateString([], { month: 'short', day: 'numeric' }), cls: diff >= -7 ? 'late' : '' };
  if (diff === 0) return { text: `Today${time}`, cls: 'soon' };
  if (diff === 1) return { text: `Tomorrow${time}`, cls: 'soon' };
  if (diff < 7) return { text: d.toLocaleDateString([], { weekday: 'short' }) + time, cls: '' };
  return { text: d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + (d.getFullYear() !== new Date().getFullYear() ? `, ${d.getFullYear()}` : ''), cls: '' };
}
const ago = (t) => {
  if (!t) return '';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
};
function bgStyle(c) {
  const col = colorOf(c);
  const grad = `radial-gradient(120% 90% at 85% 10%, color-mix(in srgb, ${col} 85%, #fff 15%) 0%, ${col} 35%, color-mix(in srgb, ${col} 55%, #0d0c12) 100%)`;
  return c?.pic ? `background-image: url("${encodeURI(c.pic)}"), ${grad}` : `background-image: ${grad}`;
}
// Course pictures: the bigger copy, then Schoology's own size, then a color.
function fixPics(root) {
  for (const el of root.querySelectorAll('[data-pic]')) {
    const c = cardById(el.dataset.pic);
    if (!c?.pic) continue;
    const probe = new Image();
    probe.onerror = () => {
      if (c.pic0 && c.pic !== c.pic0) { c.pic = c.pic0; probe.src = c.pic; } else c.pic = null;
      root.querySelectorAll(`[data-pic="${CSS.escape(c.id)}"]`).forEach((n) => n.setAttribute('style', bgStyle(c)));
    };
    probe.src = c.pic;
  }
}
const cardById = (id) => S?.cards?.find((c) => c.id === String(id)) || null;
const meta = (c) => [c?.cls?.teacher, c?.cls?.room ? `Room ${c.cls.room}` : c?.location, c?.section].filter(Boolean).join(' · ');
const gradeColor = (v) => (v == null ? 'rgba(255,255,255,.3)' : v >= 90 ? '#4ade80' : v >= 80 ? '#85B7EB' : v >= 70 ? '#fbbf24' : '#f87171');
const pct = (g, max) => (g != null && max ? Math.round((Number(g) / Number(max)) * 1000) / 10 : null);
const ICON = {
  assignment: '<svg viewBox="0 0 24 24"><path d="M8 4h8l3 3v13H5V4zM9 12l2 2 4-4"/></svg>',
  discussion: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/></svg>',
  document: '<svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/></svg>',
  page: '<svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM9 8h6M9 12h6M9 16h4"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  assessment: '<svg viewBox="0 0 24 24"><path d="M9 4h6l1 2h3v15H5V6h3zM9 12l2 2 4-4"/></svg>',
  media: '<svg viewBox="0 0 24 24"><path d="M4 5h16v14H4zM10 9l5 3-5 3z"/></svg>',
  file: '<svg viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7zM14 3v5h5"/></svg>',
  pencil: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  dots: '<svg viewBox="0 0 24 24" class="fill"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
};
const iconFor = (type) => ICON[{ 'assessment_v2': 'assessment', 'media-album': 'media', 'package': 'file', 'test': 'assessment', 'quiz': 'assessment' }[type] || type] || ICON.file;

// Schoology's rich text, cleaned: known tags only, no scripts/styles/handlers; links open in a tab.
const KEEP = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'SUB', 'SUP', 'UL', 'OL', 'LI', 'A', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'CODE', 'SPAN', 'DIV', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'IMG', 'HR']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'LINK', 'META', 'SVG', 'MATH', 'VIDEO', 'AUDIO']);
function clean(html) {
  const doc = new DOMParser().parseFromString(`<div>${String(html || '')}</div>`, 'text/html');
  const walk = (node) => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) continue;
      if (ch.nodeType !== 1 || DROP.has(ch.tagName)) { ch.remove(); continue; }
      walk(ch);
      if (!KEEP.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); continue; }
      const href = ch.getAttribute('href'); const src = ch.getAttribute('src');
      for (const a of [...ch.attributes]) ch.removeAttribute(a.name);
      if (ch.tagName === 'A' && href && /^https?:\/\//i.test(href)) ch.setAttribute('data-href', href);
      if (ch.tagName === 'IMG') { if (src && /^https:\/\//i.test(src)) { ch.setAttribute('src', src); ch.setAttribute('loading', 'lazy'); } else ch.remove(); }
    }
  };
  const box = doc.body.firstChild;
  walk(box);
  return box.innerHTML;
}
const looksHtml = (s) => /<[a-z][\s\S]*>/i.test(String(s || ''));
const rich = (s) => (looksHtml(s) ? clean(s) : esc(s).replace(/\n/g, '<br>'));
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-href]');
  if (!a) return;
  e.preventDefault();
  // Things you work on (Google Docs, files, links in instructions, turning in) open beside
  // this page in split view; everything else in a new tab.
  if (a.closest('.rich, .att, [data-side]')) api.side(a.dataset.href); else api.open(a.dataset.href);
});

// ---------------------------------------------------------------- data
async function get(path, opt = {}) {
  const r = await api.get(path, opt.fresh ?? fresh);
  if (!r) throw Object.assign(new Error('No answer'), { status: 0 });
  if (r.error) {
    if (r.error === 'auth') { S && (S.error = 'auth'); }
    throw Object.assign(new Error(r.error), { status: r.status || 0 });
  }
  return r.data;
}
// Lists come in pages of up to 200.
async function getAll(path, key, max = 600) {
  const out = [];
  for (let start = 0; start < max; start += 200) {
    const d = await get(`${path}${path.includes('?') ? '&' : '?'}start=${start}&limit=200`);
    const list = d?.[key] || [];
    out.push(...list);
    if (list.length < 200) break;
  }
  return out;
}
const people = new Map();
async function person(uid) {
  if (!uid) return null;
  if (!people.has(uid)) people.set(uid, get(`users/${uid}`).catch(() => null));
  return people.get(uid);
}
const nameOf = (u) => u?.name_display || [u?.name_first_preferred || u?.name_first, u?.name_last].filter(Boolean).join(' ') || 'Someone';
const avatar = (u) => {
  const pic = u?.picture_url || u?.profile_url;
  if (pic && /^https:\/\//.test(pic) && !/default/i.test(pic)) return `<img src="${esc(pic)}" alt="">`;
  return `<span class="avatar">${esc(initials(nameOf(u)) || '?')}</span>`;
};
// Grades for one class: { periods, finals, cats, byAssignment }.
const gradeCache = new Map();
function gradesFor(sid) {
  const k = String(sid);
  if (!gradeCache.has(k) || fresh) {
    gradeCache.set(k, get(`users/${ME.uid}/grades?section_id=${k}`).then((g) => {
      const sec = (g?.section || []).find((x) => String(x.section_id) === k) || g?.section?.[0] || {};
      const by = new Map();
      for (const p of sec.period || []) for (const a of p.assignment || []) by.set(String(a.assignment_id), { ...a, period_id: p.period_id, period_title: p.period_title });
      return { periods: sec.period || [], finals: sec.final_grade || [], cats: sec.grading_category || [], byAssignment: by };
    }).catch((e) => { gradeCache.delete(k); throw e; }));
  }
  return gradeCache.get(k);
}
const assignCache = new Map();
function assignmentsOf(sid) {
  const k = String(sid);
  if (!assignCache.has(k) || fresh) assignCache.set(k, getAll(`sections/${k}/assignments`, 'assignment').catch((e) => { assignCache.delete(k); throw e; }));
  return assignCache.get(k);
}
function scoreText(g) {
  if (!g) return null;
  if (Number(g.exception) === 1) return { text: 'Excused', tag: '' };
  if (Number(g.exception) === 2) return { text: 'Incomplete', tag: 'warn' };
  if (Number(g.exception) === 3) return { text: 'Missing', tag: 'bad' };
  if (g.grade == null || g.grade === '') return null;
  const p = pct(g.grade, g.max_points);
  return { text: g.max_points ? `${+g.grade}/${+g.max_points}` : String(g.grade), pct: p, tag: p == null ? '' : p >= 80 ? 'good' : p >= 65 ? 'warn' : 'bad' };
}

// ---------------------------------------------------------------- menus
let menuEl = null;
function closeMenu() { menuEl?.remove(); menuEl = null; document.querySelectorAll('.open').forEach((b) => b.classList.remove('open')); }
function openMenu(anchor, items) {
  closeMenu();
  menuEl = document.createElement('div');
  menuEl.className = 'menu';
  for (const it of items) {
    if (it.sep) { menuEl.append(document.createElement('hr')); continue; }
    if (it.title) { const l = document.createElement('div'); l.className = 'lbl'; l.textContent = it.title; menuEl.append(l); continue; }
    const b = document.createElement('button');
    if (it.color) { const i = document.createElement('i'); i.style.background = it.color; b.append(i); }
    b.append(document.createTextNode(it.label));
    b.className = [it.on ? 'on' : '', it.danger ? 'danger' : ''].join(' ').trim();
    b.onclick = (e) => { e.stopPropagation(); closeMenu(); it.run(); };
    menuEl.append(b);
  }
  document.body.append(menuEl);
  const r = anchor.getBoundingClientRect();
  const w = menuEl.offsetWidth; const h = menuEl.offsetHeight;
  menuEl.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
  menuEl.style.top = `${r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6}px`;
  anchor.classList.add('open');
}
document.addEventListener('click', (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
addEventListener('scroll', closeMenu, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

// ---------------------------------------------------------------- routing
const VIEWS = {}; // filled by home.js and pages.js: name -> async (el, params) => {}
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [name = 'home', ...params] = parts;
  return { name: VIEWS[name] ? name : 'home', params };
}
async function render(keepScroll) {
  closeMenu();
  const id = ++renderId;
  const r = route();
  const y = scrollY;
  document.querySelectorAll('#navtabs a').forEach((a) => a.classList.toggle('on', a.dataset.nav === r.name || (a.dataset.nav === 'home' && ['course', 'assignment', 'item'].includes(r.name) && false)));
  $('#back').hidden = ['home', 'grades', 'calendar'].includes(r.name);
  $('#refresh').classList.toggle('spin', !!S?.loading);
  $('#when').textContent = S?.at ? `Updated ${new Date(S.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '';
  scUrl = S?.host ? `https://${S.host}/home` : null;
  if (!S) return;
  if (!S.connected) { $('.top .tabs').hidden = true; VIEWS.connect(document.createElement('div')); return; }
  $('.top .tabs').hidden = false;
  const el = document.createElement('div');
  el.className = 'view';
  el.isCurrent = () => id === renderId;
  try { await VIEWS[r.name](el, r.params); } catch (e) { el.innerHTML = errorBox(e); }
  if (id !== renderId) return;
  app.replaceChildren(el);
  fixPics(el);
  if (keepScroll) scrollTo(0, y); else if (!keepScroll) scrollTo(0, 0);
  fresh = false;
}
function errorBox(e, what = 'this') {
  if (e?.message === 'auth' || S?.error === 'auth') return '<div class="banner"><span>Schoology isn\'t accepting Stratos\' key anymore (it may have been reset).</span><button class="btn primary" onclick="api.connect(S.host)">Reconnect</button></div>';
  const msg = e?.status === 403 ? 'Your school doesn\'t let students see this through the API.' : e?.status === 404 ? 'Schoology couldn\'t find it.' : `Couldn't load ${what}${e?.message ? ` (${esc(e.message)})` : ''}.`;
  return `<div class="err"><span>${msg}</span>${scUrl ? `<button class="btn" data-href="${esc(scUrl)}">${ICON.ext}Open in Schoology</button>` : ''}</div>`;
}
const setSc = (url) => { scUrl = url; };
addEventListener('hashchange', () => render(false));
$('#back').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#/'));
$('#openSc').onclick = () => scUrl && api.open(scUrl);
$('#refresh').onclick = async () => {
  fresh = true; gradeCache.clear(); assignCache.clear(); people.clear();
  if (S) S.loading = true;
  $('#refresh').classList.add('spin');
  S = await api.refresh(); got = Date.now();
  fresh = true;
  render(true);
};
$('#opts').onclick = (e) => {
  e.stopPropagation();
  const items = [];
  if (S?.connected) items.push({ label: 'Disconnect Schoology', run: async () => { if (confirm('Disconnect Schoology? Stratos forgets its key.')) { await api.disconnect(); load(); } } });
  items.push({ label: 'Remove the Schoology app', danger: true, run: async () => { if (confirm('Remove the Schoology app from Stratos? You can get it again any time.')) { await api.uninstall(); location.reload(); } } });
  openMenu(e.currentTarget, items);
};

async function load(keepScroll = true) {
  S = await api.state(); got = Date.now();
  if (S?.connected && !ME?.uid) { ME = await api.me(); if (ME?.error) ME = null; }
  render(keepScroll);
}
api.onChange(() => load(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden && route().name === 'home') load(true); });
// The home countdown moves on its own; the schedule is asked again every minute.
setInterval(() => { if (!menuEl && route().name === 'home' && S?.cards?.some((c) => c.now || c.next)) render(true); }, 30000);
setInterval(() => { if (!menuEl && route().name === 'home') load(true); }, 60000);
