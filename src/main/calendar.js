'use strict';
// Calendar feeds (.ics links, like Google Calendar's "secret address in iCal format"): read the
// events, repeat the repeating ones and put them in local time. No dependencies.

// Windows time zone names (Outlook feeds) for the zones people here are likely to see.
const WINDOWS_TZ = {
  'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago',
  'Mountain Standard Time': 'America/Denver', 'US Mountain Standard Time': 'America/Phoenix',
  'Pacific Standard Time': 'America/Los_Angeles', 'Alaskan Standard Time': 'America/Anchorage',
  'Hawaiian Standard Time': 'Pacific/Honolulu', 'GMT Standard Time': 'Europe/London',
  'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris',
  'Central European Standard Time': 'Europe/Warsaw', 'India Standard Time': 'Asia/Kolkata',
  'China Standard Time': 'Asia/Shanghai', 'Tokyo Standard Time': 'Asia/Tokyo', UTC: 'UTC',
};
const fmtCache = new Map();
function zoneFmt(tz) {
  if (!fmtCache.has(tz)) {
    let f = null;
    try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { /* unknown zone */ }
    fmtCache.set(tz, f);
  }
  return fmtCache.get(tz);
}
// A wall-clock time in a zone -> ms since the epoch. No zone = this computer's local time.
function wallToMs(w, tz) {
  const zone = tz && (WINDOWS_TZ[tz] || tz);
  const f = zone && zoneFmt(zone);
  if (!f) return new Date(w.y, w.m - 1, w.d, w.h, w.mi, w.s).getTime();
  const guess = Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);
  const offsetAt = (ms) => {
    const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ms;
  };
  let ms = guess - offsetAt(guess);
  const again = guess - offsetAt(ms);   // across a daylight-saving change
  if (again !== ms) ms = again;
  return ms;
}

// ---------------------------------------------------------------- parsing
const unescape = (v) => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
function parseValue(raw, params) {
  // 20260907 (a date), 20260907T083000 (local or TZID), 20260907T123000Z (UTC)
  const m = String(raw).trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const w = { y: +m[1], m: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0) };
  const allDay = !m[4] || params.VALUE === 'DATE';
  return { w, allDay, tz: m[7] ? 'UTC' : allDay ? null : params.TZID || null };
}
function parseDuration(s) {
  const m = String(s || '').match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const ms = ((+m[2] || 0) * 7 * 86400 + (+m[3] || 0) * 86400 + (+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) * 1000;
  return m[1] === '-' ? -ms : ms;
}
function parseICS(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const events = [];
  let ev = null;
  let depth = 0; // nested blocks (VALARM) inside an event are skipped
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = { exdates: [] }; depth = 0; continue; }
    if (!ev) continue;
    if (line.startsWith('BEGIN:')) { depth++; continue; }
    if (line.startsWith('END:') && depth) { depth--; continue; }
    if (line === 'END:VEVENT') { if (ev.start) events.push(ev); ev = null; continue; }
    if (depth) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const [name, ...ps] = line.slice(0, i).split(';');
    const params = Object.fromEntries(ps.map((p) => { const [k, v = ''] = p.split('='); return [k.toUpperCase(), v.replace(/^"|"$/g, '')]; }));
    const value = line.slice(i + 1);
    switch (name.toUpperCase()) {
      case 'UID': ev.uid = value; break;
      case 'SUMMARY': ev.title = unescape(value).slice(0, 200); break;
      case 'LOCATION': ev.location = unescape(value).slice(0, 200); break;
      case 'URL': ev.url = value.trim().slice(0, 500); break;
      case 'DESCRIPTION': ev.description = unescape(value).slice(0, 600); break;
      case 'DTSTART': ev.start = parseValue(value, params); break;
      case 'DTEND': ev.end = parseValue(value, params); break;
      case 'DURATION': ev.duration = parseDuration(value); break;
      case 'RRULE': ev.rrule = Object.fromEntries(value.split(';').map((p) => p.split('=')).map(([k, v]) => [k.toUpperCase(), v])); break;
      case 'EXDATE': for (const v of value.split(',')) { const x = parseValue(v, params); if (x) ev.exdates.push(x); } break;
      case 'RECURRENCE-ID': ev.recurrenceId = parseValue(value, params); break;
      case 'STATUS': ev.status = value.toUpperCase(); break;
      default: break;
    }
  }
  return events.filter((e) => e.status !== 'CANCELLED' || e.recurrenceId);
}

