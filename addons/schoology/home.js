// Home: every class as a card (the one you're in now on top), with the calendar and your
// grades in the right-hand quarter. Also the "connect Schoology" screen.
'use strict';

VIEWS.connect = (el) => {
  const cols = PALETTE.slice(0, 9);
  el.innerHTML = `<div class="connect view">
    <div class="art">${cols.map((c, i) => `<i style="background: linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 50%, #0d0c12)); animation-delay:${i * 50}ms"></i>`).join('')}</div>
    <h2>Connect your Schoology</h2>
    <p>Your classes, assignments and grades, in one clean place. The class you're in right now is always on top.</p>
    <div class="rowc"><input id="host" value="${esc(S.host || '')}" placeholder="yourschool.schoology.com" spellcheck="false"><button class="btn primary" id="go">${S.connecting ? 'Connecting…' : 'Connect'}</button></div>
    <small>Stratos opens Schoology's API page. Log in and check "I am human": Stratos reveals your key,<br>closes the page and keeps the key encrypted on this computer. It's only ever sent to Schoology.</small>
  </div>`;
  app.replaceChildren(el);
  $('#go').onclick = () => api.connect($('#host').value);
};

let showHidden = false;
let calMonth = null;    // first day of the month the mini calendar shows
let calSel = null;      // selected day (ms)
const eventCache = new Map();

function heroHtml(c) {
  const s = S.school;
  const left = Math.max(0, Math.round((s.seconds - (Date.now() - got) / 1000) / 60));
  const chip = c.now
    ? `<span class="live"><span class="dot"></span>Now · ${c.today ? `until ${hm(c.today.end)} · ` : ''}${left} min left</span>`
    : `<span class="live next"><span class="dot"></span>Up next${c.today ? ` · ${hm(c.today.start)}` : ''}${left && s.state !== 'before' ? ` · in ${left} min` : ''}</span>`;
  const span = c.today ? (c.today.end - c.today.start) * 60 : 3600;
  const prog = c.now ? Math.min(1, s.progress + ((Date.now() - got) / 1000) / Math.max(1, span)) : 0;
  const due = c.due.length
    ? c.due.map((a) => { const w = dueWhen(a.due); return `<div class="due" data-go="#/assignment/${esc(c.id)}/${esc(a.id)}"><b title="${esc(a.title)}">${esc(a.title)}</b><small class="${w.cls}">${esc(w.text)}</small></div>`; }).join('')
    : '<div class="none">Nothing due in the next two weeks 🎉</div>';
  return `<div class="hero" data-go="#/course/${esc(c.id)}" style="--c:${colorOf(c)}">
    <div class="bg" data-pic="${esc(c.id)}" style='${bgStyle(c)}'></div>
    <div class="main">${chip}<h2>${esc(c.title)}</h2>
      <div class="meta">${esc(meta(c))}${c.grade ? ` · <b>${esc(c.grade.text)}</b>` : ''}</div>
      ${c.now ? `<div class="bar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div>` : ''}</div>
    <div class="side"><h3>Due soon</h3>${due}</div>
  </div>`;
}
function cardHtml(c, i) {
  const s = S.school;
  let chip = '';
  if (c.now) chip = '<span class="chip now">Now</span>';
  else if (c.next) chip = `<span class="chip nextc">Next${c.today ? ` · ${hm(c.today.start)}` : ''}</span>`;
  else if (c.today) chip = `<span class="chip">${hm(c.today.start)} – ${hm(c.today.end)}</span>`;
  const nd = c.due[0];
  const w = nd && dueWhen(nd.due);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const past = c.today && s && !c.now && !c.next && c.today.end < nowMin;
  return `<div class="card${past ? ' dim' : ''}${c.hidden ? ' hid' : ''}" data-go="#/course/${esc(c.id)}" data-id="${esc(c.id)}" style="--c:${colorOf(c)}; --i:${i}">
    <div class="bg" data-pic="${esc(c.id)}" style='${bgStyle(c)}'></div>
    ${c.pic ? '' : `<div class="initials">${esc(initials(c.title))}</div>`}
    <div class="ctop">${chip}${c.grade ? `<span class="chip grade" title="${esc(c.grade.period)}">${esc(c.grade.text)}</span>` : ''}<button class="more" title="Hide, or match with your schedule">${ICON.dots}</button></div>
    <h2>${esc(c.title)}</h2>
    <div class="meta">${esc(meta(c)) || '&nbsp;'}</div>
    ${nd ? `<div class="nd"><b title="${esc(nd.title)}">${esc(nd.title)}</b><span class="${w.cls}">${esc(w.text)}${c.dueWeek > 1 ? ` · +${c.dueWeek - 1}` : ''}</span></div>` : ''}
  </div>`;
}
function subline() {
  const s = S.school;
  const date = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  if (!s) return date;
  if (s.state === 'off' || !s.dayLabel) return `${date} · No school today${s.nextLabel ? ` · next is ${s.nextLabel}` : ''}`;
  if (s.state === 'after') return `${date} · ${s.dayLabel} · School's out`;
  return `${date} · ${s.dayLabel}`;
}

