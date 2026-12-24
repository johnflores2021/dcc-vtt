/* ---------- v.0550 (GM: "can we test out a 3d crawler ... use art to wrap it like we have the other objects ... we may use these to
   be able to add armor and stuff to them later") ----------
   One 3D body shared by every crawler, wrapped in that crawler's own art. Tried first on Cody (v.0550); since v.0552 the party are made-up figures (below).
   • The body (assets/figures/body3d.json) is a set of tubes (head, torso, arms, legs, shoes), each a list of rings, on a small
     skeleton: about 3,000 triangles, drawn in one go. Joints: hips, chest, head, shoulders, elbows, hands, legs, knees.
   • The art is one picture per crawler (assets/figures/NAME/body.webp): each tube unrolled in its own patch, painted from the
     crawler's sheet (tools/bake_body3d_cody.py).
   • What a crawler wears is more parts in the same list, moved by the same skeleton (`wear`: Cody's cape and cane). Armour made once
     fits every crawler, since they all share the body. To come: picking the parts from the crawler's equipped gear.
   • It really turns, walks when it moves and breathes when it stands; that is only a few joints a frame, on the graphics card.
   Light: the same as the painted figures (v25TokLight: the light where they stand), plus shading by which way the surface looks towards
   the strongest of those lights. No light or shadow of its own to pay for, and the same on Light 3D.
   Look only: moves, hits and rules don't know about it. ⚙️ Toggles → 🧍 3D crawler (test) goes back to the painted figure; 👥 puts the
   test body on everybody, to see how a crowd of them runs on the laptop. */
Object.assign(V25_OPT, { body: ['dccvtt.body3d', '🧍 3D crawlers'], crowd: ['dccvtt.body3dAll', '👥 Everybody as the 3D test crawler (speed test)'] }); V25_OPT_OFF.crowd = true;
/* v.0559 (GM: "its not updating in the app"): a figure file that changed kept its name, so a browser could go on showing its saved copy after an update. The version in the
   address makes each version ask for its own; within one version they're still saved as usual. (Asked for after the script has run: APP_VERSION comes last.) */
const dollURL = u => u + '?' + APP_VERSION;
Promise.resolve().then(() => fetch(dollURL('assets/figures/body3d.json'))).then(r => r.ok ? r.json() : null).catch(() => null).then(m => { V25.bodySpec = m; V25.dirty = true; });
/* ---------- v.0552 (GM: a "paper doll", "custom crawlers they can make", male and female, faces, hair, facial hair, clothes) ----------
   A crawler can stand as a made-up 3D figure instead of painted art: t.figure = { sex, head, skin, hair, beard, hc, top, tc, bottom, bc,
   shoes }. Everything comes from the GM's sheets (tools/build_body3d, build_heads3d, build_hair3d, build_clothes3d → assets/bodies/):
     bodies and heads   shaped from the drawings' outlines; a head brings its own shape and its own piece of the skin picture
     hair and beards    a see-through shell kept just outside whichever head wears it; drawn grey, coloured here
     clothes            loose tubes made here from the body's own rings, so one drawing fits both bodies; the plain grey ones can be dyed
   One look = one picture and one shape on the shared skeleton, drawn in one go, and shared by everybody who looks the same. A look's name
   is "@male-" and its numbers in the order of DOLL_KEYS (0 = none / the first), which is also all the players' screens need to be told. */
const DOLL_TONES = [['Light', 1.05, 1.09, 1.13], ['Light-medium', 1, 1, 1], ['Tan', 0.87, 0.78, 0.69], ['Brown', 0.68, 0.56, 0.47], ['Dark brown', 0.49, 0.385, 0.325], ['Deep', 0.4, 0.31, 0.27]];
const DOLL_HAIR = [['', 'Bald'], ['short', 'Short'], ['buzz', 'Buzz cut'], ['long', 'Long'], ['ponytail', 'Ponytail']], DOLL_BEARD = [['', 'None'], ['stubble', 'Stubble'], ['moustache', 'Moustache'], ['goatee', 'Goatee'], ['beard', 'Beard'], ['longbeard', 'Long beard'], ['chops', 'Mutton chops']];
const DOLL_TOP = [['', 'Vest'], ['tshirt', 'T-shirt'], ['hoodie', 'Hoodie'], ['jacket', 'Leather jacket'], ['shirt', 'Plaid shirt']], DOLL_BOTTOM = [['', 'Underwear'], ['jeans', 'Jeans'], ['cargos', 'Cargo pants'], ['sweats', 'Sweatpants'], ['shorts', 'Cargo shorts']], DOLL_SHOES = [['', 'Barefoot'], ['sneakers', 'Sneakers'], ['hikers', 'Hiking boots'], ['boots', 'Combat boots'], ['dress', 'Dress shoes']];
const DOLL_HC = [['Black', 38, 34, 36], ['Dark brown', 78, 52, 36], ['Brown', 122, 82, 52], ['Auburn', 132, 58, 34], ['Ginger', 196, 98, 42], ['Blond', 224, 184, 112], ['Grey', 160, 160, 162], ['White', 236, 234, 230], ['Blue', 52, 104, 214], ['Green', 58, 158, 82], ['Pink', 232, 98, 168], ['Purple', 132, 72, 198]];
const DOLL_DYE = [['Grey', 190, 190, 190], ['Black', 52, 52, 56], ['White', 240, 240, 238], ['Red', 176, 44, 44], ['Orange', 216, 116, 40], ['Olive', 104, 110, 62], ['Green', 48, 124, 76], ['Blue', 50, 92, 172], ['Purple', 112, 66, 156]];
const DOLL_KEYS = [['head', 6, 0], ['skin', DOLL_TONES.length, 1], ['hair', 5, 1], ['beard', 7, 0], ['hc', DOLL_HC.length, 2], ['top', 5, 1], ['tc', DOLL_DYE.length, 0], ['bottom', 5, 1], ['bc', DOLL_DYE.length, 0], ['shoes', 5, 1]], DOLL = {}; // [field, how many, what a new figure starts with]
const DOLL_WEAR = ['cape', 'redcape', 'greencape', 'cane'], DOLL_CAPE = { redcape: ['', 150, 30, 38], greencape: ['', 58, 98, 52] }; // worn or held over the clothes
/* v.0552 (GM: "lets just lose the cody model and use the new models for his character, we will do the same for the other crawlers"): the party in the new
   parts, as near to each one's painted figure as the wardrobe gets so far (no hats, guns, bow or shield yet). A look chosen on their sheet goes first, and
   Painted art there brings the painting back. */
