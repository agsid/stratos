// Schoology's API (api.schoology.com/v1) with the student's own API key, the one Schoology
// shows on <school>.schoology.com/api. Stratos reads it from that page once (see main.js) and
// keeps it encrypted with the OS keychain (safeStorage), like passwords. Requests are signed
// the simple way Schoology allows for personal keys: OAuth 1.0 PLAINTEXT.
'use strict';
const fs = require('fs');
const path = require('path');
const { net, safeStorage } = require('electron');

const API = 'https://api.schoology.com/v1/';
let file = null;
let cacheFile = null;
let creds = null; // { key, secret, uid, host }
let cache = { at: 0, data: null, links: {} };

function init(dir) {
  file = path.join(dir, 'schoology.vault');
  cacheFile = path.join(dir, 'schoology-cache.json');
  try { if (safeStorage.isEncryptionAvailable()) creds = JSON.parse(safeStorage.decryptString(fs.readFileSync(file))); } catch { creds = null; }
  try { cache = { at: 0, data: null, links: {}, ...JSON.parse(fs.readFileSync(cacheFile, 'utf8')) }; } catch { /* first run */ }
}
const connected = () => !!(creds?.key && creds?.secret);
const host = () => creds?.host || null;
function save(c) {
  creds = { key: String(c.key), secret: String(c.secret), uid: c.uid ? Number(c.uid) : null, host: c.host || null };
  if (!safeStorage.isEncryptionAvailable()) throw new Error('No keychain to keep your Schoology key safe');
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, safeStorage.encryptString(JSON.stringify(creds)), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
function clear() {
  creds = null;
  getCache.clear();
  cache = { at: 0, data: null, links: cache.links || {} };
  try { fs.unlinkSync(file); } catch { /* not there */ }
  writeCache();
}
function writeCache() { if (cacheFile) fs.promises.writeFile(cacheFile, JSON.stringify(cache)).catch(() => {}); }

const crypto = require('crypto');
const nonce = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
function auth() {
  const enc = encodeURIComponent;
  return `OAuth realm="Schoology%20API", oauth_consumer_key="${enc(creds.key)}", oauth_signature_method="PLAINTEXT", `
    + `oauth_timestamp="${Math.floor(Date.now() / 1000)}", oauth_nonce="${nonce()}", oauth_version="1.0", oauth_signature="${enc(creds.secret)}%26"`;
}
async function api(p, opt = {}) {
  if (!connected()) throw Object.assign(new Error('Not connected'), { auth: true });
  if (opt.method && opt.method !== 'GET') return send(API + p, opt);
  // Schoology answers some calls (users/me) with a redirect; follow it by hand so every hop is signed.
  let url = API + p;
  for (let hop = 0; hop < 3; hop++) {
    const r = await net.fetch(url, { headers: { Authorization: auth(), Accept: 'application/json' }, redirect: 'manual' });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      const next = new URL(r.headers.get('location'), url);
      if (next.hostname !== 'api.schoology.com') throw new Error('Unexpected redirect');
      url = next.href;
      continue;
    }
    // 401 is a bad key; 403 just means this one thing isn't open to students (or needs a filter).
    if (r.status === 401) throw Object.assign(new Error('Schoology didn\'t accept the key'), { auth: true });
    if (!r.ok) throw Object.assign(new Error(`Schoology said ${r.status}`), { status: r.status });
    return r.json();
  }
  throw new Error('Too many redirects');
}

