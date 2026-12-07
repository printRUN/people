const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('peekAPI', {
  restore: () => ipcRenderer.send('peek:restore'),
});