const DOLL_PARTY = {
  cody: { sex: 'male', head: 5, skin: 1, hair: 1, beard: 4, hc: 2, top: 1, tc: 1, bottom: 1, bc: 0, shoes: 1, wear: ['cape', 'cane'] },
  alyssa: { sex: 'female', head: 1, skin: 1, hair: 3, beard: 0, hc: 3, top: 1, tc: 5, bottom: 3, bc: 1, shoes: 1, wear: ['redcape'] },
  frank: { sex: 'male', head: 2, skin: 2, hair: 1, beard: 0, hc: 0, top: 4, tc: 0, bottom: 4, bc: 0, shoes: 2 },
  david: { sex: 'male', head: 3, skin: 1, hair: 1, beard: 1, hc: 2, top: 4, tc: 0, bottom: 3, bc: 0, shoes: 4 },
  donny: { sex: 'male', head: 1, skin: 1, hair: 1, beard: 1, hc: 5, top: 3, tc: 0, bottom: 2, bc: 0, shoes: 2, wear: ['greencape'] } };
/* v.0555 (GM: a cape slot): the Cape slot decides whether a figure wears a cape. The party keep their own colours; anyone else's goes by the item. v.0556 (GM: "if you
   remove them they remove from the model"): no exceptions, an empty bag means no cape too. */
const dollCape = (t, f) => { const own = (f.wear || []).find(w => /cape/.test(w)), it = t.equip && t.equip.cape && itemOf(t, t.equip.cape); if (!it || it.broken) return null; return own || ((DOLL_PARTY[v25FigOf(t)] || {}).wear || []).find(w => /cape/.test(w)) || ['cape', 'redcape', 'greencape'][[...String(it.name)].reduce((n, c) => n + c.charCodeAt(0), 0) % 3]; };
const dollOf = t => { if (!t || t.kind !== 'crawler') return null; const f = t.figure || DOLL_PARTY[v25FigOf(t)]; if (!f || !/^(male|female)$/.test(f.sex)) return null; const c = dollCape(t, f); return { ...f, wear: [...(f.wear || []).filter(w => !/cape/.test(w)), ...(c ? [c] : [])] }; };
const dollName = f => f && /^(male|female)$/.test(f.sex) ? `@${f.sex}-` + DOLL_KEYS.map(([k, n, d]) => Math.min((k === 'head' && f.sex === 'female' ? 5 : n) - 1, Math.max(0, Math.floor(num(f[k], d))))).join('-') + DOLL_WEAR.filter(w => (f.wear || []).includes(w)).map(w => '+' + w).join('') : null;
const dollNew = sex => Object.assign({ sex }, Object.fromEntries(DOLL_KEYS.map(([k, , d]) => [k, d])), sex === 'female' ? { hair: 3 } : {});
const dollFiles = {}, dollJSON = u => dollFiles[u] || (dollFiles[u] = fetch(dollURL('assets/bodies/' + u)).then(r => { if (!r.ok) throw new Error(u); return r.json(); })), dollPic = u => dollFiles[u] || (dollFiles[u] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = dollURL('assets/bodies/' + u); }));
/* ---------- v.0557 (GM: "weird alignment issues, codys beard"; "is there a better source for making these 3d models"; "lets test it out on cody") ----------
   Face 6 for men is a real 3D head (MakeHuman, public domain) with real lids, lips, nose and ears, made by tools/build_mh_head3d.py, not a front and a side
   drawing stitched together. The beards and short hair in DOLL_GROWN were grown on that very head, so they can't sit wrong; the others still fit round it.
   Skin under them isn't built. If the GM likes it, the other faces follow. */
