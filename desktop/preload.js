const { contextBridge } = require('electron');
// Lets the page know it is running inside the TALLYMARK desktop app.
contextBridge.exposeInMainWorld('tallymarkDesktop', { isDesktop: true });
