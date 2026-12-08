const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  tasks: () => ipcRenderer.invoke('tasks:get'),
  upsert: (t) => ipcRenderer.invoke('tasks:upsert', t),
  remove: (id) => ipcRenderer.invoke('tasks:remove', id),
  onTasks: (cb) => ipcRenderer.on('tasks', (_e, t) => cb(t)),
  move: (dx, dy) => ipcRenderer.send('move', dx, dy),
  popup: (open) => ipcRenderer.invoke('popup', open),
  full: () => ipcRenderer.send('full'),
});
