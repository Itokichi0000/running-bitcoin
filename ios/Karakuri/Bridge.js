// Runs in the page before its own scripts (WKUserScript at document start). Bridge.swift appends the call with
//   { handler: name of the message handler, language: 'ja-JP' | 'en-US', memory: gigabytes as text, records: JSON text or nothing }
// Contract with the page (src/): window.RBNative = { haptic('light'|'medium'|'heavy'|'over'), share(dataURL, name), playing(bool) }. None of them ever throws.
(function (settings) {
  'use strict';
  const post = message => { try { window.webkit.messageHandlers[settings.handler].postMessage(message); return true; } catch { return false; } };
  Object.defineProperty(window, 'RBNative', { value: Object.freeze({
    haptic: kind => post({ call: 'haptic', kind: String(kind) }),
    share: (data, name) => post({ call: 'share', data: String(data), name: String(name ?? '') }),
    playing: on => post({ call: 'playing', on: !!on }),
  }) });

  // The language of the app. WebKit would report the first language of the device, which may be one that this app does not speak
  try {
    Object.defineProperty(Navigator.prototype, 'language', { configurable: true, enumerable: true, get: () => settings.language });
    Object.defineProperty(Navigator.prototype, 'languages', { configurable: true, enumerable: true, get: () => Object.freeze([settings.language]) });
  } catch {}

  // WebKit does not say how much memory the device has, and the page chooses its picture quality by it (src/gfx/quality.js)
  try {
    if (+settings.memory > 0) Object.defineProperty(Navigator.prototype, 'deviceMemory', { configurable: true, enumerable: true, get: () => +settings.memory });
  } catch {}

  // The records of the game live in localStorage. The app keeps a second copy (RecordStore.swift) and puts it back here if WebKit has lost the first one
  const own = /^(hikyaku-|rb-)/, keys = () => Object.keys(localStorage).filter(k => own.test(k));
  try {
    if (settings.records && !keys().length) {
      for (const [k, v] of Object.entries(JSON.parse(settings.records))) if (own.test(k) && typeof v === 'string') localStorage.setItem(k, v);
    }
  } catch {}
  Object.defineProperty(window, '__karakuriRecords', { value: () => { try { return JSON.stringify(Object.fromEntries(keys().map(k => [k, localStorage.getItem(k)]))); } catch { return null; } } });

  // No callout, no selection, nothing to drag: this is a game and not a document
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = 'html{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}img,svg,canvas,a{-webkit-user-drag:none}';
    document.head.append(style);
  }, { once: true });
})