// ---------------------------------------------------------------- repeating
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
// Wall dates are carried as UTC dates so stepping days never trips over daylight saving.
const W = (w) => new Date(Date.UTC(w.y, w.m - 1, w.d));
const unW = (d, t) => ({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: t.h, mi: t.mi, s: t.s });
const addD = (d, n) => new Date(d.getTime() + n * 86400000);
function nthWeekday(y, mo, n, wd) {
  // n-th (or -n-th from the end) weekday wd of month mo (0-based), or null
  if (n > 0) {
    const first = new Date(Date.UTC(y, mo, 1));
    const d = 1 + ((wd - first.getUTCDay() + 7) % 7) + (n - 1) * 7;
    const r = new Date(Date.UTC(y, mo, d));
    return r.getUTCMonth() === mo ? r : null;
  }
  const last = new Date(Date.UTC(y, mo + 1, 0));
  const d = last.getUTCDate() - ((last.getUTCDay() - wd + 7) % 7) + (n + 1) * 7;
  return d >= 1 ? new Date(Date.UTC(y, mo, d)) : null;
}
// Every start date (as wall dates) of a repeating event, until `toDay`, at most `limit`.
function occurrences(ev, toDay, limit = 20000) {
  const r = ev.rrule;
  const start = W(ev.start.w);
  const out = [];
  const interval = Math.max(1, parseInt(r.INTERVAL, 10) || 1);
  const count = parseInt(r.COUNT, 10) || Infinity;
  // UNTIL is inclusive: a date for all-day events, else a moment (UTC or the event's zone).
  let untilDay = null;
  let untilMs = null;
  if (r.UNTIL) {
    const u = parseValue(r.UNTIL, {});
    if (u && ev.start.allDay) untilDay = W(u.w);
    else if (u) untilMs = u.allDay ? wallToMs({ ...u.w, h: 23, mi: 59, s: 59 }, ev.start.tz) : wallToMs(u.w, u.tz || ev.start.tz);
  }
  const byDay = (r.BYDAY || '').split(',').filter(Boolean).map((s) => { const m = s.match(/^([+-]?\d+)?([A-Z]{2})$/); return m && { n: m[1] ? +m[1] : 0, wd: DAYS.indexOf(m[2]) }; }).filter((x) => x && x.wd >= 0);
  const byMonthDay = (r.BYMONTHDAY || '').split(',').filter(Boolean).map(Number);
  const byMonth = (r.BYMONTH || '').split(',').filter(Boolean).map(Number);
  let made = 0;
  const push = (d) => {
    if (d < start) return true;
    if (untilDay && d > untilDay) return false;
    if (untilMs != null && wallToMs(unW(d, ev.start.w), ev.start.tz) > untilMs) return false;
    if (made >= count || d > toDay) return false;
    made++;
    out.push(d);
    return made < limit;
  };
  const freq = r.FREQ;
  let steps = 0;
  if (freq === 'DAILY') {
    for (let d = start; steps++ < limit; d = addD(d, interval)) {
      if (byDay.length && !byDay.some((b) => b.wd === d.getUTCDay())) { if (d > toDay) break; continue; }
      if (!push(d)) break;
    }
  } else if (freq === 'WEEKLY') {
    const wkst = DAYS.indexOf(r.WKST || 'MO');
    const days = byDay.length ? byDay.map((b) => b.wd) : [start.getUTCDay()];
    let week = addD(start, -((start.getUTCDay() - wkst + 7) % 7));
    outer: for (; steps++ < limit; week = addD(week, 7 * interval)) {
      const inWeek = days.map((wd) => addD(week, (wd - wkst + 7) % 7)).sort((a, b) => a - b);
      for (const d of inWeek) if (!push(d)) break outer;
      if (week > toDay) break;
    }
  } else if (freq === 'MONTHLY' || freq === 'YEARLY') {
    let y = start.getUTCFullYear();
    let mo = start.getUTCMonth();
    outer: for (; steps++ < limit;) {
      const months = freq === 'YEARLY' ? (byMonth.length ? byMonth.map((x) => x - 1) : [start.getUTCMonth()]) : [mo];
      for (const m of months) {
        let ds = [];
        if (byMonthDay.length) ds = byMonthDay.map((n) => new Date(Date.UTC(y, m, n > 0 ? n : new Date(Date.UTC(y, m + 1, 0)).getUTCDate() + n + 1))).filter((d) => d.getUTCMonth() === m);
        else if (byDay.length) {
          for (const b of byDay) {
            if (b.n) { const d = nthWeekday(y, m, b.n, b.wd); if (d) ds.push(d); } else for (let n = 1; n <= 5; n++) { const d = nthWeekday(y, m, n, b.wd); if (d) ds.push(d); }
          }
        } else { const d = new Date(Date.UTC(y, m, start.getUTCDate())); if (d.getUTCMonth() === m) ds.push(d); }
        for (const d of ds.sort((a, b) => a - b)) if (!push(d)) break outer;
      }
      if (freq === 'YEARLY') y += interval;
      else { mo += interval; y += Math.floor(mo / 12); mo %= 12; }
      if (new Date(Date.UTC(y, freq === 'YEARLY' ? 0 : mo, 1)) > toDay) break;
    }
  } else out.push(start);
  return out;
}

