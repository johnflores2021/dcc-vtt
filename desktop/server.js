/* DCC VTT desktop: the GM's game server (v.0478).
   Serves the game files to this PC and to players' apps on the table's network (port 47800), and relays messages:
   the GM page (host) → every player screen; each player screen → the GM page only. The GM page stays the authority:
   this server never reads or changes the game, it only passes messages along. */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { WebSocketServer } = require('ws');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  return out;
}

function startServer(webDir, port, onPlayers) {
  const root = path.resolve(webDir);
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/table-info.json') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ name: os.hostname(), ips: lanAddresses(), port })); }
    if (p === '/') p = '/index.html';
    const file = path.resolve(root, '.' + p);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); } // nothing outside the game folder
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
      fs.createReadStream(file).pipe(res);
    });
  });
  const wss = new WebSocketServer({ server, path: '/relay', maxPayload: 256 * 1024 * 1024 });
  let host = null; const clients = new Set();
  const count = () => { onPlayers && onPlayers(clients.size); if (host && host.readyState === 1) host.send(JSON.stringify({ t: 'lanCount', n: clients.size })); };
  wss.on('connection', (ws, req) => {
    const role = new URL(req.url, 'http://x').searchParams.get('role');
    const local = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || '');
    if (role === 'host' && local) { // only a page on this PC can be the GM
      if (host) try { host.close(); } catch (e) {}
      host = ws;
      ws.on('message', data => { const s = data.toString(); for (const c of clients) if (c.readyState === 1) c.send(s); });
      ws.on('close', () => { if (host === ws) host = null; });
      count(); return;
    }
    clients.add(ws);
    ws.on('message', data => { if (host && host.readyState === 1) host.send(data.toString()); });
    ws.on('close', () => { clients.delete(ws); count(); });
    count();
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => resolve({ close: () => { try { wss.close(); } catch (e) {} try { server.close(); } catch (e) {} } }));
  });
}
module.exports = { startServer, lanAddresses };
