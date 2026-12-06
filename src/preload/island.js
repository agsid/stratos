'use strict';
// Bridge for the island (buddy, toasts, media pill, class countdown, copied notes).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('islandApi', {
  onToast: (fn) => ipcRenderer.on('toast', (_e, t) => fn(t)),
  onMedia: (fn) => ipcRenderer.on('media', (_e, m) => fn(m)),
  onSchool: (fn) => ipcRenderer.on('school', (_e, s) => fn(s)),
  onConfig: (fn) => ipcRenderer.on('config', (_e, c) => fn(c)),
  onDev: (fn) => ipcRenderer.on('dev', (_e, d) => fn(d)),
  onFocus: (fn) => ipcRenderer.on('focus', (_e, end, len) => fn(end, len)),
  onCalendar: (fn) => ipcRenderer.on('calendar', (_e, c) => fn(c || null)),
  openCalendar: () => ipcRenderer.send('island:calendar'),
  taskToggle: (id) => ipcRenderer.send('island:taskToggle', String(id)),
  taskAdd: (title) => ipcRenderer.send('island:taskAdd', String(title || '')),
  onCheer: (fn) => ipcRenderer.on('cheer', () => fn()),
  onZoom: (fn) => ipcRenderer.on('zoom', (_e, pct) => fn(pct)),
  zoom: (d) => ipcRenderer.send('island:zoom', Number(d) || 0),
  onTask: (fn) => ipcRenderer.on('task', (_e, t) => fn(t || null)),
  onFind: (fn) => ipcRenderer.on('find', (_e, open) => fn(!!open)),
  onFound: (fn) => ipcRenderer.on('found', (_e, r) => fn(r)),
  find: (text, opts) => ipcRenderer.send('island:find', String(text || ''), opts || {}),
  findClose: () => ipcRenderer.send('island:findClose'),
  taskStop: () => ipcRenderer.send('island:taskStop'),
  focus: (end) => ipcRenderer.send('island:focus', Number(end) || 0),
  dev: (action) => ipcRenderer.send('island:dev', String(action)),
  onPointer: (fn) => ipcRenderer.on('pointer', (_e, x, y) => fn(x, y)),
  hideBuddy: () => ipcRenderer.send('island:hideBuddy'),
  action: (id) => ipcRenderer.send('island:action', id),
  media: (id, action) => ipcRenderer.send('island:media', id, action),
  size: (w, h) => ipcRenderer.send('island:size', w, h),
  screenshot: () => ipcRenderer.send('island:screenshot'),
  hideMedia: () => ipcRenderer.send('island:hideMedia'),
});