// Writes (turning work in, comments): no redirects followed, JSON (or raw bytes) in.
async function send(url, { method, json, bytes, mime }) {
  const headers = { Authorization: auth(), Accept: 'application/json' };
  let body;
  if (bytes) { body = bytes; headers['Content-Type'] = mime || 'application/octet-stream'; } else { body = JSON.stringify(json || {}); headers['Content-Type'] = 'application/json'; }
  const r = await net.fetch(url, { method, headers, body, redirect: 'error' });
  if (r.status === 401) throw Object.assign(new Error('Schoology didn\'t accept the key'), { auth: true });
  if (!r.ok) {
    let why = '';
    try { why = (await r.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160); } catch { /* none */ }
    throw Object.assign(new Error(why || `Schoology said ${r.status}`), { status: r.status });
  }
  const text = await r.text();
  try { return text ? JSON.parse(text) : {}; } catch { return {}; }
}
// Schoology's three-step upload: say what's coming, send the bytes, get a file id back.
async function upload(filename, bytes, mime) {
  const md5 = crypto.createHash('md5').update(bytes).digest('hex');
  const meta = await send(`${API}upload`, { method: 'POST', json: { filename, filesize: bytes.length, md5_checksum: md5 } });
  let loc;
  try { loc = new URL(String(meta.upload_location || '')); } catch { throw new Error('Schoology didn\'t give an upload address'); }
  if (loc.hostname !== 'api.schoology.com') throw new Error('Unexpected upload address');
  loc.protocol = 'https:';
  const f = await send(loc.href, { method: 'PUT', bytes, mime });
  return String(f?.id || meta.id);
}
// Turn in work. kind: 'text' (body: HTML), 'file' (files: [{ name, mime, bytes }]).
async function submit(sectionId, gradeItemId, kind, payload) {
  const sid = String(sectionId); const gid = String(gradeItemId);
  if (!/^\d+$/.test(sid) || !/^\d+$/.test(gid)) throw new Error('Bad assignment');
  let out;
  if (kind === 'text') out = await send(`${API}sections/${sid}/submissions/${gid}/create`, { method: 'POST', json: { body: String(payload.body || '').slice(0, 60000) } });
  else if (kind === 'file') {
    const ids = [];
    for (const f of payload.files.slice(0, 10)) ids.push(await upload(f.name, f.bytes, f.mime));
    out = await send(`${API}sections/${sid}/submissions/${gid}/file`, { method: 'POST', json: { 'file-attachment': { id: ids } } });
  } else throw new Error('Unknown kind');
  for (const k of [...getCache.keys()]) if (k.startsWith(`sections/${sid}/submissions/${gid}/`)) getCache.delete(k);
  return out;
}
async function comment(sectionId, assignmentId, text) {
  const sid = String(sectionId); const aid = String(assignmentId);
  if (!/^\d+$/.test(sid) || !/^\d+$/.test(aid)) throw new Error('Bad assignment');
  const uid = await userId();
  const out = await send(`${API}sections/${sid}/assignments/${aid}/comments`, { method: 'POST', json: { uid: String(uid), comment: String(text).slice(0, 5000) } });
  getCache.delete(`sections/${sid}/assignments/${aid}/comments`);
  return out;
}

async function userId() {
  if (creds.uid) return creds.uid;
  let uid = null;
  try { uid = (await api('app-user-info'))?.api_uid; } catch (e) { if (e.auth) throw e; }
  if (!uid) uid = (await api('users/me'))?.id;
  if (!uid) throw new Error('Couldn\'t find your Schoology account');
  creds.uid = Number(uid);
  try { save(creds); } catch { /* keep it in memory */ }
  return creds.uid;
}

// "2026-12-08 23:59:00" is wall-clock time where the student is.
function wall(s) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(s || ''));
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59), +(m[6] || 0)).getTime();
}
// Schoology's stock course pictures are tiny clip art: the page draws a color instead.
const stockPic = (u) => !u || /\/sites\/all\/themes\/|default|\/images\/course/i.test(u);

function gradeFor(entry) {
  if (!entry) return null;
  const periods = new Map((entry.period || []).map((p) => [String(p.period_id), p.period_title || '']));
  const finals = (entry.final_grade || []).filter((g) => g && g.grade !== null && g.grade !== '' && g.grade !== undefined);
  // The last graded period is the one going on now (Schoology lists them in order); the
  // whole-year "final" entry only when no period has a grade yet.
  const periodsOnly = finals.filter((g) => String(g.period_id) !== 'final');
  const g = periodsOnly[periodsOnly.length - 1] || finals[finals.length - 1];
  if (!g) return null;
  const n = Number(g.grade);
  return { value: Number.isFinite(n) ? n : null, text: Number.isFinite(n) ? `${Math.round(n * 10) / 10}%` : String(g.grade).slice(0, 8), period: periods.get(String(g.period_id)) || '' };
}

async function assignmentsFor(id, from, to) {
  const out = [];
  for (let start = 0; start < 600; start += 200) {
    const r = await api(`sections/${id}/assignments?start=${start}&limit=200`);
    const list = r?.assignment || [];
    for (const a of list) {
      const due = wall(a.due);
      if (!due || due < from || due > to) continue;
      out.push({ id: String(a.id), title: String(a.title || 'Assignment').slice(0, 200), due, type: a.type || 'assignment', url: a.web_url || null });
    }
    if (list.length < 200 || !r?.links?.next) break;
  }
  return out.sort((a, b) => a.due - b.due);
}

