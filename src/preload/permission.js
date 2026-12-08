'use strict';
// Bridge for the permission popup (camera, microphone, location…).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('perm', {
  onOpen: (fn) => ipcRenderer.on('open', (_e, d) => fn(d)),
  answer: (ok, devices) => ipcRenderer.send('perm:answer', !!ok, devices || null),
  size: (h) => ipcRenderer.send('perm:size', h),
});
