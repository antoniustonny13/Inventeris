const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sisInvDesktop', {
  getRuntime: () => ipcRenderer.invoke('sisinv:get-runtime'),
  readLocalDb: () => ipcRenderer.invoke('sisinv:read-local-db'),
  writeLocalDb: (jsonPayload) => ipcRenderer.invoke('sisinv:write-local-db', jsonPayload),
  exportBackupDialog: (payload) => ipcRenderer.invoke('sisinv:export-backup-dialog', payload),
});
