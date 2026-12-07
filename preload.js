'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  if (typeof callback !== 'function') return () => {};
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('petAPI', {
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state) => ipcRenderer.invoke('state:save', state),
  clearState: () => ipcRenderer.invoke('state:clear'),

  setIgnoreMouse: (ignore) => ipcRenderer.send('window:ignore-mouse', ignore),
  setSetupMode: (active) => ipcRenderer.send('window:setup-mode', active),
  setOverlayMode: (active) => ipcRenderer.send('window:overlay-mode', active),
  setPetScale: (value) => ipcRenderer.send('pet:scale', value),
  dragStart: () => ipcRenderer.send('drag:start'),
  dragMove: () => ipcRenderer.send('drag:move'),
  dragEnd: () => ipcRenderer.send('drag:end'),
  showContextMenu: () => ipcRenderer.send('context-menu:show'),

  setAlwaysOnTop: (value) => ipcRenderer.invoke('window:always-on-top', value),
  getLoginStatus: () => ipcRenderer.invoke('app:login-status'),
  setLogin: (value) => ipcRenderer.invoke('app:login', value),
  getIdleSeconds: () => ipcRenderer.invoke('system:idle'),

  hide: () => ipcRenderer.send('app:hide'),
  quit: () => ipcRenderer.send('app:quit'),
  openExternal: (url) => ipcRenderer.send('shell:open', url),
  notifyCommand: (type) => ipcRenderer.send('ui:notify-command', type),
  setPetName: (name) => ipcRenderer.send('pet:name', name),
  focusWindow: () => ipcRenderer.send('window:focus'),

  getAIConfig: () => ipcRenderer.invoke('ai:get-config'),
  configureAI: (payload) => ipcRenderer.invoke('ai:configure', payload),
  testAIConnection: () => ipcRenderer.invoke('ai:test'),
  listAIModels: (payload) => ipcRenderer.invoke('ai:list-models', payload),
  aiComplete: (payload) => ipcRenderer.invoke('ai:complete', payload),
  clearAIConfig: () => ipcRenderer.invoke('ai:clear'),

  onCommand: (callback) => subscribe('ui:command', callback),
  platform: process.platform,
  isElectron: true,
});
