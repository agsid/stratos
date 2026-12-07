// Course pages (assignments, materials, updates, grades), one assignment, materials items,
// all grades, and the month calendar.
'use strict';

function wireGo(el) {
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-href]')) return;
    const go = e.target.closest('[data-go]');
    if (go) location.hash = go.dataset.go;
  });
}
async function courseCard(sid) {
  let c = cardById(sid);
  if (c) return c;
  const s = await get(`sections/${sid}`);
  return { id: String(sid), title: s.course_title || 'Class', section: s.section_title || '', pic: null, due: [], grade: null, courseId: s.course_id ? String(s.course_id) : null };
}
function banner(c, extra = '') {
  return `<div class="cbanner" style="--c:${colorOf(c)}"><div class="bg" data-pic="${esc(c.id)}" style='${bgStyle(c)}'></div>
    <div><h1>${esc(c.title)}</h1><div class="meta">${esc(meta(c))}</div></div>
    ${c.grade ? `<div class="gbig"><b>${esc(c.grade.text)}</b><small>${esc(c.grade.period || 'Grade')}</small></div>` : ''}${extra}</div>`;
}

// ---------------------------------------------------------------- a course
const TABS = [['assignments', 'Assignments'], ['materials', 'Materials'], ['updates', 'Updates'], ['grades', 'Grades']];
VIEWS.course = async (el, [sid, tab = 'assignments', ...rest]) => {
  const c = await courseCard(sid);
  setSc(`https://${S.host}/course/${sid}/${tab === 'grades' ? 'student_grades' : tab === 'updates' ? 'updates' : 'materials'}`);
  const body = document.createElement('div');
  const t = TABS.find((x) => x[0] === tab) ? tab : 'assignments';
  try { await COURSE_TABS[t](body, c, rest); } catch (e) { body.innerHTML = errorBox(e, t); }
  el.innerHTML = `${banner(c)}<div class="ctabs" style="--c:${colorOf(c)}">${TABS.map(([k, n]) => `<a href="#/course/${esc(sid)}/${k}" class="${k === t ? 'on' : ''}">${n}</a>`).join('')}</div>`;
  el.append(body);
  wireGo(el);
};
const COURSE_TABS = {};

COURSE_TABS.assignments = async (box, c) => {
  const [list, grades] = await Promise.all([assignmentsOf(c.id), gradesFor(c.id).catch(() => null)]);
  const now = Date.now();
  const rows = list.map((a) => ({ ...a, dueT: wall(a.due), g: grades?.byAssignment.get(String(a.id)) || null }));
  const upcoming = rows.filter((a) => a.dueT && a.dueT >= dayStart(now)).sort((a, b) => a.dueT - b.dueT);
  const nodue = rows.filter((a) => !a.dueT);
  const past = rows.filter((a) => a.dueT && a.dueT < dayStart(now)).sort((a, b) => b.dueT - a.dueT);
  const row = (a) => {
    const w = dueWhen(a.dueT);
    const sc = scoreText(a.g);
    const right = sc ? `<b>${esc(sc.text)}</b>${sc.pct != null ? `<small>${sc.pct}%</small>` : ''}` : a.max_points ? `<small>${+a.max_points} pts</small>` : '';
    return `<div class="row" data-go="#/assignment/${esc(c.id)}/${esc(a.id)}" style="--c:${colorOf(c)}"><span class="ic">${iconFor(a.type)}</span>
      <span class="tx"><b>${esc(a.title)}</b><small class="${a.dueT && !sc ? w.cls : ''}">${a.dueT ? `Due ${esc(w.text)}` : 'No due date'}${a.type && a.type !== 'assignment' ? ` · ${esc(a.type)}` : ''}</small></span>
      ${sc?.tag ? `<span class="tag ${sc.tag}">${sc.pct != null ? (sc.pct >= 80 ? 'Great' : sc.pct >= 65 ? 'OK' : 'Low') : esc(sc.text)}</span>` : ''}<span class="rt">${right}</span></div>`;
  };
  const sect = (title, arr, open = true) => (arr.length ? `<h4>${title} · ${arr.length}</h4><div class="rows">${(open ? arr : arr.slice(0, 40)).map(row).join('')}</div>` : '');
  box.innerHTML = rows.length ? sect('Upcoming', upcoming) + sect('No due date', nodue) + sect('Past', past) : '<div class="note">No assignments in this class yet.</div>';
};

