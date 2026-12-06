'use strict';
// Chrome extension APIs that Electron lacks, for extension pages and service workers:
//   chrome.sidePanel   docks the extension's panel next to the page (Stratos draws it)
//   chrome.debugger    lets an extension with that permission drive a web page tab
//   chrome.tabGroups   constants and empty answers, so extensions that read it at start-up run
// Calls go to the browser (main.js, setupSidePanels), which checks who is asking. This runs
// before electron-chrome-extensions' own preload, which freezes `chrome` when it's done.
const { contextBridge, ipcRenderer } = require('electron');

// Extension pages have a chrome-extension: location; service workers have none here.
const loc = globalThis.location;
if (!loc || loc.protocol === 'chrome-extension:') {
  const call = (id, name, ...args) => ipcRenderer.invoke('crx-msg', id, name, ...args);
  // Events from the browser (same channels electron-chrome-extensions uses).
  const listen = (id, name, fn) => {
    ipcRenderer.send('crx-add-listener', id, name);
    ipcRenderer.on(`crx-${name}`, (_e, ...args) => fn(...args));
  };
  const main = (bridge) => {
    const chrome = globalThis.chrome;
    const id = chrome?.runtime?.id; // only extensions have one
    if (!bridge || !id || Object.isFrozen(chrome)) return;
    const wrap = (name) => (...args) => {
      const cb = typeof args[args.length - 1] === 'function' ? args.pop() : null;
      const p = bridge.call(id, name, ...args);
      if (cb) {
        p.then((r) => cb(r), (e) => {
          // Chrome reports callback-style errors through chrome.runtime.lastError.
          try { Object.defineProperty(chrome.runtime, 'lastError', { value: { message: String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '') }, configurable: true }); } catch { /* frozen */ }
          cb();
          try { delete chrome.runtime.lastError; } catch { /* frozen */ }
        });
        return undefined;
      }
      return p.catch((e) => { throw new Error(String(e?.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); });
    };
    // An event the browser fires: one IPC subscription, fanned out to the page's listeners.
    const remoteEvent = (name) => {
      const fns = new Set();
      let on = false;
      return {
        addListener: (f) => { fns.add(f); if (!on) { on = true; bridge.listen(id, name, (...a) => fns.forEach((fn) => { try { fn(...a); } catch (e) { console.error(e); } })); } },
        removeListener: (f) => fns.delete(f),
        hasListener: (f) => fns.has(f),
        hasListeners: () => fns.size > 0,
      };
    };
    const event = () => {
      const fns = new Set();
      return { addListener: (f) => fns.add(f), removeListener: (f) => fns.delete(f), hasListener: (f) => fns.has(f), hasListeners: () => fns.size > 0 };
    };
    if (!chrome.sidePanel) Object.defineProperty(chrome, 'sidePanel', {
      value: {
        open: wrap('sidePanel.open'),
        close: wrap('sidePanel.close'),
        setOptions: wrap('sidePanel.setOptions'),
        getOptions: wrap('sidePanel.getOptions'),
        setPanelBehavior: wrap('sidePanel.setPanelBehavior'),
        getPanelBehavior: wrap('sidePanel.getPanelBehavior'),
        getLayout: async () => ({ side: 'right' }),
        onOpened: event(),
        onClosed: event(),
      },
      enumerable: true,
      configurable: true,
    });
    // chrome.debugger: drives a tab through the DevTools protocol (AI helpers use it to click
    // and type for you). Backed by Electron's per-page debugger; the browser checks permission.
    if (!chrome.debugger) {
      Object.defineProperty(chrome, 'debugger', {
        value: {
          attach: wrap('debugger.attach'),
          detach: wrap('debugger.detach'),
          sendCommand: wrap('debugger.sendCommand'),
          getTargets: wrap('debugger.getTargets'),
          onEvent: remoteEvent('debugger.onEvent'),
          onDetach: remoteEvent('debugger.onDetach'),
        },
        enumerable: true,
        configurable: true,
      });
    }
    // chrome.tabGroups: Electron has none, and some extensions read its constants at start-up
    // (a crash there takes the whole extension down). Groups aren't shared with extensions yet.
    if (!chrome.tabGroups) {
      Object.defineProperty(chrome, 'tabGroups', {
        value: {
          TAB_GROUP_ID_NONE: -1,
          Color: { GREY: 'grey', BLUE: 'blue', RED: 'red', YELLOW: 'yellow', GREEN: 'green', PINK: 'pink', PURPLE: 'purple', CYAN: 'cyan', ORANGE: 'orange' },
          get: async () => { throw new Error('No group with that id'); },
          query: async () => [],
          update: async () => undefined,
          move: async () => undefined,
          onCreated: event(), onUpdated: event(), onRemoved: event(), onMoved: event(),
        },
        enumerable: true,
        configurable: true,
      });
    }
  };
  try {
    // The bridge is handed straight to the page's world: no global for anything else to find.
    if ('executeInMainWorld' in contextBridge) contextBridge.executeInMainWorld({ func: main, args: [{ call, listen }] });
  } catch (e) {
    console.error('[stratos] sidePanel unavailable:', e.message);
  }
}