// Each event in [from, to) (ms), as { title, start, end, allDay, location }.
function expand(events, from, to) {
  const key = (uid, w) => `${uid}|${w.y}-${w.m}-${w.d}T${w.h}:${w.mi}`;
  const moved = new Map();  // edited single instances of a repeating event
  for (const e of events) if (e.recurrenceId && e.uid) moved.set(key(e.uid, e.recurrenceId.w), e);
  const toDay = addD(new Date(Date.UTC(new Date(to).getFullYear(), new Date(to).getMonth(), new Date(to).getDate())), 2);
  const out = [];
  const add = (e, w) => {
    const s = e.start;
    let start; let end;
    if (s.allDay) {
      start = new Date(w.y, w.m - 1, w.d).getTime();
      const len = e.end ? Math.max(1, Math.round((W(e.end.w) - W(s.w)) / 86400000)) : Math.max(1, Math.round((e.duration || 86400000) / 86400000));
      end = new Date(w.y, w.m - 1, w.d + len).getTime();
    } else {
      start = wallToMs(w, s.tz);
      const len = e.end ? wallToMs(e.end.w, e.end.tz) - wallToMs(s.w, s.tz) : e.duration ?? 0;
      end = start + Math.max(0, len);
    }
    if (end > from && start < to || (start === end && start >= from && start < to)) {
      // A link to open (an assignment page): the URL field, else the first link in the notes.
      const link = [e.url, (e.description || '').match(/https:\/\/[^\s<>"]+/)?.[0]].find((u) => /^https:\/\//i.test(u || '')) || '';
      out.push({ title: e.title || '(No title)', start, end, allDay: s.allDay, location: e.location || '', uid: e.uid || '', url: link });
    }
  };
  for (const e of events) {
    if (e.recurrenceId) { if (e.status !== 'CANCELLED') add(e, e.start.w); continue; }
    if (!e.rrule) { add(e, e.start.w); continue; }
    const ex = new Set(e.exdates.map((x) => `${x.w.y}-${x.w.m}-${x.w.d}`));
    for (const d of occurrences(e, toDay)) {
      const w = unW(d, e.start.w);
      if (ex.has(`${w.y}-${w.m}-${w.d}`)) continue;
      if (e.uid && moved.has(key(e.uid, w))) continue;
      add(e, w);
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

// A feed link someone pasted -> the address to fetch, or null. webcal:// is https.
function feedUrl(input) {
  let s = String(input || '').trim();
  if (/^webcals?:\/\//i.test(s)) s = s.replace(/^webcals?:/i, 'https:');
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.toString() : null;
  } catch { return null; }
}

module.exports = { parseICS, expand, feedUrl, wallToMs };
