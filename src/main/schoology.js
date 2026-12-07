// Your Schoology classes, as the Schoology add-on last saw them. The add-on runs on your
// school's own schoology.com pages and reads Schoology with the login you already have there
// (no API key), then hands Stratos a short summary: the classes, their grades and what's due.
// Stratos keeps that here, with which classes you hid and which schedule class each one is,
// so the buddy and the home page can put the class you're in on top.
'use strict';
const fs = require('fs');
const path = require('path');

let cacheFile = null;
let cache = { at: 0, data: null, links: {}, hidden: [] };

function init(dir) {
  cacheFile = path.join(dir, 'schoology-cache.json');
  try { cache = { at: 0, data: null, links: {}, hidden: [], ...JSON.parse(fs.readFileSync(cacheFile, 'utf8')) }; } catch { /* first run */ }
  // Stratos used to keep a Schoology API key (1.3.4 and 1.3.5); it isn't needed anymore.
  try { fs.unlinkSync(path.join(dir, 'schoology.vault')); } catch { /* not there */ }
}
function writeCache() { if (cacheFile) fs.promises.writeFile(cacheFile, JSON.stringify(cache)).catch(() => {}); }

const connected = () => !!cache.data;
const host = () => cache.data?.host || null;
const SCHOOL_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.schoology\.com$/i;
// Your school's Schoology (or app.schoology.com); not the marketing site or the API.
const isSchoologyHost = (h) => SCHOOL_HOST.test(String(h || '')) && !/^(www|api|developers|support|uc)\.schoology\.com$/i.test(h);

// What the add-on sends comes from a web page: keep only the fields the cards use, as plain
// strings and numbers, and only so many of them.
const str = (v, n) => String(v ?? '').slice(0, n);
const id = (v) => (/^\d{1,15}$/.test(String(v)) ? String(v) : null);
const pic = (u) => (/^https:\/\/[a-z0-9.-]+\.(schoology\.com|amazonaws\.com|cloudfront\.net)\//i.test(String(u || '')) ? str(u, 600) : null);
function feed(data, fromHost) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.sections) || !isSchoologyHost(fromHost)) return false;
  const sections = [];
  for (const s of data.sections.slice(0, 60)) {
    const sid = id(s?.id);
    if (!sid) continue;
    const g = s.grade && typeof s.grade === 'object' ? s.grade : null;
    const value = Number(g?.value);
    sections.push({
      id: sid,
      title: str(s.title, 120).trim() || 'Class',
      section: str(s.section, 120).trim(),
      code: str(s.code, 60).trim(),
      pic: pic(s.pic),
      pic0: pic(s.pic0),
      location: str(s.location, 80).trim(),
      courseId: id(s.courseId),
      grade: g ? { value: Number.isFinite(value) ? value : null, text: str(g.text, 12), period: str(g.period, 60) } : null,
      due: (Array.isArray(s.due) ? s.due : []).slice(0, 40).map((a) => ({ id: id(a?.id), title: str(a?.title, 200) || 'Assignment', due: Number(a?.due) || 0, type: str(a?.type, 30) || 'assignment' })).filter((a) => a.id && a.due),
    });
  }
  cache.at = Date.now();
  cache.data = { sections, host: String(fromHost).toLowerCase() };
  writeCache();
  return true;
}
function clear() {
  cache = { at: 0, data: null, links: cache.links || {}, hidden: cache.hidden || [] };
  writeCache();
}
const cached = () => ({ at: cache.at, data: cache.data });
const hidden = () => cache.hidden || [];
function hide(sectionId, on) {
  const h = new Set(cache.hidden || []);
  if (on) h.add(String(sectionId)); else h.delete(String(sectionId));
  cache.hidden = [...h].slice(0, 200);
  writeCache();
}
const links = () => cache.links || {};
function link(sectionId, classKey) {
  cache.links = cache.links || {};
  if (classKey) cache.links[String(sectionId)] = String(classKey).slice(0, 60); else delete cache.links[String(sectionId)];
  writeCache();
}

module.exports = { init, connected, host, isSchoologyHost, feed, clear, cached, links, link, hidden, hide };