const DOLL_GROWN = { 'male-5': ['beard', 'stubble', 'goatee', 'moustache', 'short', 'buzz'] };
function dollLoad(n) { // fetches the pieces once, then puts the picture and the parts together
  if (DOLL[n]) return DOLL[n].parts ? DOLL[n] : null;
  const old = Object.keys(DOLL); if (old.length > 16) { const used = new Set([...V25.toks.values()].map(o => o.bodyName)); for (const k of old) if (!used.has(k) && DOLL[k].tex) { DOLL[k].tex.dispose(); if (V25.bodyGeo && V25.bodyGeo[k]) { V25.bodyGeo[k].dispose(); delete V25.bodyGeo[k]; } delete DOLL[k]; } } // trying things on leaves old looks behind
  const D = DOLL[n] = {}, [look, ...wear] = n.slice(1).split('+'), [sex, ...v] = look.split('-'), F = Object.fromEntries(DOLL_KEYS.map(([k], i) => [k, +v[i]])), it = (u, dir) => u && Promise.all([dir ? dollJSON(`${dir}/${u}.json`) : null, dollPic(`${dir || 'clothes'}/${u}.webp`)]), name = (L, k) => L[F[k]][0], real = DOLL_GROWN[sex + '-' + F.head], grow = u => real && real.includes(u) ? it(`${sex}-${F.head}-${u}`, 'heads') : it(u, 'hair');
  Promise.all([dollJSON(sex + '/body.json'), dollPic(sex + '/body.webp'), it(F.head ? `${sex}-${F.head}` : '', 'heads'), grow(name(DOLL_HAIR, 'hair')), grow(name(DOLL_BEARD, 'beard')), it(name(DOLL_TOP, 'top')), it(name(DOLL_BOTTOM, 'bottom')), it(name(DOLL_SHOES, 'shoes')), dollJSON('clothes/clothes.json'), wear.length ? dollPic('../figures/cody/body.webp') : null, real ? dollPic(`heads/${sex}-${F.head}-eye.webp`) : null]).then(([b, bi, head, hair, beard, top, bottom, shoes, C, extra, eye]) => {
    const T = V25.T, c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bi, 0, 0); if (head) { g.drawImage(head[1], 0, 0, 640, 320, 0, 0, 640, 320); if (!real) g.drawImage(head[1], 640, 0, 128, 64, 640, 0, 128, 64); } // the head and its ears; the rest of that corner is the vest's
    const [, tr, tg, tb] = DOLL_TONES[F.skin]; if (tr !== 1) { const px = g.getImageData(0, 0, 1024, 1024), d = px.data; for (let i = 0; i < d.length; i += 4) { const k = Math.min(1, Math.max(0, (d[i] - d[i + 2] - 14) / 22)); if (k) { d[i] *= 1 + (tr - 1) * k; d[i + 1] *= 1 + (tg - 1) * k; d[i + 2] *= 1 + (tb - 1) * k; } } g.putImageData(px, 0, 0); } // skin is warm, the vest and shorts are grey
    if (eye) g.drawImage(eye, 640, 0, 64, 64); /* after the skin tone */ /* a grown beard and hair darken the skin along their edge */ if (real) for (const q of [hair, beard]) if (q && q[0].v) { const s = document.createElement('canvas'); s.width = 640; s.height = 320; const h = s.getContext('2d'); h.filter = 'blur(5px) brightness(0.3)'; h.drawImage(q[1], 0, 0); g.globalAlpha = 0.5; g.drawImage(s, 0, 0); g.globalAlpha = 1; }
    const lay = (im, x, y, col, mid) => { if (!col) return g.drawImage(im, x, y); g.drawImage(im, x, y); const px = g.getImageData(x, y, im.width, im.height), d = px.data; for (let i = 0; i < d.length; i += 4) { const l = d[i] / mid; for (let q = 0; q < 3; q++) { const w = col[q + 1] * l; d[i + q] = l > 1 ? w + (255 - w) * Math.min(1, (l - 1) * 0.35) : w; } } g.putImageData(px, x, y); };
    const onSkin = q => { const m = document.createElement('canvas'), k = DOLL_HC[F.hc]; m.width = 640; m.height = 320; const h = m.getContext('2d'); h.drawImage(q[1], 0, 0); const px = h.getImageData(0, 0, 640, 320), d = px.data; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] = k[j + 1] * d[i + j] / 95; h.putImageData(px, 0, 0); g.drawImage(m, 0, 0); };
    for (const q of [hair, beard]) if (q && q[0].paint) onSkin(q); /* a buzz cut or stubble is paint on the skin: no shape to build */ if (hair && hair[0].paint) hair = null; if (beard && beard[0].paint) beard = null;
    if (hair) lay(hair[1], 0, 1024, DOLL_HC[F.hc], 165); if (beard) { let im = beard[1]; if (beard[0].v) { im = document.createElement('canvas'); im.width = 640; im.height = 256; im.getContext('2d').drawImage(beard[1], 0, 0, 640, 256); } lay(im, 0, 1344, DOLL_HC[F.hc], 160); }
    const tn = name(DOLL_TOP, 'top'), bn = name(DOLL_BOTTOM, 'bottom'), sn = name(DOLL_SHOES, 'shoes'); if (top) lay(top[1], 0, 1600, C[tn].tint && F.tc ? DOLL_DYE[F.tc] : null, 185); if (bottom) lay(bottom[1], 0, 1856, C[bn].tint && F.bc ? DOLL_DYE[F.bc] : null, 195); if (shoes) g.drawImage(shoes[1], 768, 1024);
    const parts = Object.fromEntries(Object.entries({ ...b.parts, ...(head && !real ? head[0].parts : {}) }).map(([k, p]) => [k, { ...p, rings: p.rings.map((r, i, R) => { const q = r.slice(); q[10] = i / (R.length - 1); return q; }) }])); /* each ring keeps its place in the picture, so covered ones can be left out */ if (bottom) for (const k of ['pelvis', 'shortsL', 'shortsR']) delete parts[k]; if (shoes) for (const k of ['footL', 'footR']) delete parts[k];
    if (real) { const M = head[0].head, on = (q, cell) => ({ kind: 'mesh', mesh: q, cell, rings: M.rings, bone: 'head' }), skin = [0, 0, 640, 320], under = (q, what) => q && q[0].v && what.includes(q === hair ? name(DOLL_HAIR, 'hair') : name(DOLL_BEARD, 'beard')); delete parts.earL; delete parts.earR; parts.head = on(M.mesh, skin); parts.eyes = on(M.eyes, [640, 0, 64, 64]); if (!under(hair, ['short'])) parts.scalp = on(M.scalp, skin); if (!under(beard, ['beard'])) parts.jaw = on(M.jaw, skin); }
    if (bottom) dollPants(parts, b.parts, C[bn]); if (shoes) dollShoes(parts, b.parts, C[sn], bottom && C[bn].hem < 0.06); if (name(DOLL_HAIR, 'hair') === 'long') { delete parts.earL; delete parts.earR; } /* tucked away: they poked through */ if (top) dollTop(parts, b.parts, C[tn]); const grown = (q, k, cell) => q && q[0].v ? (parts[k] = { kind: 'mesh', mesh: q[0], cell, rings: parts.head.rings, bone: 'head' }) : null; if (beard && !grown(beard, 'beard', [0, 1344, 640, 256])) dollShell(parts, 'beard', beard[0].rings, [0, 1344, 640, 256], 0.003); if (hair && !grown(hair, 'hair', [0, 1024, 640, 320])) dollShell(parts, 'hair', hair[0].rings, [0, 1024, 640, 320], 0.0045); if (hair && hair[0].tail) dollShell(parts, 'tail', hair[0].tail, [640, 1024, 128, 320], -1);
    /* v.0552 (GM: "hide the hidden parts of the model when it's covered with a shirt or armor to reduce the load on the pc"): what clothes cover isn't built at
       all, so it costs nothing and can't poke through. Under a top only the neckline is left of the chest, and the arms start just inside the
       sleeve; legs start just inside the trouser leg, or go if there are shoes too; hair takes the top of the scalp. Armour should do the same. */
    const cut = (k, keep) => { const p = parts[k]; if (!p) return; const R = p.rings.filter(keep); if (R.length > 1) p.rings = R; else delete parts[k]; };
    if (top) cut('torso', r => r[1] > 0.69); if (hair) cut('head', r => r[1] < 0.975); if (bottom) for (const s of ['L', 'R']) if (shoes && C[bn].hem < 0.06) delete parts['leg' + s]; else cut('leg' + s, r => r[1] < C[bn].hem + 0.045);
    if (extra) { const own = V25.bodySpec.parts, put = (k, x, y, w, h) => { const [a, q, cw, ch] = own[k].cell; g.drawImage(extra, a, q, cw, ch, x, y, w, h); parts[k] = { ...own[k], cell: [x, y, w, h] }; }; const cp = wear.find(w => /cape/.test(w)); if (cp) { put('cape', 640, 1344, 384, 256); if (DOLL_CAPE[cp]) { const px = g.getImageData(640, 1344, 384, 256), d = px.data, q = DOLL_CAPE[cp]; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3 / 72; for (let k = 0; k < 3; k++) d[i + k] = q[k + 1] * l; } g.putImageData(px, 640, 1344); } } if (wear.includes('cane')) { put('cane', 896, 1600, 64, 208); put('fist', 960, 1600, 64, 64); } }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = v25Aniso(); D.tex = tex; D.size = 1024; D.high = 2048; D.wear = wear; D.parts = parts; V25.dirty = true;
  }).catch(e => console.warn('3D figure', n, e)); return null;
}
// A ring: [x, y, z, half width, half depth, bone, bone, share of the 2nd, –, nose, how far down its picture]
const dollAt = (R, y) => { let i = 0; const up = R[R.length - 1][1] > R[0][1]; while (i < R.length - 2 && (up ? R[i + 1][1] < y : R[i + 1][1] > y)) i++; const a = R[i], b = R[i + 1], t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1))), m = k => num(a[k]) + (num(b[k]) - num(a[k])) * t; return { x: m(0), z: m(2), rx: m(3), rz: m(4), nose: m(9) }; };
const dollMix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
function dollShell(P, name, R, cell, gap) { // hair, a beard or a ponytail: R = [height, half width, back, front, nose] from the top down
  const H = P.head.rings, n = R.length; P[name] = { kind: 'up', cell, seg: gap < 0 ? 10 : 26, rings: R.map(([y, rx, z0, z1], i) => {
    let nose = 0; if (gap >= 0) { const h = dollAt(H, Math.min(y, 1)), cap = y > 0.9995 ? 0 : 1; rx = Math.max(rx, cap && h.rx + gap); if (cap) { z0 = Math.min(z0, h.z - h.rz - gap); z1 = Math.max(z1, h.z + h.rz + gap); nose = h.nose; } if (name === 'beard' && y < 0.805) z0 = Math.max(z0, -0.03); }
    return [0, y, (z0 + z1) / 2, rx, (z1 - z0) / 2, 'spine', 'head', dollMix(0.45, 1, (y - 0.74) / 0.06), 0, nose, i / (n - 1)]; }).reverse() };
}
function dollTop(P, B, c) { // the body of it, from the hem up to the collar, and the sleeves
  const [y0, y1] = c.y, e0 = c.ease, rings = []; for (let i = 0; i <= 26; i++) {
    const y = y1 + (y0 - y1) * i / 26, e = e0 + 0.008 * Math.min(1, Math.max(0, (0.5 - y) / 0.06)) /* hangs clear of the waistband */, b = dollAt(B.torso.rings, Math.min(Math.max(y, 0.43), 0.778)), k = dollAt(B.head.rings, Math.max(0.79, y)), neck = Math.min(1, Math.max(0, (y - 0.772) / 0.012)), hood = c.hood ? Math.max(0, Math.sin((y - 0.655) / 0.16 * Math.PI)) * (y > 0.655 && y < 0.815 ? 1 : 0) : 0;
    const rx = dollMix(b.rx + e, 0.05 + e, neck), rz = dollMix(b.rz + e, 0.046 + e, neck) + hood * 0.02; rings.push([0, y, dollMix(b.z, -0.012, neck) - hood * 0.022, rx + hood * 0.012, rz, 'hips', 'spine', Math.min(1, Math.max(0, (y - 0.44) / 0.16)), 0, 0, (y0 - y) / (y0 - y1)]);
  }
  const e = e0; P.top = { kind: 'up', cell: [0, 1600, 512, 256], seg: 28, rings };
  for (const s of ['L', 'R']) { const A = B['arm' + s].rings, st = 2; let end = st; while (Math.abs(A[end][0]) < 0.252) end++; const len = [0]; for (let i = st + 1; i <= end; i++) len.push(len[len.length - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const all = len[len.length - 1], out = A.slice(0, st).map(r => [r[0], r[1], r[2], r[3] + e, r[4] + e, r[5], r[6], r[7], 0, 0, 0]);
    for (let i = 0; i <= 15; i++) { const f = c.f * i / 15, d = f * all; let k = 0; while (k < len.length - 2 && len[k + 1] < d) k++; const a = A[st + k], b = A[st + k + 1], t = (d - len[k]) / (len[k + 1] - len[k] || 1), m = q => dollMix(a[q], b[q], t), loose = e + 0.003 + (i === 15 ? 0.002 : 0), q = t < 0.5 ? a : b; out.push([m(0), m(1), m(2), m(3) + loose, m(4) + loose, q[5], q[6], q[5] === a[5] && a[5] === b[5] ? m(7) : q[7], 0, 0, i / 15]); }
    P['arm' + s].rings = P['arm' + s].rings.filter((r, i) => i > end || (i >= st && len[i - st] > (c.f - 0.14) * all)).map((r, i) => i ? r : [r[0], r[1], r[2], r[3] * 0.8, r[4] * 0.8, ...r.slice(5)]); // no arm inside the sleeve
    const q = out[out.length - 1]; out.push([q[0], q[1], q[2], q[3] * 0.72, q[4] * 0.72, q[5], q[6], q[7], 0, 0, 1]); P['sleeve' + s] = { kind: 'path', cell: [s === 'L' ? 512 : 704, 1600, 192, 256], seg: 14, rings: out }; }
}
function dollPants(P, B, c) { // hips and two legs
  const e = c.ease, [h0, h1] = c.hips, hip = []; for (let i = 0; i <= 12; i++) { const y = h1 + (h0 - h1) * i / 12, b = dollAt(B.pelvis.rings, y); hip.push([0, y, b.z, b.rx + e * Math.min(1, b.rx / 0.09), b.rz + e, 'hips', 'hips', 0, 0, 0, (h0 - y) / (h0 - h1)]); }
  P.hips = { kind: 'up', cell: [512, 1856, 512, 192], seg: 26, rings: hip };
  for (const s of ['L', 'R']) { const S = B['shorts' + s].rings, L = B['leg' + s].rings, out = []; for (let i = 0; i <= 20; i++) {
      const y = c.hem + (0.4 - c.hem) * i / 20, a = dollAt(S, Math.max(y, 0.325)), b = dollAt(L, Math.max(0.056, Math.min(y, 0.27))), t = (y - 0.2) / 0.125, w = y > 0.325 ? ['hips', 'leg' + s, dollMix(1, 0.2, (y - 0.33) / 0.06)] : ['leg' + s, 'shin' + s, Math.min(1, Math.max(0, (0.262 - y) / 0.05))];
      out.push([dollMix(b.x, a.x, t), y, dollMix(b.z, a.z, t), dollMix(Math.max(b.rx, 0.034) + e + 0.004, a.rx * 0.97 + e * 0.5, t), dollMix(Math.max(b.rz, 0.037) + e + 0.004, a.rz * 0.97 + e * 0.5, t), ...w, 0, 0, (0.4 - y) / (0.4 - c.hem)]); }
    const q = out[0]; out.unshift([q[0], q[1] + 0.002, q[2], q[3] * 0.7, q[4] * 0.7, q[5], q[6], q[7], 0, 0, 1]); P['pant' + s] = { kind: 'up', cell: [s === 'L' ? 0 : 256, 1856, 256, 192], seg: 18, rings: out }; }
}
function dollShoes(P, B, c, under) { // a shoe takes the foot's place, as long and as high as it was drawn (under long trousers a boot's top stays inside)
  const W = [[0, 0.008], [0.05, 0.024], [0.2, 0.034], [0.45, 0.037], [0.75, 0.044], [0.9, 0.039], [1, 0.012]], w = t => { let i = 0; while (i < W.length - 2 && W[i + 1][0] < t) i++; return dollMix(W[i][1], W[i + 1][1], (t - W[i][0]) / (W[i + 1][0] - W[i][0])); };
  for (const s of ['L', 'R']) { const f = B['foot' + s].rings, x0 = f[0][0], sg = Math.sign(x0), z0 = f[0][2] - 0.012; P['shoe' + s] = { kind: 'fwd', box: 1, bone: 'shin' + s, cell: [768, 1024, 256, 128], seg: 16, rings: c.rings.map(([t, lo, h1]) => [t, lo, under ? Math.min(h1, 0.07) : h1]).map(([t, lo, hi]) => [x0 + sg * 0.02 * Math.max(0, t - 0.3) / 0.7, (lo + hi) / 2, z0 + t * c.len, w(t), (hi - lo) / 2, 'shin' + s, 'shin' + s, 0, 0, 0, t]) }; }
}
const v25BodyDef = n => ({ ...DOLL[n], alpha: 0.12 });
function v25BodyOf(t) { // whose wrap this token stands in, or null for its painted figure or card
    if (!V25.bodySpec || !(num(t.swarm, 1) <= 1)) return null; const f = v25Opt('crowd') ? DOLL_PARTY.cody : v25Opt('body') ? dollOf(t) : null, n = f && dollName(f); return n && dollLoad(n) ? n : null;
}
function v25BodyGeo(name) { // the body and what it wears as one shape, shared by everyone who looks like this
  const T = V25.T, S = V25.bodySpec, W = v25BodyDef(name), K = V25.bodyGeo || (V25.bodyGeo = {}); if (K[name]) return K[name];
  const B = Object.keys(S.bones), P = [], U = [], I = [], SI = [], SW = [], seams = [], own = [], hand = S.bones.handR[1], wear = W.wear, up = new T.Vector3(0, 1, 0);
  for (const [pn, q] of Object.entries(W.parts)) {
    if (pn === 'thumbR' && wear.includes('cane')) continue; // a hand round something is a fist
    if (q.kind === 'mesh') { const v = q.mesh.v, s = P.length / 3, [cx, cy, cw, ch] = q.cell, sp = B.indexOf('spine'), hd = B.indexOf('head'); for (let i = 0; i < v.length; i += 8) { P.push(v[i], v[i + 1], v[i + 2]); own.push(s + i / 8, v[i + 3], v[i + 4], v[i + 5]); U.push((cx + v[i + 6] * cw) / W.size, 1 - (cy + v[i + 7] * ch) / (W.high || W.size)); const w = dollMix(0, 1, (v[i + 1] - 0.762) / 0.035); SI.push(sp, hd, 0, 0); SW.push(1 - w, w, 0, 0); } for (const i of q.mesh.i) I.push(s + i); continue; } // a real shape, with its own normals
    const R = q.rings, n = R.length, cape = q.kind === 'cape', seg = q.seg ? q.seg : /cane|thumb/.test(pn) ? 8 : cape ? 28 : pn === 'head' || pn === 'torso' ? 20 : 12, [cx, cy, cw, ch] = q.cell, off = q.bone === 'handR' ? hand : [0, 0, 0], start = P.length / 3;
    R.forEach((r, i) => {
      const [x, y, z, rx, rz] = r, a = r[5] || q.bone, b = r[6] || a, w = r[6] ? r[7] ?? 0.5 : 0, prev = R[Math.max(0, i - 1)], next = R[Math.min(n - 1, i + 1)];
      let X = new T.Vector3(1, 0, 0); if (q.kind === 'path') { const d = new T.Vector3(next[0] - prev[0], next[1] - prev[1], 0).normalize(); X.set(-d.y, d.x, 0); } // across the limb, always towards the figure's left
      for (let k = 0; k <= seg; k++) {
        const u = k / seg, th = cape ? Math.PI + (u - 0.5) * 2 * r[8] * Math.PI / 180 * -1 : (u * 2 - 1) * Math.PI, sn = Math.sin(th), cs = Math.cos(th); let px, py, pz;
        if (cape) { const t = i / (n - 1), f = 1 + 0.045 * t * Math.cos((u - 0.5) * 34); px = x + sn * rx * f; pz = z + cs * rz * f; py = y - 0.04 * t * t * Math.cos((u - 0.5) * Math.PI) * (i === n - 1 ? 1 : 0.6) - (i < 3 ? 0.028 * Math.max(0, cs) : 0); }
        else if (q.kind === 'fwd') { px = x + (q.box ? Math.sign(sn) * Math.abs(sn) ** 0.6 : sn) * rx; pz = z; py = y + cs * rz; if (py < 0.004) py = 0.004; }
        else { px = x + X.x * sn * rx; py = y + X.y * sn * rx; pz = z + cs * rz; if (r[9]) pz += r[9] * Math.exp(-((th / 0.2) ** 2)); else if (pn === 'head' && r[9] == null) pz += 0.016 * Math.exp(-(((y - 0.878) / 0.018) ** 2) - (th / 0.17) ** 2); } // a nose
        P.push(px + off[0], py + off[1], pz + off[2]); U.push((cx + 1 + (cw - 2) * u) / W.size, 1 - (cy + 1 + (ch - 2) * (r[10] ?? i / (n - 1))) / (W.high || W.size)); SI.push(B.indexOf(a), B.indexOf(b), 0, 0); SW.push(1 - w, w, 0, 0);
      }
      if (!cape) seams.push([start + i * (seg + 1), start + i * (seg + 1) + seg]);
    });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = start + i * (seg + 1) + k, c = a + seg + 1, flip = q.kind === 'path' || cape || q.kind === 'fwd'; flip ? I.push(a, c, a + 1, a + 1, c, c + 1) : I.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); g.setIndex(I); g.computeVertexNormals();
  for (let i = 0; i < own.length; i += 4) g.attributes.normal.setXYZ(own[i], own[i + 1], own[i + 2], own[i + 3]);
  const N = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(); for (const [a, b] of seams) { v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } // no crease where a tube's two edges meet
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 0.75); g.userData.shared = true; return (K[name] = g);
}
function v25BodyMake(name, sz) {
  const T = V25.T, S = V25.bodySpec, uKey = { value: new T.Vector3(0.3, 0.8, 0.5) }, bones = {}, list = [];
  for (const [n, [par, at]] of Object.entries(S.bones)) { const b = bones[n] = new T.Bone(); b.name = n; const o = par ? S.bones[par][1] : [0, 0, 0]; b.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); b.userData.y = b.position.y; if (par) bones[par].add(b); list.push(b); }
  const mat = new T.MeshBasicMaterial({ map: DOLL[name].tex, transparent: true, side: T.DoubleSide, alphaTest: v25BodyDef(name).alpha || 0 });
  mat.customProgramCacheKey = () => 'v25body'; mat.onBeforeCompile = sh => { sh.uniforms.uKey = uKey;
    sh.vertexShader = 'varying vec3 vBN;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  vBN = mat3(modelMatrix) * objectNormal;');
    sh.fragmentShader = 'varying vec3 vBN;\nuniform vec3 uKey;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 bn = normalize(vBN) * (gl_FrontFacing ? 1.0 : -1.0); float bk = dot(bn, normalize(uKey)) * 0.5 + 0.5;
      diffuseColor.rgb *= (0.56 + 0.5 * bk * bk + 0.08 * bn.y) * (gl_FrontFacing ? 1.0 : 0.6); // the inside of a cloak is darker`); };
  const m = new T.SkinnedMesh(v25BodyGeo(name), mat); m.add(bones.hips); m.updateMatrixWorld(true); m.bind(new T.Skeleton(list)); m.frustumCulled = false; m.scale.setScalar(V25_FIG_H * sz); m.position.y = 0.1;
  const box = V25.bodyBox || (V25.bodyBox = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 1, 10).translate(0, 0.5, 0), new T.MeshBasicMaterial())); m.raycast = (ray, hits) => { const h = []; box.matrixWorld.copy(m.matrixWorld); T.Mesh.prototype.raycast.call(box, ray, h); h.forEach(x => { x.object = m; hits.push(x); }); }; // clicks test a simple post, not every triangle
  return { m, bones, uKey, walk: 0, step: 0, turn: null, seed: Math.random() * 9, x: null, z: null };
}
function v25BodyPose(o, p, dt) { // facing, walking, breathing
  const b = o.body, J = b.bones, now = performance.now() / 1000, want = Math.PI / 2 - (o.face == null ? Math.PI / 2 : o.face);
  if (b.turn == null) b.turn = want; const d = Math.atan2(Math.sin(want - b.turn), Math.cos(want - b.turn)); if (Math.abs(d) > 0.004) { b.turn += d * Math.min(1, dt * 12); V25.dirty = true; } b.m.rotation.y = b.turn;
  const went = b.x == null ? 0 : Math.hypot(p.x - b.x, p.z - b.z); b.x = p.x; b.z = p.z; b.step += Math.min(went, 0.3) * 5.2; const on = went > 0.0005 ? 1 : 0; if (Math.abs(on - b.walk) > 0.01) { b.walk += (on - b.walk) * Math.min(1, dt * 9); V25.dirty = true; } else b.walk = on;
  const w = b.walk, s = Math.sin(b.step), t = now + b.seed, br = Math.sin(t * 1.7), i = 1 - w, holds = v25BodyDef(o.bodyName).wear.includes('cane');
  J.legL.rotation.x = -s * 0.55 * w; J.legR.rotation.x = s * 0.55 * w; J.shinL.rotation.x = Math.max(0, Math.sin(b.step + 2.2)) * 0.8 * w; J.shinR.rotation.x = Math.max(0, Math.sin(b.step + 2.2 + Math.PI)) * 0.8 * w;
  J.armL.rotation.set(s * 0.5 * w - 0.05, 0, -0.17 + br * 0.012 * i); J.foreL.rotation.set(-0.22 - 0.25 * w, 0, -0.1);
  J.armR.rotation.set((holds ? -0.18 : -0.05) - s * 0.42 * w, 0, 0.17 - br * 0.012 * i); J.foreR.rotation.set((holds ? -0.75 : -0.22) - 0.15 * w, 0, 0.1);
  J.handR.rotation.set(holds ? 0.93 + s * 0.42 * w * 0.7 : 0, 0, holds ? -0.27 : 0); // the cane stays upright
  J.fingR.scale.setScalar(holds ? 0.3 : 1); J.fingL.rotation.set(-0.15, 0, 0);
  J.spine.rotation.set(0.03 * w + br * 0.008 * i, s * 0.08 * w, Math.sin(t * 0.6) * 0.012 * i); J.head.rotation.set(-0.02 * w - br * 0.006 * i, Math.sin(t * 0.37) * 0.1 * i - s * 0.06 * w, 0);
  J.hips.position.y = J.hips.userData.y + Math.abs(Math.cos(b.step)) * 0.012 * w - 0.008 * w + br * 0.0015 * i;
  let kx = 0.25, ky = 0.9, kz = 0.45; for (const [e, f] of o.lit || []) { const q = f * e.l.intensity / 3.2 * 1.6, L = Math.hypot(num(e.src.x) - p.x, num(e.src.y) - p.z) || 1; kx += (num(e.src.x) - p.x) / L * q; kz += (num(e.src.y) - p.z) / L * q; ky += 0.35 * q; } b.uKey.value.set(kx, ky, kz);
}

