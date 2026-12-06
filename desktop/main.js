const { app, BrowserWindow, shell, Menu, dialog, net } = require('electron');
const path = require('path');
const updater = require('./updater');

// Keep using the original data folder so estimates and saved drawings survive the rename
app.setPath('userData', path.join(app.getPath('appData'), 'FORGE Estimating'));
if (!app.requestSingleInstanceLock()) { app.quit(); }

let win;
let current = { hash: '' };
let updatePrompted = '';

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1000, minHeight: 650,
    backgroundColor: '#ffffff', title: 'TALLYMARK',
    icon: path.join(__dirname, 'app', 'icons', 'icon-256.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
  });
  Menu.setApplicationMenu(null);
  win.maximize();
  current = updater.pickPage(app.getPath('userData'), path.join(__dirname, 'app'));
  win.loadFile(current.file);
  // Windows/Electron quirk: text boxes can stay unclickable after a native dialog until focus is nudged.
  const nudge = () => { if (!win || win.isDestroyed()) return; win.blur(); win.focus(); win.webContents.focus(); };
  win.webContents.on('did-finish-load', () => { nudge(); setTimeout(nudge, 300); });
  // Web links open in the normal browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:/i.test(url)) { e.preventDefault(); shell.openExternal(url); }
  });
  // Exports (Excel, reports, backups): always ask where to save
  win.webContents.session.on('will-download', (e, item) => {
    item.setSaveDialogOptions({ title: 'Save file', defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
  });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

async function runUpdateCheck() {
  if (!win || win.isDestroyed()) return;
  const res = await updater.checkForUpdate((u) => net.fetch(u), app.getPath('userData'), path.join(__dirname, 'app'), current.hash);
  if (!res.updated || res.hash === updatePrompted || !win || win.isDestroyed()) return;
  updatePrompted = res.hash;
  const r = await dialog.showMessageBox(win, {
    type: 'info', buttons: ['Reload now', 'Later'], defaultId: 0, cancelId: 1, title: 'TALLYMARK update',
    message: 'A new version of TALLYMARK has been downloaded.',
    detail: 'Reload now to start using it. Your estimates are saved and will still be here. Choose Later to keep working; it loads next time you open TALLYMARK.'
  });
  if (r.response === 0 && !win.isDestroyed()) {
    current = updater.pickPage(app.getPath('userData'), path.join(__dirname, 'app'));
    win.loadFile(current.file);
  }
}

app.whenReady().then(() => {
  createWindow();
  setTimeout(runUpdateCheck, 4000);
  setInterval(runUpdateCheck, 30 * 60 * 1000);
});
app.on('window-all-closed', () => app.quit());