COURSE_TABS.materials = async (box, c, path) => {
  // path: folder ids from the top, e.g. ["0", "123", "456"]
  const ids = path.length ? path : ['0'];
  if (!c.courseId) { box.innerHTML = errorBox({ status: 404 }, 'materials'); return; }
  const fid = ids[ids.length - 1];
  const d = await get(`courses/${c.courseId}/folder/${fid}`);
  const items = d?.['folder-item'] || [];
  // Folder names for the breadcrumb, remembered as you go down.
  const names = JSON.parse(sessionStorage.getItem(`fn:${c.id}`) || '{}');
  if (d?.self?.title && fid !== '0') names[fid] = d.self.title;
  sessionStorage.setItem(`fn:${c.id}`, JSON.stringify(names));
  const crumbs = ids.map((id, i) => `<button data-go="#/course/${esc(c.id)}/materials/${ids.slice(0, i + 1).join('/')}">${esc(i === 0 ? 'Materials' : names[id] || 'Folder')}</button>`).join('<span>›</span>');
  const row = (it) => {
    const type = it.type || 'document';
    let go = '';
    if (type === 'folder') go = `#/course/${c.id}/materials/${[...ids, it.id].join('/')}`;
    else if (type === 'assignment') go = `#/assignment/${c.id}/${it.id}`;
    else if (['page', 'document', 'discussion'].includes(type)) go = `#/item/${c.id}/${type}/${it.id}`;
    const ext = !go ? (/^https:\/\/[^/]*schoology\.com\//.test(it.url || '') && !/api\.schoology/.test(it.url) ? it.url : `https://${S.host}/course/${c.id}/materials?f=${fid}`) : '';
    return `<div class="row" ${go ? `data-go="${esc(go)}"` : `data-href="${esc(ext)}"`} style="--c:${type === 'folder' ? '#d9a93c' : colorOf(c)}"><span class="ic">${iconFor(type)}</span>
      <span class="tx"><b>${esc(it.title || 'Untitled')}</b><small>${esc(type === 'folder' ? 'Folder' : type.replace(/[-_]/g, ' '))}${Number(it.completed) === 1 ? ' · Done' : ''}</small></span>${go ? '' : `<span class="rt">${ICON.ext}</span>`}</div>`;
  };
  box.innerHTML = `<div class="crumbs">${crumbs}</div>${d?.self?.body ? `<div class="post rich">${rich(d.self.body)}</div>` : ''}${items.length ? `<div class="rows">${items.map(row).join('')}</div>` : '<div class="note">This folder is empty.</div>'}`;
  box.querySelectorAll('.row .rt svg').forEach((s) => { s.style.width = '15px'; s.style.color = 'var(--muted)'; });
};

COURSE_TABS.updates = async (box, c) => {
  const d = await get(`sections/${c.id}/updates?with_attachments=1&limit=30`);
  const list = d?.update || [];
  if (!list.length) { box.innerHTML = '<div class="note">No updates in this class.</div>'; return; }
  const users = await Promise.all(list.map((u) => person(u.uid)));
  box.innerHTML = list.map((u, i) => `<div class="post"><div class="who">${avatar(users[i])}<div><b>${esc(u.display_name || nameOf(users[i]))}</b><small>${esc(ago(unix(u.created) || unix(u.last_updated)))}</small></div></div>
    <div class="rich">${rich(u.body)}</div>${attachmentsHtml(u.attachments)}
    <div class="foot">${u.likes ? `<span>♥ ${+u.likes}</span>` : ''}${u.num_comments ? `<span>${+u.num_comments} comment${+u.num_comments === 1 ? '' : 's'}</span>` : ''}</div></div>`).join('');
};

// Grades for one class: periods, categories, every graded assignment.
let periodSel = {};
COURSE_TABS.grades = async (box, c) => {
  const [g, list, cats] = await Promise.all([gradesFor(c.id), assignmentsOf(c.id).catch(() => []), get(`sections/${c.id}/grading_categories`).catch(() => null)]);
  const titles = new Map(list.map((a) => [String(a.id), a]));
  const catInfo = new Map((cats?.grading_category || g.cats || []).map((x) => [String(x.id), x]));
  for (const x of g.cats) if (!catInfo.has(String(x.id))) catInfo.set(String(x.id), x);
  const periods = g.periods.filter((p) => (p.assignment || []).length);
  if (!periods.length) { box.innerHTML = '<div class="note">No grades posted in this class yet.</div>'; return; }
  const pid = periodSel[c.id] && periods.some((p) => String(p.period_id) === periodSel[c.id]) ? periodSel[c.id] : String(periods[periods.length - 1].period_id);
  const p = periods.find((x) => String(x.period_id) === pid);
  const fin = g.finals.find((f) => String(f.period_id) === pid);
  const catCards = (fin?.grading_category || []).filter((x) => x.grade != null).map((x) => {
    const info = catInfo.get(String(x.category_id));
    return `<div class="cat"><small>${esc(info?.title || 'Category')}${info?.weight ? ` · ${+info.weight}%` : ''}</small><b style="color:${gradeColor(Number(x.grade))}">${Math.round(Number(x.grade) * 10) / 10}%</b></div>`;
  }).join('');
  const rows = (p.assignment || []).slice().sort((a, b) => (wall(titles.get(String(b.assignment_id))?.due) || 0) - (wall(titles.get(String(a.assignment_id))?.due) || 0)).map((a) => {
    const info = titles.get(String(a.assignment_id));
    const sc = scoreText(a);
    const cat = catInfo.get(String(a.category_id));
    return `<div class="row" data-go="#/assignment/${esc(c.id)}/${esc(a.assignment_id)}" style="--c:${colorOf(c)}"><span class="ic">${iconFor(info?.type || a.type)}</span>
      <span class="tx"><b>${esc(info?.title || 'Assignment')}</b><small>${esc([cat?.title, info?.due ? `Due ${dueWhen(wall(info.due)).text}` : ''].filter(Boolean).join(' · '))}${a.comment ? ' · 💬' : ''}</small></span>
      <span class="rt">${sc ? `<b>${esc(sc.text)}</b>${sc.pct != null ? `<small>${sc.pct}%</small>` : ''}` : '<small>Not graded</small>'}</span></div>`;
  }).join('');
  box.innerHTML = `${periods.length > 1 ? `<div class="periods">${periods.map((x) => `<button data-p="${esc(x.period_id)}" class="${String(x.period_id) === pid ? 'on' : ''}">${esc(x.period_title || 'Period')}</button>`).join('')}</div>` : ''}
    ${fin?.grade != null ? `<div class="cats"><div class="cat" style="border-color:color-mix(in srgb, ${gradeColor(Number(fin.grade))} 40%, transparent)"><small>${esc(p.period_title || 'Overall')}</small><b style="color:${gradeColor(Number(fin.grade))}">${isFinite(fin.grade) ? `${Math.round(Number(fin.grade) * 10) / 10}%` : esc(fin.grade)}</b></div>${catCards}</div>` : catCards ? `<div class="cats">${catCards}</div>` : ''}
    <div class="rows">${rows}</div>`;
  box.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { periodSel[c.id] = b.dataset.p; render(true); }; });
};

