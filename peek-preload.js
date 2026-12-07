const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('peekAPI', {
  restore: () => ipcRenderer.send('peek:restore'),
  dragStart: (point) => ipcRenderer.send('peek:drag-start', point),
  dragMove: (point) => ipcRenderer.send('peek:drag-move', point),
  dragEnd: () => ipcRenderer.send('peek:drag-end'),
});
