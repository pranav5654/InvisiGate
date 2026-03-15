/**
 * Electron Preload Script
 * Provides secure bridge between renderer and main process
 */

const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Example: expose API for checking if running in Electron
  isElectron: true,
  
  // Add more APIs as needed
  // getVersion: () => ipcRenderer.invoke('get-version'),
});