// ---------------------------------------------------------------- attachments
const KINDS = [[/docs\.google\.com\/document/, 'Google Doc'], [/docs\.google\.com\/presentation/, 'Google Slides'], [/docs\.google\.com\/spreadsheets/, 'Google Sheets'], [/docs\.google\.com\/forms|forms\.gle/, 'Google Form'], [/drive\.google\.com/, 'Google Drive'], [/youtube\.com|youtu\.be/, 'YouTube'], [/sharepoint\.com|onedrive\.live/, 'OneDrive'], [/canva\.com/, 'Canva']];
const kindOf = (url) => (KINDS.find(([re]) => re.test(url)) || [])[1] || '';
function attachmentsHtml(att) {
  if (!att) return '';
  const out = [];
  for (const l of att.links?.link || []) if (/^https?:\/\//.test(l.url || '')) out.push(`<div class="att" data-href="${esc(l.url)}" title="Opens beside this page">${ICON.link}<span>${esc(l.title || l.url)}</span><small style="color:var(--muted)">${esc(kindOf(l.url))}</small></div>`);
  for (const f of att.files?.file || []) out.push(`<div class="att" data-file="1">${ICON.file}<span>${esc(f.title || f.filename || 'File')}</span><small style="color:var(--muted)">${f.filesize ? `${Math.max(1, Math.round(f.filesize / 1024))} KB` : ''}</small></div>`);
  for (const v of att.videos?.video || []) if (/^https?:\/\//.test(v.url || '')) out.push(`<div class="att" data-href="${esc(v.url)}">${ICON.media}<span>${esc(v.title || 'Video')}</span></div>`);
  return out.length ? `<div style="margin-top:10px">${out.join('')}</div>` : '';
}
// Files need Schoology's login to download: they open on Schoology's own page.
document.addEventListener('click', (e) => { if (e.target.closest('[data-file]') && scUrl) api.side(scUrl); });

// ---------------------------------------------------------------- one assignment
VIEWS.assignment = async (el, [sid, aid]) => {
  const c = await courseCard(sid);
  setSc(`https://${S.host}/assignment/${aid}`);
  const [a, grades] = await Promise.all([get(`sections/${sid}/assignments/${aid}?with_attachments=1`), gradesFor(sid).catch(() => null)]);
  const g = grades?.byAssignment.get(String(aid)) || null;
  const sc = scoreText(g);
  const due = wall(a.due);
  const w = dueWhen(due);
  const [comments, subs] = await Promise.all([
    Number(a.show_comments) === 0 ? Promise.resolve(null) : get(`sections/${sid}/assignments/${aid}/comments`).catch(() => null),
    a.grade_item_id && Number(a.allow_dropbox) === 1 ? get(`sections/${sid}/submissions/${a.grade_item_id}/${ME.uid}?with_attachments=1`).catch(() => null) : Promise.resolve(null),
  ]);
  const revs = (subs?.revision || []).filter((r) => Number(r.draft) !== 1).sort((x, y) => (y.created || 0) - (x.created || 0));
  let status = '';
  if (sc) status = `<span class="tag ${sc.tag}">${sc.pct != null ? 'Graded' : esc(sc.text)}</span>`;
  else if (revs.length) status = `<span class="tag good">Turned in${Number(revs[0].late) === 1 ? ' late' : ''}</span>`;
  else if (Number(a.allow_dropbox) === 1 && due && due < Date.now()) status = '<span class="tag bad">Not turned in</span>';
  else if (Number(a.allow_dropbox) === 1) status = '<span class="tag">Not turned in yet</span>';
  const cl = (comments?.comment || []).filter((x) => Number(x.status) !== 0);
  const users = await Promise.all(cl.map((x) => person(x.uid)));
  const desc = a.description ? `<div class="panel rich">${rich(a.description)}${attachmentsHtml(a.attachments)}</div>` : a.attachments ? `<div class="panel">${attachmentsHtml(a.attachments)}</div>` : '<div class="panel note">No instructions.</div>';
  el.innerHTML = `<div class="ahead"><span class="crumb" data-go="#/course/${esc(sid)}"><i style="background:${colorOf(c)}"></i>${esc(c.title)}</span>
      <h1>${esc(a.title || 'Assignment')}</h1>
      <div class="chips"><span class="${!sc && !revs.length ? w.cls : ''}">${due ? `Due ${esc(w.text)}${due >= dayStart(Date.now()) && due - Date.now() < 7 * 86400000 ? ` · ${esc(new Date(due).toLocaleDateString([], { month: 'short', day: 'numeric' }))}` : ''}` : 'No due date'}</span>${a.max_points ? `<span>${+a.max_points} points</span>` : ''}${a.type && a.type !== 'assignment' ? `<span>${esc(a.type)}</span>` : ''}${status}</div></div>
    <div class="acols"><div>${desc}
      ${cl.length ? `<h4>Comments · ${cl.length}</h4><div class="panel">${cl.map((x, i) => `<div class="comment">${avatar(users[i])}<div class="body"><b>${esc(nameOf(users[i]))}</b><small>${esc(ago(unix(x.created)))}</small><div class="rich">${rich(x.comment)}</div></div></div>`).join('')}</div>` : ''}
    </div><aside>
      <div class="panel"><h3>Grade</h3>${sc ? `<div class="score"><b style="color:${gradeColor(sc.pct)}">${esc(sc.text)}</b><small>${sc.pct != null ? `${sc.pct}%` : ''}</small></div>` : '<div class="note">Not graded yet</div>'}${g?.comment ? `<div class="rich" style="margin-top:8px;padding-top:10px;border-top:1px solid var(--line)"><small style="color:var(--muted)">Teacher's comment</small><div>${rich(g.comment)}</div></div>` : ''}</div>
      ${Number(a.allow_dropbox) === 1 ? `<div class="panel"><h3>Your work</h3>${revs.length ? revs.map((r, i) => `<div class="att" data-file="1">${ICON.assignment}<span>${i === 0 ? 'Latest' : `Revision ${revs.length - i}`} · ${esc(ago(unix(r.created)))}${Number(r.late) === 1 ? ' · late' : ''}</span></div>`).join('') : '<div class="note">Nothing turned in yet.</div>'}
        <button class="btn primary" data-side style="width:100%;justify-content:center;margin-top:10px" data-href="https://${esc(S.host)}/assignment/${esc(aid)}">${ICON.ext}${revs.length ? 'Open in Schoology' : 'Turn in on Schoology'}</button></div>` : `<button class="btn" style="justify-content:center" data-href="https://${esc(S.host)}/assignment/${esc(aid)}">${ICON.ext}Open in Schoology</button>`}
    </aside></div>`;
  wireGo(el);
};

// ---------------------------------------------------------------- pages, documents, discussions
VIEWS.item = async (el, [sid, kind, id]) => {
  const c = await courseCard(sid);
  const path = { page: `sections/${sid}/pages/${id}?withcontent=1`, document: `sections/${sid}/documents/${id}?with_attachments=1`, discussion: `sections/${sid}/discussions/${id}?with_attachments=1` }[kind];
  if (!path) { el.innerHTML = errorBox({ status: 404 }); return; }
  setSc(`https://${S.host}/course/${sid}/materials`);
  let d;
  try { d = await get(path); } catch (e) { if (kind === 'page') d = await get(`sections/${sid}/page/${id}?withcontent=1`); else throw e; }
  let extra = '';
  if (kind === 'discussion') {
    const cm = await get(`sections/${sid}/discussions/${id}/comments`).catch(() => null);
    const list = (cm?.comment || []).filter((x) => Number(x.status) !== 0).slice(0, 60);
    const users = await Promise.all(list.map((x) => person(x.uid)));
    extra = list.length ? `<h4>Replies · ${list.length}</h4><div class="panel">${list.map((x, i) => `<div class="comment">${avatar(users[i])}<div class="body"><b>${esc(nameOf(users[i]))}</b><small>${esc(ago(unix(x.created)))}</small><div class="rich">${rich(x.comment)}</div></div></div>`).join('')}</div>` : '';
  }
  const url = kind === 'document' ? (d.attachments?.links?.link?.[0]?.url || null) : null;
  el.innerHTML = `<div class="ahead"><span class="crumb" data-go="#/course/${esc(sid)}/materials"><i style="background:${colorOf(c)}"></i>${esc(c.title)} · Materials</span><h1>${esc(d.title || 'Untitled')}</h1></div>
    <div class="panel rich">${d.body ? rich(d.body) : ''}${attachmentsHtml(d.attachments)}${!d.body && !d.attachments ? '<div class="note">Open it in Schoology to see it.</div>' : ''}</div>
    ${url ? `<p><button class="btn primary" data-side data-href="${esc(url)}">${ICON.ext}Open link</button></p>` : ''}${extra}
    ${kind === 'discussion' && Number(d.comments_closed) !== 1 ? `<p><button class="btn" data-href="https://${esc(S.host)}/course/${esc(sid)}/materials">${ICON.ext}Reply on Schoology</button></p>` : ''}`;
  wireGo(el);
};

// ---------------------------------------------------------------- all grades
VIEWS.grades = async (el) => {
  setSc(`https://${S.host}/grades/grades`);
  const cards = (S.cards || []).filter((c) => !c.hidden);
  const withG = cards.filter((c) => c.grade?.value != null);
  const avg = withG.length ? Math.round((withG.reduce((n, c) => n + c.grade.value, 0) / withG.length) * 10) / 10 : null;
  el.innerHTML = `<div class="hello"><h1>Grades</h1><div class="sub">${avg != null ? `Average across ${withG.length} class${withG.length === 1 ? '' : 'es'}: <b style="color:${gradeColor(avg)}">${avg}%</b>` : 'Your grade in each class'}</div></div>
    <div class="gcards">${cards.map((c, i) => `<div class="gcard" data-go="#/course/${esc(c.id)}/grades" style="--c:${colorOf(c)}; animation: rise .5s var(--spring) both; animation-delay:${i * 30}ms">
      <div class="bg" data-pic="${esc(c.id)}" style='${bgStyle(c)}'></div>
      <div class="gtop"><h2>${esc(c.title)}<br><small>${esc(c.grade?.period || meta(c) || '')}</small></h2><span class="gnum" style="color:${c.grade ? gradeColor(c.grade.value) : 'rgba(255,255,255,.4)'}">${c.grade ? esc(c.grade.text) : '—'}</span></div>
      <div class="bar" style="max-width:none"><i style="width:${c.grade?.value != null ? Math.min(100, c.grade.value) : 0}%; background:${gradeColor(c.grade?.value)}"></i></div></div>`).join('')}</div>`;
  wireGo(el);
};

// ---------------------------------------------------------------- the month
let bigMonth = null;
VIEWS.calendar = async (el) => {
  setSc(`https://${S.host}/calendar`);
  if (!bigMonth) { const d = new Date(); bigMonth = new Date(d.getFullYear(), d.getMonth(), 1); }
  const events = await monthEvents(bigMonth);
  const byDay = new Map();
  for (const e of events) { const k = dayStart(e.start); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); }
  const today = dayStart(Date.now());
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(bigMonth.getFullYear(), bigMonth.getMonth(), 1 - bigMonth.getDay() + i);
    if (i >= 35 && d.getMonth() !== bigMonth.getMonth()) break;
    const evs = (byDay.get(d.getTime()) || []).sort((a, b) => a.start - b.start);
    cells.push(`<div class="d${d.getMonth() !== bigMonth.getMonth() ? ' out' : ''}${d.getTime() === today ? ' today' : ''}"><span class="n">${d.getDate()}</span>${evs.slice(0, 4).map((e) => {
      const go = e.card && e.assignmentId ? `#/assignment/${e.card.id}/${e.assignmentId}` : e.card ? `#/course/${e.card.id}` : '';
      return `<span class="e" style="--c:${e.card ? colorOf(e.card) : '#8b8b99'}" ${go ? `data-go="${esc(go)}"` : ''} title="${esc(e.title)}${e.card ? ` · ${esc(e.card.title)}` : ''}">${esc(e.title)}</span>`;
    }).join('')}${evs.length > 4 ? `<small style="color:var(--muted);padding:0 4px">+${evs.length - 4} more</small>` : ''}</div>`);
  }
  el.innerHTML = `<div class="hello" style="display:flex;align-items:flex-end;gap:10px"><div style="flex:1"><h1>${bigMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })}</h1><div class="sub">Assignments and events from Schoology</div></div>
      <button class="ibtn" data-m="-1">${ICON.left}</button><button class="btn" data-m="0">Today</button><button class="ibtn" data-m="1">${ICON.right}</button></div>
    <div class="bigcal">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<span class="dow">${d}</span>`).join('')}${cells.join('')}</div>`;
  el.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { const m = Number(b.dataset.m); const d = new Date(); bigMonth = m ? new Date(bigMonth.getFullYear(), bigMonth.getMonth() + m, 1) : new Date(d.getFullYear(), d.getMonth(), 1); render(true); }; });
  wireGo(el);
};

load(false);
