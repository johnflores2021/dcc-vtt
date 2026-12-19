/* DCC VTT desktop app (v.0478, GM request: an installed .exe that doesn't need GitHub to work).
   • Host a game (GM): starts the game server on this PC (server.js, port 47800), tells the table's network about it every
     2 seconds, and opens the GM screen. The TV window opens from the GM screen as before.
   • Join a game (player): lists the games announced on the network (or takes the GM PC's address) and opens that game's
     player deck, loaded from the GM's PC, so players always run the GM's version and never need updating themselves.
   • Updates: when online, the launcher checks the app's website for a newer version of the game and can download it
     (updater.js). The game itself never needs the internet. */
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path'), fs = require('fs'), os = require('os'), dgram = require('dgram');
const { startServer, lanAddresses } = require('./server');
const updater = require('./updater');

const PORT = 47800, BEACON_PORT = 47801;
let launcher = null, server = null, beacon = null, beaconTimer = 0, listener = null;
const games = new Map(); // address → { name, address, port, version, seen }

// the game files: the downloaded update if it's newer than the copy that came with the app, else that copy
const bundledWeb = () => app.isPackaged ? path.join(process.resourcesPath, 'web') : path.join(__dirname, '..');
const updatedWeb = () => path.join(app.getPath('userData'), 'web');
function webDir() {
  const b = bundledWeb(), u = updatedWeb();
  if (fs.existsSync(path.join(u, 'index.html')) && updater.vnum(updater.readVersion(u)) > updater.vnum(updater.readVersion(b))) return u;
  return b;
}

function gameWindow(url, title) {
  const w = new BrowserWindow({ width: 1600, height: 950, title, autoHideMenuBar: true, backgroundColor: '#05070b', show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  w.once('ready-to-show', () => { w.maximize(); w.show(); });
  const origin = new URL(url).origin;
  w.webContents.setWindowOpenHandler(({ url: to }) => { // the TV window and other game windows open as app windows; web links in the browser
    if (to.startsWith(origin)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#05070b', webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false } } };
    shell.openExternal(to); return { action: 'deny' };
  });
  w.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F11') { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  w.loadURL(url);
  return w;
}

async function host() {
  if (!server) {
    try { server = await startServer(webDir(), PORT, n => send('players', n)); }
    catch (e) { send('error', e && e.code === 'EADDRINUSE' ? 'Another DCC VTT game is already running on this PC (port 47800 is taken). Close it first.' : 'Could not start the game server: ' + (e && e.message)); return; }
    startBeacon();
  }
  const gm = gameWindow(`http://localhost:${PORT}/index.html`, 'DCC VTT · GM');
  gm.on('closed', () => { // the GM closed the game: everything stops
    stopBeacon(); if (server) server.close(); server = null;
    BrowserWindow.getAllWindows().forEach(w => { if (w !== launcher && !w.isDestroyed()) w.close(); });
    if (launcher && !launcher.isDestroyed()) launcher.show();
  });
  if (launcher) launcher.hide();
}

function join(address) {
  const a = String(address || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); if (!a) return;
  const hostPort = /:\d+$/.test(a) ? a : `${a}:${PORT}`;
  const w = gameWindow(`http://${hostPort}/index.html#deck`, 'DCC VTT · Player');
  w.webContents.on('did-fail-load', () => { send('error', `Couldn't reach a game at ${hostPort}. Is the GM's game running, and are you on the same network?`); if (!w.isDestroyed()) w.close(); });
  w.on('closed', () => { if (launcher && !launcher.isDestroyed()) launcher.show(); });
  if (launcher) launcher.hide();
}

// ---- finding games on the table's network: the host shouts "here I am" every 2 s, launchers listen ----
function startBeacon() {
  beacon = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  beacon.bind(() => { try { beacon.setBroadcast(true); } catch (e) {} });
  const shout = () => {
    const msg = Buffer.from(JSON.stringify({ app: 'dccvtt', name: os.hostname(), port: PORT, version: updater.readVersion(webDir()) }));
    for (const target of broadcastTargets()) beacon.send(msg, BEACON_PORT, target, () => {});
  };
  shout(); beaconTimer = setInterval(shout, 2000);
}
function broadcastTargets() { // 255.255.255.255 plus each network's own broadcast address (some routers drop the first)
  const out = new Set(['255.255.255.255']);
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
    if (a.family !== 'IPv4' || a.internal || !a.netmask) continue;
    const ip = a.address.split('.').map(Number), mask = a.netmask.split('.').map(Number);
    out.add(ip.map((b, i) => (b & mask[i]) | (~mask[i] & 255)).join('.'));
  }
  return [...out];
}
function stopBeacon() { clearInterval(beaconTimer); if (beacon) try { beacon.close(); } catch (e) {} beacon = null; }
function startListening() {
  listener = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  listener.on('message', (buf, rinfo) => {
    let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
    if (!m || m.app !== 'dccvtt') return;
    games.set(rinfo.address, { name: String(m.name || rinfo.address), address: `${rinfo.address}:${m.port || PORT}`, version: m.version || '', seen: Date.now() });
    sendGames();
  });
  listener.on('error', () => {});
  listener.bind(BEACON_PORT);
  setInterval(() => { const now = Date.now(); let gone = false; for (const [k, g] of games) if (now - g.seen > 7000) { games.delete(k); gone = true; } if (gone) sendGames(); }, 2000);
}
const sendGames = () => send('games', [...games.values()]);
const send = (ch, data) => { if (launcher && !launcher.isDestroyed()) launcher.webContents.send(ch, data); };

// ---- the launcher ----
function openLauncher() {
  launcher = new BrowserWindow({ width: 760, height: 600, resizable: false, autoHideMenuBar: true, title: 'DCC VTT', backgroundColor: '#05070b',
    webPreferences: { preload: path.join(__dirname, 'launcher-preload.js'), contextIsolation: true, sandbox: false } });
  launcher.loadFile(path.join(__dirname, 'launcher.html'));
  launcher.on('closed', () => { launcher = null; if (!BrowserWindow.getAllWindows().length) app.quit(); });
}
ipcMain.handle('info', () => ({ version: updater.readVersion(webDir()), name: os.hostname(), ips: lanAddresses(), games: [...games.values()] }));
ipcMain.on('host', () => host());
ipcMain.on('join', (e, address) => join(address));
ipcMain.handle('check-update', async () => { try { return await updater.checkForUpdate(webDir()); } catch (e) { return { error: 'offline' }; } });
ipcMain.handle('apply-update', async () => {
  try { const r = await updater.downloadUpdate(webDir(), updatedWeb(), (i, n, f) => send('update-progress', { i, n, f })); return r; }
  catch (e) { return { error: String(e && e.message || e) }; }
});

app.whenReady().then(() => { startListening(); openLauncher(); });
app.on('window-all-closed', () => app.quit());
