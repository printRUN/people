const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('peekAPI', {
  restore: () => ipcRenderer.send('peek:restore'),
  dragStart: () => ipcRenderer.send('peek:drag-start'),
  dragMove: () => ipcRenderer.send('peek:drag-move'),
  dragEnd: () => ipcRenderer.send('peek:drag-end'),
});
