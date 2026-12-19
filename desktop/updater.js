/* DCC VTT desktop: game updates (v.0478).
   The app carries a copy of the game files. When the GM's PC is online, it compares that copy's version with the newest one
   published on the app's website (GitHub Pages) and, if asked, downloads only the files that changed (manifest.json lists
   every file with its size and fingerprint). The new copy is checked file by file before it replaces the old one, so a
   broken download never leaves a half-updated game. The app never needs the internet to play. */
const https = require('https'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const SITE = 'https://johnflores2021.github.io/dcc-vtt/';

const vnum = v => { const m = /(\d+)/.exec(String(v || '')); return m ? parseInt(m[1], 10) : 0; };
function readVersion(dir) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')).version || ''; } catch (e) { return ''; } }
function get(url, asText) {
  return new Promise((resolve, reject) => {
    https.get(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), { timeout: 20000 }, res => {
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode + ' for ' + url)); }
      const parts = []; res.on('data', d => parts.push(d)); res.on('end', () => { const b = Buffer.concat(parts); resolve(asText ? b.toString('utf8') : b); });
    }).on('error', reject).on('timeout', function () { this.destroy(new Error('timed out')); });
  });
}
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');

async function checkForUpdate(currentDir) {
  const have = readVersion(currentDir);
  const latest = JSON.parse(await get(SITE + 'version.json', true)).version || '';
  return { have, latest, newer: vnum(latest) > vnum(have) };
}
// copy the current game folder into `staging`, then download every file whose fingerprint differs
async function downloadUpdate(currentDir, targetDir, progress) {
  const manifest = JSON.parse(await get(SITE + 'manifest.json', true));
  const staging = targetDir + '.new';
  fs.rmSync(staging, { recursive: true, force: true });
  fs.cpSync(currentDir, staging, { recursive: true });
  const need = [];
  for (const f of manifest.files) {
    const p = path.join(staging, f.path);
    let ok = false; try { const st = fs.statSync(p); ok = st.size === f.size && sha(fs.readFileSync(p)) === f.sha256; } catch (e) {}
    if (!ok) need.push(f);
  }
  let done = 0;
  for (const f of need) {
    const buf = await get(SITE + f.path.split('/').map(encodeURIComponent).join('/'));
    if (sha(buf) !== f.sha256) throw new Error('A downloaded file did not match: ' + f.path);
    const p = path.join(staging, f.path); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf);
    progress && progress(++done, need.length, f.path);
  }
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.renameSync(staging, targetDir);
  return { files: need.length, version: readVersion(targetDir) };
}
module.exports = { checkForUpdate, downloadUpdate, readVersion, vnum };
