const { contextBridge, ipcRenderer } = require('electron');

/**
 * Preload Script - جسر آمن بين Renderer و Main Process
 * يوفر API آمنة للواجهة الأمامية للتواصل مع الخلفية
 */

contextBridge.exposeInMainWorld('electronAPI', {
  // Authentication APIs
  auth: {
    login: (username, password) =>
      ipcRenderer.invoke('auth:login', { username, password }),

    logout: (sessionId) =>
      ipcRenderer.invoke('auth:logout', { sessionId }),

    getCurrentUser: (sessionId) =>
      ipcRenderer.invoke('auth:getCurrentUser', { sessionId }),

    checkPermission: (sessionId, requiredRole) =>
      ipcRenderer.invoke('auth:checkPermission', { sessionId, requiredRole })
  }
});

console.log('✅ Preload script loaded - electronAPI exposed');