// The month's Schoology events (assignments, tests, events), by day.
async function monthEvents(first) {
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const k = ymd(first);
  if (!eventCache.has(k) || fresh) {
    eventCache.set(k, getAll(`users/${ME.uid}/events?start_date=${ymd(first)}&end_date=${ymd(last)}`, 'event', 400).catch((e) => { eventCache.delete(k); throw e; }));
  }
  const list = await eventCache.get(k);
  const hidden = new Set(S.cards.filter((c) => c.hidden).map((c) => c.id));
  return list.filter((e) => !hidden.has(String(e.section_id))).map((e) => {
    const c = cardById(e.section_id);
    const start = wall(e.start);
    const asg = c && e.type === 'assignment' ? c.due.find((a) => a.title === e.title) : null;
    return { title: e.title || 'Event', start, allDay: Number(e.all_day) === 1, type: e.type, card: c, assignmentId: asg?.id || null, id: e.id };
  }).filter((e) => e.start);
}
function evHtml(e) {
  const when = e.allDay || (new Date(e.start).getHours() === 23 && new Date(e.start).getMinutes() === 59) ? (e.type === 'assignment' ? 'Due' : 'All day') : new Date(e.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const go = e.card && e.assignmentId ? `#/assignment/${e.card.id}/${e.assignmentId}` : e.card ? `#/course/${e.card.id}` : '';
  return `<div class="ev" ${go ? `data-go="${esc(go)}"` : `data-href="https://${esc(S.host)}/calendar"`}><i style="background:${e.card ? colorOf(e.card) : '#8b8b99'}"></i><div><b>${esc(e.title)}</b><small>${esc([when, e.card?.title].filter(Boolean).join(' · '))}</small></div></div>`;
}
async function calendarPanel() {
  const today = dayStart(Date.now());
  if (!calMonth) { const d = new Date(); calMonth = new Date(d.getFullYear(), d.getMonth(), 1); }
  let events = [];
  let err = null;
  try { events = await monthEvents(calMonth); } catch (e) { err = e; }
  const byDay = new Map();
  for (const e of events) { const k = dayStart(e.start); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); }
  if (calSel == null || new Date(calSel).getMonth() !== calMonth.getMonth()) {
    calSel = new Date(today).getMonth() === calMonth.getMonth() ? today : calMonth.getTime();
  }
  const startDow = calMonth.getDay();
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(calMonth.getFullYear(), calMonth.getMonth(), 1 - startDow + i);
    if (i >= 35 && d.getMonth() !== calMonth.getMonth()) break;
    const t = d.getTime();
    const evs = byDay.get(t) || [];
    const dots = [...new Set(evs.map((e) => (e.card ? colorOf(e.card) : '#8b8b99')))].slice(0, 3).map((c) => `<i style="background:${c}"></i>`).join('');
    cells.push(`<button data-day="${t}" class="${d.getMonth() !== calMonth.getMonth() ? 'out' : ''}${t === today ? ' today' : ''}${t === calSel ? ' sel' : ''}">${d.getDate()}${dots ? `<span class="dots">${dots}</span>` : ''}</button>`);
  }
  const sel = (byDay.get(calSel) || []).sort((a, b) => a.start - b.start);
  // Nothing that day: the next few things coming up instead.
  const upcoming = sel.length ? null : events.filter((e) => e.start >= Math.max(calSel, today)).sort((a, b) => a.start - b.start).slice(0, 4);
  const label = calSel === today ? 'Today' : new Date(calSel).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
  return `<div class="panel cal">
    <div class="mhead"><b>${calMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })}</b><button data-cal="-1" title="Previous month">${ICON.left}</button><button data-cal="1" title="Next month">${ICON.right}</button></div>
    <div class="month">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="dow">${d}</span>`).join('')}${cells.join('')}</div>
    <div class="dayitems">${err ? `<div class="note">${esc(err.status === 403 ? 'Your calendar isn\'t open to the API.' : 'Couldn\'t load your calendar.')}</div>`
      : sel.length ? `<div class="dl">${esc(label)}</div>${sel.map(evHtml).join('')}`
        : upcoming.length ? `<div class="dl">${esc(label)}: nothing · coming up</div>${upcoming.map((e) => evHtml({ ...e, title: e.title })).join('')}`
          : `<div class="dl">${esc(label)}</div><div class="note">Nothing coming up</div>`}</div>
  </div>`;
}
function gradesPanel(cards) {
  const rows = cards.map((c) => {
    const v = c.grade?.value;
    return `<div class="grow-row" data-go="#/course/${esc(c.id)}/grades"><b title="${esc(c.title)}">${esc(c.title)}</b><span class="gv${c.grade ? '' : ' na'}">${c.grade ? esc(c.grade.text) : '—'}</span>
      <span class="gbar"><i style="width:${v != null ? Math.min(100, v) : 0}%; background:${gradeColor(v)}"></i></span></div>`;
  }).join('');
  const period = cards.find((c) => c.grade?.period)?.grade.period;
  return `<div class="panel"><h3><span class="grow">Grades${period ? ` · ${esc(period)}` : ''}</span><button data-go="#/grades" title="All grades">${ICON.right}</button></h3><div class="glist">${rows || '<div class="note">No classes</div>'}</div></div>`;
}

VIEWS.home = async (el) => {
  setSc(`https://${S.host}/home`);
  const cards = S.cards || [];
  const visible = cards.filter((c) => !c.hidden);
  const hiddenCards = cards.filter((c) => c.hidden);
  let html = `<div class="home"><div>
    <div class="hello"><h1>Classes</h1><div class="sub">${esc(subline())}</div></div>`;
  if (S.error === 'auth') html += '<div class="banner"><span>Schoology isn\'t accepting Stratos\' key anymore (it may have been reset).</span><button class="btn primary" id="reconnect">Reconnect</button></div>';
  else if (S.error) html += `<div class="banner"><span>Couldn't reach Schoology: ${esc(S.error)}</span><button class="btn" id="retry">Try again</button></div>`;
  if (!cards.length) {
    html += S.loading || !S.at ? `<div class="grid">${'<div class="skel" style="height:176px"></div>'.repeat(6)}</div>` : '<div class="note">Schoology didn\'t list any classes for this account.</div>';
  } else {
    const hero = visible.find((c) => c.now) || visible.find((c) => c.next);
    const rest = visible.filter((c) => c !== hero);
    const today = rest.filter((c) => c.today);
    const other = rest.filter((c) => !c.today);
    if (hero) html += heroHtml(hero);
    if (today.length && other.length) html += `<h4>Today</h4><div class="grid">${today.map(cardHtml).join('')}</div><h4>Other classes</h4><div class="grid">${other.map((c, i) => cardHtml(c, i + today.length)).join('')}</div>`;
    else html += `${hero ? '<h4>Classes</h4>' : ''}<div class="grid">${rest.map(cardHtml).join('')}</div>`;
    if (hiddenCards.length) {
      html += `<h4>Hidden · ${hiddenCards.length}<button id="toggleHidden">${showHidden ? 'Hide them' : 'Show'}</button></h4>`;
      if (showHidden) html += `<div class="grid">${hiddenCards.map(cardHtml).join('')}</div>`;
    }
  }
  html += '</div><aside>';
  html += ME?.uid ? await calendarPanel() : '<div class="panel cal"><div class="skel" style="height:240px"></div></div>';
  html += gradesPanel(visible);
  html += '</aside></div>';
  el.innerHTML = html;
  wireHome(el);
};

