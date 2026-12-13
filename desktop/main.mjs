// Riffbook as a Windows app: one window around the same offline page.
import { app, BrowserWindow, Menu, shell, session } from 'electron'; import { fileURLToPath } from 'node:url';
const page = fileURLToPath(new URL('../dist/Riffbook.html', import.meta.url)); let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    // the only thing the app may ask for is the microphone, to hear the guitar
    session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'media')); session.defaultSession.setPermissionCheckHandler((_, what) => what === 'media');
    win = new BrowserWindow({ width: 1440, height: 900, minWidth: 420, minHeight: 600, backgroundColor: '#ff5a1f', title: 'Riffbook', show: false, webPreferences: { autoplayPolicy: 'no-user-gesture-required' } });
    win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.webContents.on('before-input-event', (_, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
    win.once('ready-to-show', () => { win.maximize(); win.show(); }); win.loadFile(page);
  });
  app.on('window-all-closed', () => app.quit());
}
