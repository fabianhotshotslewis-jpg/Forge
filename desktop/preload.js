const { contextBridge } = require('electron');
// Lets the page know it is running inside the FORGE desktop app.
contextBridge.exposeInMainWorld('forgeDesktop', { isDesktop: true });
