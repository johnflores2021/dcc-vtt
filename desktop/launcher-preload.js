/* DCC VTT desktop: the launcher's bridge to the app (v.0478). Only these few actions are available to the launcher page. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('vtt', {
  info: () => ipcRenderer.invoke('info'),
  host: () => ipcRenderer.send('host'),
  join: address => ipcRenderer.send('join', address),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  applyUpdate: () => ipcRenderer.invoke('apply-update'),
  on: (ch, fn) => { if (['games', 'players', 'error', 'update-progress'].includes(ch)) ipcRenderer.on(ch, (e, d) => fn(d)); }
});
