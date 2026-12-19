/* ---------- v.0478 (GM request): the installed desktop app hosts the game on the table's own network ----------
   The GM's desktop app serves the VTT on this PC (port 47800) and relays messages between screens. Players' desktop apps load
   the game from the GM's PC, so everyone always runs the GM's version, and nothing needs GitHub or the internet to play.
   • The GM page served by the desktop app (http://localhost:47800, no #) connects to the relay as the host: everything
     broadcast() sends goes out to the players' screens too, and their requests come back in through requestIn(), the same
     one door as every other request (Edit-mode waiting, claims and all the GM-side checks apply unchanged).
   • A deck or TV loaded from another PC (http://<gm-pc>:47800/#deck) connects as a client: it receives exactly what local
     decks receive (playerState()), and its requests go to the GM only.
   • Screens on the GM's own PC (TV window, a deck opened there) keep using the in-browser channel, as before.
   Anywhere else (GitHub Pages, C:\DCC, a plain browser) none of this runs. */
const TABLE_PORT = '47800';
const LAN = window.LAN = { on: false, role: '', ws: null, players: 0, retry: 0 };
LAN.role = (() => {
  if (location.port !== TABLE_PORT || !/^https?:$/.test(location.protocol)) return '';
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (local) return IS_PLAYER ? '' : 'host';
  return IS_PLAYER ? 'client' : '';
})();
LAN.out = msg => { if (LAN.on && LAN.role === 'host' && msg) try { LAN.ws.send(JSON.stringify(msg)); } catch (e) {} };
LAN.send = msg => { if (LAN.on && LAN.role === 'client' && msg) try { LAN.ws.send(JSON.stringify(msg)); } catch (e) {} };
function lanConnect() {
  if (!LAN.role) return;
  let ws; try { ws = new WebSocket(`ws://${location.host}/relay?role=${LAN.role}`); } catch (e) { return lanRetry(); }
  LAN.ws = ws;
  ws.onopen = () => { LAN.on = true; LAN.retry = 0; if (LAN.role === 'client') LAN.send({ t: 'hello' }); else try { sendAll(); } catch (e) {} };
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (LAN.role === 'host') {
      if (m && m.t === 'lanCount') { const was = LAN.players; LAN.players = num(m.n); if (LAN.players > was) toast(`🖧 A player joined over the table network (${LAN.players} connected).`); try { renderSide(); } catch (e) {} return; }
      handleMsg(m); // hello → sendAll, req → requestIn
    } else handleMsg(m);
  };
  ws.onclose = () => { LAN.on = false; LAN.ws = null; lanRetry(); };
  ws.onerror = () => {};
}
function lanRetry() { clearTimeout(LAN.retry); LAN.retry = setTimeout(lanConnect, 2000); }
// one way for a player screen to reach the GM: online room, table network, or the in-browser channel
function sendToGM(msg) {
  if (window.NET && window.NET.status === 'on') return window.NET.send(msg); // v.0046: online decks talk to the GM only through the room
  if (LAN.on && LAN.role === 'client') return LAN.send(msg);
  try { if (chan) chan.postMessage(msg); else if (window.opener) window.opener.postMessage(msg, '*'); } catch (e) {}
}
// the GM's Session tab: how players join (the desktop app's server says this PC's name and addresses)
let lanInfo = null;
function lanSection() {
  if (LAN.role !== 'host') return '';
  if (!lanInfo) { lanInfo = {}; fetch('/table-info.json').then(r => r.json()).then(j => { lanInfo = j || {}; renderSide.panelH = null; renderSide(); }).catch(() => {}); }
  const ips = (lanInfo.ips || []).map(ip => `<code>${esc(ip)}</code>`).join(' or ');
  return `<div class="sec"><h3>🖧 Table network</h3>
    <div class="row"><b>${LAN.on ? `${LAN.players} player${LAN.players === 1 ? '' : 's'} connected` : 'Starting…'}</b></div>
    <div class="muted small">Players open <b>DCC VTT</b> on their laptop and press <b>Join</b>: this game shows up by itself as
    <b>${esc(lanInfo.name || 'this PC')}</b>${ips ? `, or they type ${ips}` : ''}. Everyone plays your version; no internet needed.</div></div>`;
}
lanConnect();