// Everything the Classes page shows, in one go. Grades and assignments are best effort: a
// school can hide either, and the page still shows the classes.
async function fetchAll() {
  const uid = await userId();
  const r = await api(`users/${uid}/sections`);
  const sections = (r?.section || []).filter((s) => s.active !== 0 && s.active !== '0').map((s) => ({
    id: String(s.id),
    title: String(s.course_title || 'Class').trim(),
    section: String(s.section_title || '').trim(),
    code: String(s.course_code || s.section_code || '').trim(),
    // A bigger copy of the picture when Schoology has one; the page falls back to the original.
    pic: stockPic(s.profile_url) ? null : String(s.profile_url).replace('/imagecache/profile_sm/', '/imagecache/profile_reg/'),
    pic0: stockPic(s.profile_url) ? null : String(s.profile_url),
    location: String(s.location || '').trim(),
    courseId: s.course_id ? String(s.course_id) : null,
  }));
  // Grades are asked for one class at a time (Schoology needs section_id).
  const grades = {};
  await Promise.all(sections.map(async (s) => {
    try {
      const g = await api(`users/${uid}/grades?section_id=${s.id}`);
      const e = (g?.section || []).find((x) => String(x.section_id) === s.id) || g?.section?.[0];
      const x = gradeFor(e);
      if (x) grades[s.id] = x;
    } catch (e) { if (e.auth) throw e; }
  }));
  const now = Date.now();
  const from = now - 3 * 86400000;
  const to = now + 14 * 86400000;
  const due = {};
  await Promise.all(sections.map(async (s) => {
    try { due[s.id] = await assignmentsFor(s.id, from, to); } catch (e) { if (e.auth) throw e; due[s.id] = []; }
  }));
  for (const s of sections) { s.grade = grades[s.id] || null; s.due = due[s.id] || []; }
  cache.at = Date.now();
  cache.data = { sections, host: creds.host };
  writeCache();
  return cache.data;
}
const cached = () => ({ at: cache.at, data: cache.data });
const hidden = () => cache.hidden || [];
function hide(sectionId, on) {
  const id = String(sectionId);
  const h = new Set(cache.hidden || []);
  if (on) h.add(id); else h.delete(id);
  cache.hidden = [...h].slice(0, 200);
  writeCache();
}

// Read-only access for the Schoology app's pages: only these kinds of paths, GET only.
const ALLOWED = [
  /^sections\/\d+$/,
  /^sections\/\d+\/(assignments|updates|documents|pages|page|discussions|events|grading_categories|grade_items)(\/\d+)?(\/comments)?$/,
  /^sections\/\d+\/submissions\/\d+\/\d+$/,
  /^sections\/\d+\/updates\/\d+\/comments$/,
  /^courses\/\d+\/folder\/\d+$/,
  /^users\/\d+$/,
  /^users\/\d+\/(grades|sections|events)$/,
];
const QUERY = /^[a-z_]+=[A-Za-z0-9_-]{0,40}$/;
const getCache = new Map(); // path -> { at, data } (two minutes; 300 entries at most)
async function get(p, fresh) {
  const [base, q = ''] = String(p || '').split('?');
  if (!ALLOWED.some((re) => re.test(base))) throw new Error('Not allowed');
  if (q && !q.split('&').every((kv) => QUERY.test(kv))) throw new Error('Not allowed');
  const key = q ? `${base}?${q}` : base;
  const hit = getCache.get(key);
  if (!fresh && hit && Date.now() - hit.at < 120000) return hit.data;
  const data = await api(key);
  getCache.set(key, { at: Date.now(), data });
  if (getCache.size > 300) getCache.delete(getCache.keys().next().value);
  return data;
}
async function me() { return { uid: connected() ? await userId() : null, host: host() }; }
const links = () => cache.links || {};
function link(sectionId, classKey) {
  cache.links = cache.links || {};
  if (classKey) cache.links[String(sectionId)] = String(classKey).slice(0, 60); else delete cache.links[String(sectionId)];
  writeCache();
}

module.exports = { init, connected, host, save, clear, fetchAll, cached, links, link, hidden, hide, get, me, submit, comment };
