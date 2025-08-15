const { contextBridge, ipcRenderer } = require('electron');

// Экспортируем безопасные API для рендерера
contextBridge.exposeInMainWorld('electronAPI', {
  // Получение информации о приложении
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getAppName: () => ipcRenderer.invoke('get-app-name'),
  
  // Обработка событий меню
  onNewRoom: (callback) => ipcRenderer.on('new-room', callback),
  onJoinRoom: (callback) => ipcRenderer.on('join-room', callback),
  onShowAbout: (callback) => ipcRenderer.on('show-about', callback),
  
  // Удаление слушателей событий
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
});

// Уведомляем рендерер о готовности
window.addEventListener('DOMContentLoaded', () => {
  console.log('Electron preload script loaded');
});