function wireHome(el) {
  el.addEventListener('click', (e) => {
    const more = e.target.closest('.more');
    if (more) { e.stopPropagation(); cardMenu(more, cardById(more.closest('.card').dataset.id)); return; }
    const day = e.target.closest('[data-day]');
    if (day) { calSel = Number(day.dataset.day); refreshAside(el); return; }
    const m = e.target.closest('[data-cal]');
    if (m) { calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + Number(m.dataset.cal), 1); calSel = null; refreshAside(el); return; }
    const go = e.target.closest('[data-go]');
    if (go) location.hash = go.dataset.go;
  });
  el.querySelector('#toggleHidden')?.addEventListener('click', (e) => { e.stopPropagation(); showHidden = !showHidden; render(true); });
  el.querySelector('#reconnect')?.addEventListener('click', () => api.connect(S.host));
  el.querySelector('#retry')?.addEventListener('click', async () => { S = await api.refresh(); got = Date.now(); render(true); });
}
async function refreshAside(el) {
  const cal = el.querySelector('aside .cal');
  if (!cal) return;
  const html = await calendarPanel();
  const t = document.createElement('div');
  t.innerHTML = html;
  cal.replaceWith(t.firstElementChild);
}
function cardMenu(anchor, c) {
  const items = [];
  items.push(c.hidden
    ? { label: 'Show this class', run: async () => { S = await api.hide(c.id, false); render(true); } }
    : { label: 'Hide this class', run: async () => { S = await api.hide(c.id, true); render(true); } });
  items.push({ label: 'Open in Schoology', run: () => api.open(`https://${S.host}/course/${c.id}/materials`) });
  items.push({ sep: true }, { title: 'Same class as…' });
  for (const k of S.classes) items.push({ label: k.name, color: k.color, on: c.cls?.key === k.key, run: async () => { S = await api.link(c.id, k.key); render(true); } });
  if (!S.classes.length) items.push({ title: 'Set up your schedule in Settings › School' });
  items.push({ label: 'Not in my schedule', on: c.linked && !c.cls, run: async () => { S = await api.link(c.id, '-'); render(true); } });
  if (c.linked) items.push({ label: 'Match automatically', run: async () => { S = await api.link(c.id, null); render(true); } });
  openMenu(anchor, items);
}