/* ---------- v.0552: choosing a made-up figure ----------
   On the GM's crawler sheet (Overview) for now; the crawler wizard, for players, is next. */
function dollPickHTML(t) {
  if (t.kind !== 'crawler') return ''; const f = dollOf(t) || {}, on = !!f.sex, at = (k, v) => `data-act="dollSet" data-id="${t.id}" data-k="${k}" data-v="${v}"`, val = k => num(f[k], DOLL_KEYS.find(q => q[0] === k)[2]);
  const b = (k, v, lab, cur, tip = '') => `<button class="sm ${cur ? 'on' : ''}" ${at(k, v)} title="${tip}">${lab}</button>`, line = (lab, h) => `<div class="row dollRow"><span class="muted small">${lab}</span>${h}</div>`, list = (k, L) => L.map(([, lab], i) => b(k, i, lab, val(k) === i)).join('');
  const dots = (k, L, col) => L.map((q, i) => `<span class="dollDot ${val(k) === i ? 'on' : ''}" role="button" tabindex="0" ${at(k, i)} title="${q[0]}" style="background:rgb(${col(q)})"></span>`).join(''), rgb = q => q.slice(1).join(','), dye = (L, k) => /^(tshirt|hoodie|sweats)$/.test(L[val(k)][0]);
  return `<div style="grid-column:1/-1" class="dollPick"><label>🧍 3D figure</label><div class="row dollRow">${b('sex', '', 'Painted art', !on, 'Their painted figure or portrait')}${b('sex', 'male', 'Man', f.sex === 'male')}${b('sex', 'female', 'Woman', f.sex === 'female')}${on ? b('dice', 1, '🎲 Surprise me', false, 'A random look') : ''}</div>${on ? line('Face', [0, 1, 2, 3, 4, ...(f.sex === 'male' ? [5] : [])].map(i => b('head', i, i === 5 ? '6 🧪' : i + 1, val('head') === i, i === 5 ? 'Test: a real 3D head, with beards and short hair grown on it' : '')).join('')) + line('Skin', dots('skin', DOLL_TONES, q => [214 * q[1], 160 * q[2], 126 * q[3]].map(v => Math.min(255, Math.round(v))).join(','))) + line('Hair', list('hair', DOLL_HAIR)) + line('Beard', list('beard', DOLL_BEARD)) + line('Hair color', dots('hc', DOLL_HC, rgb))
    + line('Top', list('top', DOLL_TOP)) + (dye(DOLL_TOP, 'top') ? line('Top color', dots('tc', DOLL_DYE, rgb)) : '') + line('Pants', list('bottom', DOLL_BOTTOM)) + (dye(DOLL_BOTTOM, 'bottom') ? line('Pants color', dots('bc', DOLL_DYE, rgb)) : '') + line('Shoes', list('shoes', DOLL_SHOES)) : ''}</div>`;
}
act = (orig => function (name, id, el) {
  if (name !== 'dollSet') return orig.apply(this, arguments); const t = tok(id), k = el && el.dataset.k, v = el && el.dataset.v, K = DOLL_KEYS.find(q => q[0] === k); if (IS_PLAYER || !t || t.kind !== 'crawler' || !(K || k === 'sex' || k === 'dice')) return;
  const f = dollOf(t); mutate(() => { if (k === 'sex') { if (/^(male|female)$/.test(v)) t.figure = f ? { ...f, sex: v } : dollNew(v); else if (DOLL_PARTY[v25FigOf(t)]) t.figure = { sex: 'painted' }; else delete t.figure; return; }
    if (!f) return; if (k === 'dice') { const r = n => Math.floor(Math.random() * n), m = f.sex === 'male'; t.figure = { sex: f.sex, ...(f.wear ? { wear: f.wear } : {}), head: r(5), skin: r(DOLL_TONES.length), hair: m ? r(5) : [1, 3, 3, 4, 4, 2][r(6)], beard: m && r(2) ? 1 + r(6) : 0, hc: r(10) ? r(8) : 8 + r(4), top: 1 + r(4), tc: r(DOLL_DYE.length), bottom: 1 + r(4), bc: r(DOLL_DYE.length), shoes: 1 + r(4) }; return; }
    t.figure = { ...f, [k]: Math.min(K[1] - 1, Math.max(0, Math.floor(num(v)))) }; });
})(act);
document.head.insertAdjacentHTML('beforeend', `<style>
  .dollRow { gap: 4px; flex-wrap: wrap; margin-top: 4px; align-items: center } .dollRow > .muted { flex: 0 0 72px }
  .dollDot { width: 22px; height: 22px; border-radius: 50%; border: 2px solid rgba(255,255,255,.25); cursor: pointer; flex: none } .dollDot.on { border-color: #22d3ee; box-shadow: 0 0 6px #22d3ee }
</style>`);
