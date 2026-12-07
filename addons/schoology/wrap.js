// Stratos on Schoology: this runs on your school's own Schoology pages (home, a course, an
// assignment, grades, the calendar) and swaps the page for Stratos' look. The address stays
// on schoology.com and everything is read with the login you already have there: no API key.
// Pages it doesn't cover stay as Schoology made them. "Classic view" shows the original page.
//
// This file goes first; app.js, home.js and pages.js follow in the same bundle and use SC.
'use strict';
const SC = (() => {
  const bridge = window.stratosClasses;
  const HOST = location.host;

  // ------------------------------------------------------------ where we are
  // Schoology's address -> the add-on's own route (after /home#). null: leave the page alone.
  function startRoute() {
    const p = location.pathname.replace(/\/+$/, '') || '/';
    let m;
    if (p === '/' || /^\/home(\/(course-dashboard|recent-activity|upcoming|assignments))?$/.test(p)) {
      return /^#\/[\w/%-]*$/.test(location.hash) ? location.hash : '#/';
    }
    if ((m = /^\/course\/(\d+)(?:\/(materials|updates|student_grades|info))?$/.exec(p))) {
      const f = /^\d+$/.test(new URLSearchParams(location.search).get('f') || '') ? new URLSearchParams(location.search).get('f') : null;
      const tab = { materials: f ? `materials/0/${f}` : 'materials', updates: 'updates', student_grades: 'grades' }[m[2]] || '';
      return `#/course/${m[1]}${tab ? `/${tab}` : ''}`;
    }
    if (p === '/grades/grades') return '#/grades';
    if (/^\/calendar(\/|$)/.test(p)) return '#/calendar';
    if ((m = /^\/assignment\/(\d+)(?:\/info)?$/.exec(p))) {
      // The section isn't in the address; Schoology's page links back to its course.
      for (const a of document.querySelectorAll('#center-top a[href*="/course/"], #main a[href*="/course/"], a[href*="/course/"]')) {
        const s = /\/course\/(\d+)/.exec(a.getAttribute('href') || '');
        if (s) return `#/assignment/${s[1]}/${m[1]}`;
      }
      return null;
    }
    return null;
  }
  const start = startRoute();
  if (start == null || !bridge) throw new Error('stratos: not a page the add-on covers');

  // Schoology asks for these two with every change (turning work in, comments).
  const ds = window.Drupal?.settings?.s_common || {};
  const CSRF = { key: String(ds.csrf_key || ''), token: String(ds.csrf_token || '') };

  // ------------------------------------------------------------ take over the page
  try { window.stop(); } catch { /* already loaded */ }
  history.replaceState(null, '', `/home${start}`);
  for (const n of document.querySelectorAll('link[rel~="stylesheet"], style')) n.remove();
  document.documentElement.removeAttribute('class');
  document.body.removeAttribute('class');
  document.body.removeAttribute('style');
  document.body.innerHTML = `<nav class="top">
    <button class="back" id="back" title="Back" hidden><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
    <a class="brand" href="#/"><span class="logo"><svg viewBox="0 0 24 24"><path d="M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/></svg></span>Schoology</a>
    <div class="tabs" id="navtabs"><a href="#/" data-nav="home">Classes</a><a href="#/grades" data-nav="grades">Grades</a><a href="#/calendar" data-nav="calendar">Calendar</a></div>
    <div class="tools">
      <span class="when" id="when"></span>
      <button class="ibtn" id="refresh" title="Refresh"><svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg></button>
      <button class="classic" id="openSc" title="See this page the way Schoology shows it">Classic view</button>
      <button class="ibtn" id="opts" title="More"><svg viewBox="0 0 24 24" class="fill"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>
    </div>
  </nav><main id="app"></main>`;
  const style = document.createElement('style');
  style.textContent = SC_CSS; // eslint-disable-line no-undef -- put in front of the bundle by Stratos
  document.head.append(style);
  document.title = 'Schoology';

  // ------------------------------------------------------------ Schoology's API, as you
  // Schoology allows only so many calls a second: three at a time, spaced out, and a pause
  // when it says "too many".
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let inflight = 0;
  let nextAt = 0;
  const queue = [];
  async function slot() {
    while (inflight >= 3) await new Promise((r) => queue.push(r));
    inflight++;
    const wait = nextAt - Date.now();
    nextAt = Math.max(Date.now(), nextAt) + 150;
    if (wait > 0) await sleep(wait);
  }
  function free() { inflight--; queue.shift()?.(); }
  async function v1(path, { method = 'GET', json, bytes, mime } = {}) {
    const url = path.startsWith('/') ? path : `/v1/${path}`;
    for (let tries = 0; ; tries++) {
      await slot();
      let r;
      try {
        const headers = { Accept: 'application/json' };
        let body;
        if (method !== 'GET') {
          headers['X-Csrf-Key'] = CSRF.key;
          headers['X-Csrf-Token'] = CSRF.token;
          if (bytes) { body = bytes; headers['Content-Type'] = mime || 'application/octet-stream'; } else { body = JSON.stringify(json || {}); headers['Content-Type'] = 'application/json'; }
        }
        r = await fetch(url, { method, headers, body, credentials: 'include' });
      } finally { free(); }
      if (r.status === 429 && tries < 5) { await sleep(1500 * (tries + 1)); continue; }
      // Logged out: Schoology sends you to its login page.
      if (r.status === 401 || (r.redirected && /\/login/.test(r.url))) throw Object.assign(new Error('auth'), { status: 401 });
      if (!r.ok) {
        let why = '';
        if (method !== 'GET') { try { why = (await r.text()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160); } catch { /* none */ } }
        throw Object.assign(new Error(why || `Schoology said ${r.status}`), { status: r.status });
      }
      const text = await r.text();
      try { return text ? JSON.parse(text) : {}; } catch { return {}; }
    }
  }
  const cache = new Map(); // path -> { at, data }, for two minutes
  async function get(p, fresh) {
    const hit = cache.get(p);
    if (!fresh && hit && Date.now() - hit.at < 120000) return { data: hit.data };
    try {
      const data = await v1(p);
      cache.set(p, { at: Date.now(), data });
      if (cache.size > 300) cache.delete(cache.keys().next().value);
      return { data };
    } catch (e) { return { error: e.status === 401 ? 'auth' : e.message, status: e.status || 0 }; }
  }
  let uidP = null;
  function uid() {
    if (!uidP) {
      uidP = (async () => {
        let u = null;
        try { u = (await v1('app-user-info'))?.api_uid; } catch (e) { if (e.status === 401) throw e; }
        if (!u) u = (await v1('users/me'))?.id;
        if (!u) throw new Error('Couldn\'t find your Schoology account');
        return String(u);
      })().catch((e) => { uidP = null; throw e; });
    }
    return uidP;
  }

  // ------------------------------------------------------------ the summary Stratos keeps
  // Every class with its grade and what's due in the next two weeks. Stratos matches them with
  // your schedule, so the class you're in comes first (and the buddy knows them too).
  const wallEnd = (s) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d):(\d\d)(?::(\d\d))?)?/.exec(String(s || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59), +(m[6] || 0)).getTime() : null;
  };
  const stockPic = (u) => !u || /\/sites\/all\/themes\/|default|\/images\/course/i.test(u);
  function gradeOf(entry) {
    if (!entry) return null;
    const periods = new Map((entry.period || []).map((p) => [String(p.period_id), p.period_title || '']));
    const finals = (entry.final_grade || []).filter((g) => g && g.grade !== null && g.grade !== '' && g.grade !== undefined);
    const periodsOnly = finals.filter((g) => String(g.period_id) !== 'final');
    const g = periodsOnly[periodsOnly.length - 1] || finals[finals.length - 1];
    if (!g) return null;
    const n = Number(g.grade);
    return { value: Number.isFinite(n) ? n : null, text: Number.isFinite(n) ? `${Math.round(n * 10) / 10}%` : String(g.grade).slice(0, 8), period: periods.get(String(g.period_id)) || '' };
  }
  async function dueSoon(sid, from, to) {
    const out = [];
    for (let s = 0; s < 600; s += 200) {
      const r = await v1(`sections/${sid}/assignments?start=${s}&limit=200`);
      const list = r?.assignment || [];
      for (const a of list) {
        const due = wallEnd(a.due);
        if (due && due >= from && due <= to) out.push({ id: String(a.id), title: String(a.title || 'Assignment'), due, type: a.type || 'assignment' });
      }
      if (list.length < 200) break;
    }
    return out.sort((a, b) => a.due - b.due);
  }
  async function fetchAll() {
    const me = await uid();
    const r = await v1(`users/${me}/sections`);
    const sections = (r?.section || []).filter((s) => s.active !== 0 && s.active !== '0').map((s) => ({
      id: String(s.id),
      title: String(s.course_title || 'Class').trim(),
      section: String(s.section_title || '').trim(),
      code: String(s.course_code || s.section_code || '').trim(),
      pic: stockPic(s.profile_url) ? null : String(s.profile_url).replace('/imagecache/profile_sm/', '/imagecache/profile_reg/'),
      pic0: stockPic(s.profile_url) ? null : String(s.profile_url),
      location: String(s.location || '').trim(),
      courseId: s.course_id ? String(s.course_id) : null,
    }));
    const now = Date.now();
    await Promise.all(sections.map(async (s) => {
      try {
        const g = await v1(`users/${me}/grades?section_id=${s.id}`);
        s.grade = gradeOf((g?.section || []).find((x) => String(x.section_id) === s.id) || g?.section?.[0]);
      } catch (e) { if (e.status === 401) throw e; s.grade = null; }
      try { s.due = await dueSoon(s.id, now - 3 * 86400000, now + 14 * 86400000); } catch (e) { if (e.status === 401) throw e; s.due = []; }
    }));
    return { sections };
  }
  let busy = null;
  let lastErr = null;
  function refresh() {
    if (!busy) {
      busy = (async () => {
        try { await bridge.feed(await fetchAll()); lastErr = null; } catch (e) { lastErr = e.status === 401 ? 'auth' : e.message; }
        busy = null;
      })();
    }
    return busy.then(state);
  }
  async function state() {
    const s = await bridge.state();
    return s && { ...s, connected: true, host: HOST, loading: !!busy, error: lastErr };
  }

  // ------------------------------------------------------------ turning work in
  async function upload(f) {
    const md5 = await bridge.md5(f.bytes);
    const meta = await v1('upload', { method: 'POST', json: { filename: f.name, filesize: f.bytes.length, md5_checksum: md5 } });
    let loc;
    try { loc = new URL(String(meta.upload_location || '')); } catch { throw new Error('Schoology didn\'t give an upload address'); }
    if (!/(^|\.)schoology\.com$/i.test(loc.hostname) || !loc.pathname.startsWith('/v1/')) throw new Error('Unexpected upload address');
    // Sent to your school's address, where you're logged in.
    const done = await v1(loc.pathname + loc.search, { method: 'PUT', bytes: f.bytes, mime: f.mime });
    return String(done?.id || meta.id);
  }
  const ID = /^\d{1,15}$/;
  const escH = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GDOC = /^https:\/\/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([\w-]{20,})/;
  async function submit(sid, gid, req) {
    try {
      if (!ID.test(String(sid)) || !ID.test(String(gid)) || !req) throw new Error('Bad assignment');
      const base = `sections/${sid}/submissions/${gid}`;
      const text = (body) => v1(`${base}/create`, { method: 'POST', json: { body: String(body).slice(0, 60000) } });
      const files = async (list) => {
        const ids = [];
        for (const f of list) ids.push(await upload(f));
        return v1(`${base}/file`, { method: 'POST', json: { 'file-attachment': { id: ids } } });
      };
      if (req.kind === 'text') await text(req.body || '');
      else if (req.kind === 'files') {
        const list = (req.files || []).slice(0, 10).map((f) => ({ name: String(f.name || 'file').slice(0, 200), mime: String(f.mime || 'application/octet-stream'), bytes: f.data }));
        if (!list.length || list.some((f) => !f.bytes?.length) || list.reduce((n, f) => n + f.bytes.length, 0) > 100 * 1024 * 1024) throw new Error('Pick files up to 100 MB in total');
        await files(list);
      } else if (req.kind === 'gdoc') {
        const g = GDOC.exec(String(req.url || ''));
        if (!g) throw new Error('That isn\'t a Google Docs, Slides or Sheets link');
        const title = String(req.title || 'My work').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120) || 'My work';
        if (req.as === 'link') await text(`<p><a href="${escH(g[0])}">${escH(title)}</a></p>`);
        else {
          // A PDF of the doc beside this page, as it is now (Stratos exports it with your Google login).
          const pdf = await bridge.matePdf();
          if (!pdf?.bytes) throw new Error(pdf?.error || 'Couldn\'t export the doc');
          await files([{ name: `${title}.pdf`, mime: 'application/pdf', bytes: pdf.bytes }]);
        }
      } else throw new Error('Unknown kind');
      for (const k of [...cache.keys()]) if (k.startsWith(`${base}/`) || k.startsWith(`sections/${sid}/assignments`)) cache.delete(k);
      refresh();
      return { ok: true };
    } catch (e) { return { error: e.status === 401 ? 'auth' : e.message }; }
  }
  async function comment(sid, aid, body) {
    try {
      if (!ID.test(String(sid)) || !ID.test(String(aid))) throw new Error('Bad assignment');
      await v1(`sections/${sid}/assignments/${aid}/comments`, { method: 'POST', json: { uid: await uid(), comment: String(body).slice(0, 5000) } });
      cache.delete(`sections/${sid}/assignments/${aid}/comments`);
      return { ok: true };
    } catch (e) { return { error: e.status === 401 ? 'auth' : e.message }; }
  }

  // Links to Schoology's own pages open the way Schoology shows them (Classic view).
  const classicUrl = (url) => {
    try { const u = new URL(url, location.href); if (u.host === HOST && !u.hash) u.hash = 'stratos-classic'; return u.href; } catch { return url; }
  };
  return {
    host: HOST,
    state, refresh, get,
    me: async () => { try { return { uid: await uid(), host: HOST }; } catch (e) { return { error: e.status === 401 ? 'auth' : e.message }; } },
    hide: (id, on) => bridge.hide(id, on),
    link: (id, key) => bridge.link(id, key),
    open: (url) => bridge.open(classicUrl(url)),
    side: (url) => bridge.side(classicUrl(url)),
    mate: () => bridge.mate(),
    submit, comment,
    onChange: (fn) => bridge.onChange(fn),
    off: () => bridge.off(),
    // This page the way Schoology shows it, in this tab.
    classic: (url) => { location.href = classicUrl(url || `/home`); },
  };
})();
