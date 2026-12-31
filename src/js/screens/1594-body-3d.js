/* ---------- v.0550 (GM: "can we test out a 3d crawler ... use art to wrap it like we have the other objects ... we may use these to
   be able to add armor and stuff to them later") ----------
   One 3D body shared by every crawler, wrapped in that crawler's own art. Tried first on Cody (v.0550); since v.0552 the party are made-up figures (below).
   • The skeleton, cape and cane are in assets/figures/body3d.json (cape, cane and shoes are tubes, each a list of rings); the body
     itself is a real shape since v.0560. All drawn in one go. Joints: hips, chest, head, shoulders, elbows, hands, legs, knees.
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
   shoes }. The clothes wear the GM's drawings; the shapes are v.0560's (below).
   One look = one picture and one shape on the shared skeleton, drawn in one go, and shared by everybody who looks the same. A look's name
   is "@male-" and its numbers in the order of DOLL_KEYS (0 = none / the first), which is also all the players' screens need to be told. */
const DOLL_TONES = [['Light', 1.05, 1.09, 1.13], ['Light-medium', 1, 1, 1], ['Tan', 0.87, 0.78, 0.69], ['Brown', 0.68, 0.56, 0.47], ['Dark brown', 0.49, 0.385, 0.325], ['Deep', 0.4, 0.31, 0.27]];
const DOLL_HAIR = [['', 'Bald'], ['short', 'Short'], ['buzz', 'Buzz cut'], ['long', 'Long'], ['ponytail', 'Ponytail']], DOLL_BEARD = [['', 'None'], ['stubble', 'Stubble'], ['moustache', 'Moustache'], ['goatee', 'Goatee'], ['beard', 'Beard'], ['longbeard', 'Long beard'], ['chops', 'Mutton chops']];
const DOLL_TOP = [['', 'Vest'], ['tshirt', 'T-shirt'], ['hoodie', 'Hoodie'], ['jacket', 'Leather jacket'], ['shirt', 'Plaid shirt'], ['hawaiian', 'Hawaiian shirt']], DOLL_BOTTOM = [['', 'Underwear'], ['jeans', 'Jeans'], ['cargos', 'Cargo pants'], ['sweats', 'Sweatpants'], ['shorts', 'Cargo shorts']], DOLL_SHOES = [['', 'Barefoot'], ['sneakers', 'Sneakers'], ['hikers', 'Hiking boots'], ['boots', 'Combat boots'], ['dress', 'Dress shoes']];
const DOLL_HC = [['Black', 38, 34, 36], ['Dark brown', 78, 52, 36], ['Brown', 122, 82, 52], ['Auburn', 132, 58, 34], ['Ginger', 196, 98, 42], ['Blond', 224, 184, 112], ['Grey', 160, 160, 162], ['White', 236, 234, 230], ['Blue', 52, 104, 214], ['Green', 58, 158, 82], ['Pink', 232, 98, 168], ['Purple', 132, 72, 198]];
const DOLL_DYE = [['Grey', 190, 190, 190], ['Black', 52, 52, 56], ['White', 240, 240, 238], ['Red', 176, 44, 44], ['Orange', 216, 116, 40], ['Olive', 104, 110, 62], ['Green', 48, 124, 76], ['Blue', 50, 92, 172], ['Purple', 112, 66, 156]];
const DOLL_KEYS = [['head', 6, 0], ['skin', DOLL_TONES.length, 1], ['hair', 5, 1], ['beard', 7, 0], ['hc', DOLL_HC.length, 2], ['top', 6, 1], ['tc', DOLL_DYE.length, 0], ['bottom', 5, 1], ['bc', DOLL_DYE.length, 0], ['shoes', 5, 1]], DOLL = {}; // [field, how many, what a new figure starts with]
const DOLL_WEAR = ['cape', 'redcape', 'greencape', 'cane'], DOLL_CAPE = { redcape: ['', 150, 30, 38], greencape: ['', 58, 98, 52] }; // worn or held over the clothes
/* v.0552 (GM: "lets just lose the cody model and use the new models for his character, we will do the same for the other crawlers"): the party in the new
   parts, as near to each one's painted figure as the wardrobe gets so far (no hats, guns, bow or shield yet). A look chosen on their sheet goes first, and
   Painted art there brings the painting back. */
const DOLL_PARTY = {
  cody: { sex: 'male', head: 5, skin: 1, hair: 1, beard: 4, hc: 2, top: 1, tc: 1, bottom: 1, bc: 0, shoes: 1, wear: ['cape', 'cane'] },
  alyssa: { sex: 'female', head: 1, skin: 1, hair: 3, beard: 0, hc: 3, top: 1, tc: 5, bottom: 3, bc: 1, shoes: 1, wear: ['redcape'] },
  frank: { sex: 'male', head: 2, skin: 2, hair: 1, beard: 0, hc: 0, top: 5, tc: 0, bottom: 4, bc: 0, shoes: 2 },
  david: { sex: 'male', head: 3, skin: 1, hair: 1, beard: 1, hc: 2, top: 4, tc: 0, bottom: 3, bc: 0, shoes: 4 },
  donny: { sex: 'male', head: 1, skin: 1, hair: 1, beard: 1, hc: 5, top: 2, tc: 5, bottom: 2, bc: 0, shoes: 2, wear: ['greencape'] } };
/* v.0555 (GM: a cape slot): the Cape slot decides whether a figure wears a cape. The party keep their own colours; anyone else's goes by the item. v.0556 (GM: "if you
   remove them they remove from the model"): no exceptions, an empty bag means no cape too. */
const dollCape = (t, f) => { const own = (f.wear || []).find(w => /cape/.test(w)), it = t.equip && t.equip.cape && itemOf(t, t.equip.cape); if (!it || it.broken) return null; return own || ((DOLL_PARTY[v25FigOf(t)] || {}).wear || []).find(w => /cape/.test(w)) || ['cape', 'redcape', 'greencape'][[...String(it.name)].reduce((n, c) => n + c.charCodeAt(0), 0) % 3]; };
const dollOf = t => { if (!t || t.kind !== 'crawler') return null; const f = t.figure || DOLL_PARTY[v25FigOf(t)]; if (!f || !/^(male|female)$/.test(f.sex)) return null; const c = dollCape(t, f); const ar = armorLook(t); return { ...f, wear: [...(c ? [c] : []), ...(ar ? [ar] : []), ...gearLook(t)] }; };
const dollName = f => f && /^(male|female)$/.test(f.sex) ? `@${f.sex}-` + DOLL_KEYS.map(([k, n, d]) => Math.min((k === 'head' && f.sex === 'female' ? 5 : n) - 1, Math.max(0, Math.floor(num(f[k], d))))).join('-') + DOLL_WEAR.filter(w => (f.wear || []).includes(w)).map(w => '+' + w).join('') + (f.wear || []).filter(w => ARMOR_RE.test(w) || GEAR_RE.test(w)).slice(0, 4).map(w => '+' + w).join('') : null;
const dollNew = sex => Object.assign({ sex }, Object.fromEntries(DOLL_KEYS.map(([k, , d]) => [k, d])), sex === 'female' ? { hair: 3 } : {});
const dollFiles = {}, dollJSON = u => dollFiles[u] || (dollFiles[u] = fetch(dollURL('assets/bodies/' + u)).then(r => { if (!r.ok) throw new Error(u); return r.json(); })), dollPic = u => dollFiles[u] || (dollFiles[u] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(u)); i.src = dollURL('assets/bodies/' + u); }));
/* ---------- v.0560 (GM: "can you basically wire up the body top to bottom … mostly seamless"; "lets scrap the old hair models … the ones we arent using anymore") ----------
   Everybody stands on one real body now (MakeHuman, public domain; tools/mh_fit.py): head, neck, chest, arms, hands, legs and feet are cut from the same mesh, so they meet exactly,
   and clothes are that mesh pushed outward, still wearing the GM's drawings. Hair and beards are kept as distances from a grid every head carries, so one style fits all of them (long hair too since v.0561, GM: "its showing thru a bit of the scalp"; it hangs from ear height and stops at the shoulders).
   Gone with it: the stitched front-and-side heads, the drawn hair and beards, and the body made of separate tubes. Only the cape, cane and shoes are still tubes.
   What's covered isn't built: skin under hair, a shirt, trousers or shoes (GM: "hide the hidden parts … to reduce the load on the pc"). */
function dollLoad(n) { // fetches the pieces once, then puts the picture and the parts together
  if (DOLL[n]) return DOLL[n].parts ? DOLL[n] : null;
  const old = Object.keys(DOLL); if (old.length > 16) { const used = new Set([...V25.toks.values()].map(o => o.bodyName)); for (const k of old) if (!used.has(k) && DOLL[k].tex) { DOLL[k].tex.dispose(); if (V25.bodyGeo && V25.bodyGeo[k]) { V25.bodyGeo[k].dispose(); delete V25.bodyGeo[k]; } delete DOLL[k]; } } // trying things on leaves old looks behind
  const D = DOLL[n] = {}, [look, ...wear] = n.slice(1).split('+'), [sex, ...v] = look.split('-'), F = Object.fromEntries(DOLL_KEYS.map(([k], i) => [k, +v[i]])), name = (L, k) => L[F[k]][0], both = u => u ? Promise.all([dollJSON(u + '.json'), dollPic(u + '.webp')]) : null, AR = armorWorn(wear), GR = gearHeld(wear), tn = AR.torso && AR.arms ? '' : name(DOLL_TOP, 'top'), bn = AR.legs ? '' : name(DOLL_BOTTOM, 'bottom'), sn = AR.feet ? '' : name(DOLL_SHOES, 'shoes'), hn = /cloth|mail/.test(AR.head) ? '' : name(DOLL_HAIR, 'hair'), rn = name(DOLL_BEARD, 'beard'), hairOf = u => !u ? null : GAME && !/buzz|stubble|moustache/.test(u) ? Promise.all([dollJSON(`game/hair-${u}.json`), dollPic(`hair/${u}.webp`)]) : both('hair/' + u) /* v.0638: with locks */, cloth = u => u && Promise.all([dollJSON(`clothes/${sex}-${u === 'hawaiian' ? 'shirt' : u}.json`), dollPic(`${GAME && u !== 'hawaiian' ? 'game' : 'clothes'}/${u}.webp`)]);
  Promise.all([both(sex + '/body'), both(`heads/${sex}-${F.head}`), dollPic('heads/eye.webp'), hairOf(hn), hairOf(rn), hn === 'ponytail' ? dollPic('hair/tail.webp') : null, cloth(tn), cloth(bn), sn ? dollPic(`${GAME ? 'game' : 'clothes'}/${sn}.webp`) : null, dollJSON('clothes/clothes.json'), wear.some(w => DOLL_WEAR.includes(w)) ? dollPic('../figures/cody/body.webp') : null, armorLoad(sex, AR), gearLoad(GR)]).then(([[body, bi], [head, hi], eye, hair, beard, tail, top, bottom, shoes, C, extra, armor, gear]) => { C.hawaiian = C.shirt; // the same shirt with another picture
   
    const T = V25.T, c = document.createElement('canvas'); c.width = 1024; c.height = armor && GAME ? 3328 : armor || gear ? 3072 : 2048; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bi, 0, 0); g.drawImage(hi, 0, 0, 640, 320);
    const [, tr, tg, tb] = DOLL_TONES[F.skin]; if (tr !== 1) { const px = g.getImageData(0, 0, 1024, 1024), d = px.data; for (let i = 0; i < d.length; i += 4) { const k = Math.min(1, Math.max(0, (d[i] - d[i + 2] - 14) / 22)); if (k) { d[i] *= 1 + (tr - 1) * k; d[i + 1] *= 1 + (tg - 1) * k; d[i + 2] *= 1 + (tb - 1) * k; } } g.putImageData(px, 0, 0); } /* skin is warm, the undershirt and trunks are grey */ g.drawImage(eye, 640, 0, 64, 64);
    const dye = (im, w, h, col, mid) => { const m = document.createElement('canvas'); m.width = w; m.height = h; const q = m.getContext('2d'); q.drawImage(im, 0, 0, w, h); if (col) { const px = q.getImageData(0, 0, w, h), d = px.data; for (let i = 0; i < d.length; i += 4) { const l = d[i] / mid; for (let j = 0; j < 3; j++) { const a = col[j + 1] * l; d[i + j] = l > 1 ? a + (255 - a) * Math.min(1, (l - 1) * 0.35) : a; } } q.putImageData(px, 0, 0); } return m; }, hc = DOLL_HC[F.hc];
    for (const q of [hair, beard]) if (q && q[0].paint) g.drawImage(dye(q[1], 640, 320, hc, 95), 0, 0); /* a buzz cut or stubble is paint on the skin: no shape to build */ else if (q && !('ears' in q[0])) { const m = document.createElement('canvas'); m.width = 640; m.height = 320; const h = m.getContext('2d'); h.filter = 'blur(5px) brightness(0.3)'; h.drawImage(q[1], 0, 0, 640, 320); g.globalAlpha = 0.5; g.drawImage(m, 0, 0); g.globalAlpha = 1; } /* hair darkens the skin along its edge */
    const grown = q => q && !q[0].paint; if (grown(hair)) g.drawImage(dye(hair[1], 640, 320, hc, 165), 0, 1024); if (tail) g.drawImage(dye(tail, 128, 320, hc, 165), 640, 1024); if (grown(beard)) g.drawImage(dye(beard[1], 640, 256, hc, 160), 0, 1344);
    if (top) g.drawImage(dye(top[1], top[1].width, top[1].height, C[tn].tint && F.tc ? DOLL_DYE[F.tc] : null, 185), 0, 1600); if (bottom) g.drawImage(dye(bottom[1], bottom[1].width, bottom[1].height, C[bn].tint && F.bc ? DOLL_DYE[F.bc] : null, 195), 0, 1856); if (shoes) g.drawImage(shoes, 768, 1024);
    const parts = {}, put = (k, m) => { parts[k] = { kind: 'mesh', mesh: m }; }, some = (m, keep) => ({ ...m, i: m.i.filter((_, i) => keep((i / 3) | 0)) }); // keep only some of a mesh's triangles
    const cover = [hair, beard].filter(q => grown(q) && q[0].cover).map(q => q[0].cover), hid = i => { const u = (head.head.v[i * 8 + 6] / 640 - 0.07) / 0.86, w = head.head.v[i * 8 + 7] / 320, x = Math.min(39, Math.max(0, Math.floor(u * 40))), y = Math.min(33, Math.max(0, Math.floor((w - 0.004) / 0.992 * 34))); return cover.some(q => q[y * 40 + x] === '1'); }; put('head', cover.length ? some(head.head, t => !(hid(head.head.i[t * 3]) && hid(head.head.i[t * 3 + 1]) && hid(head.head.i[t * 3 + 2]))) : head.head); put('eyes', head.eyes);
    if (top || AR.torso) { const V = head.head.v; parts.head.mesh = some(parts.head.mesh, (I => t => !I.slice(t * 3, t * 3 + 3).every(i => Math.abs(V[i * 8]) > 0.062 && V[i * 8 + 1] < 0.805))(parts.head.mesh.i)); } /* v.0561: the head's piece reaches the tops of the shoulders, which poked through a man's T-shirt */
    for (const [k, q] of [['hair', hair], ['beard', beard]]) if (grown(q)) put(k, k === 'hair' && AR.head ? armorHair(dollGrow(q[0], head.grid, 1)) : dollGrow(q[0], head.grid)); if (AR.torso && parts.hair) { const v = parts.hair.mesh.v; for (let i = 0; i < v.length; i += 8) if (v[i + 2] < 0.03) { const k = dollMix(0, 0.013, (0.87 - v[i + 1]) / 0.06), r = Math.hypot(v[i], v[i + 2]) || 1; v[i] *= 1 + k / r; v[i + 2] *= 1 + k / r; } } /* long hair hangs outside a collar */
    const cane = wear.includes('cane'), long = AR.legs || bottom && C[bn].hem < 0.06; put('torso', some(body.torso, t => top || AR.torso ? body.torso.n[t] < 0.078 : !(bottom || AR.legs) || body.torso.q[t] > 0.435));
    for (const s of ['L', 'R']) { const a = body['arm' + s], l = body['leg' + s]; put('arm' + s, AR.arms ? some(a, t => a.q[t] > 0.94) : top ? some(a, t => a.q[t] > C[tn].f * 0.97 - 0.03) : a); if (!(long && (shoes || AR.feet))) put('leg' + s, some(l, t => (!(bottom || AR.legs) || l.q[t] < (AR.legs ? 0.055 : C[bn].hem) + 0.02) && !(AR.feet && l.q[t] < 0.08))); if (!shoes && !AR.feet) put('foot' + s, body['foot' + s]); else if (shoes && !long) { const f = body['foot' + s]; put('foot' + s, { ...f, i: f.i.filter((_, n) => { const t = n - n % 3; return [0, 1, 2].every(q => f.v[f.i[t + q] * 8 + 1] > 0.05); }) }); } /* v.0566: the ankle goes on down into a shoe, or a low one showed a gap above its tongue */ put('hand' + s, s === 'R' && (cane || GR.R) ? body.fistR : s === 'L' && (GR.L || GAME && BODY_GRIP[GR.R] != null) /* v.0643 (1625) */ ? gearMirror(body.fistR) : body['hand' + s]); }
    if (top) for (const k in top[0]) if (!(k === 'top' ? AR.torso : AR.arms)) put(k, top[0][k]); if (bottom) for (const k in bottom[0]) put(k, bottom[0][k]); if (shoes) dollShoes(parts, body.foot, C[sn], long); if (armor) armorPut(g, put, parts, armor, AR, some); if (gear) gearPut(g, put, body, head, sex, gear, GR, { cape: wear.some(w => /cape/.test(w)), thick: AR.torso ? 0.011 : /hoodie|jacket/.test(tn) ? 0.007 : 0 });
    if (extra) { const own = V25.bodySpec.parts, add = (k, x, y, w, h, q = {}) => { const [a, b, cw, ch] = own[k].cell; g.drawImage(extra, a, b, cw, ch, x, y, w, h); parts[k] = { ...own[k], ...q, cell: [x, y, w, h] }; }; const cp = wear.find(w => /cape/.test(w)); if (cp) { add('cape', 640, 1344, 384, 256, AR.torso ? { rings: own.cape.rings.map(q => [q[0], q[1] + (q[1] > 0.7 ? 0.012 : 0), q[2] - 0.006, q[3] + 0.018, q[4] + 0.018, ...q.slice(5)]) } : {}); if (DOLL_CAPE[cp]) { const px = g.getImageData(640, 1344, 384, 256), d = px.data, q = DOLL_CAPE[cp]; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3 / 72; for (let k = 0; k < 3; k++) d[i + k] = q[k + 1] * l; } g.putImageData(px, 640, 1344); } } if (cane) add('cane', 896, 1600, 64, 208, { off: body.grip }); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = v25Aniso(); D.tex = tex; D.size = 1024; D.high = c.height; D.wear = wear; D.grip = body.grip; D.both = GAME && !GR.L ? BODY_GRIP[GR.R] : null; D.hold = { R: cane ? 'cane' : GR.R && gear[0].held[GR.R].hold, L: GR.L && gear[0].held[GR.L].hold }; D.parts = parts; V25.dirty = true;
  }).catch(e => console.warn('3D figure', n, e)); return null;
}
// A ring: [x, y, z, half width, half depth, bone, bone, share of the 2nd, –, nose, how far down its picture]
const dollAt = (R, y) => { let i = 0; const up = R[R.length - 1][1] > R[0][1]; while (i < R.length - 2 && (up ? R[i + 1][1] < y : R[i + 1][1] > y)) i++; const a = R[i], b = R[i + 1], t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1))), m = k => num(a[k]) + (num(b[k]) - num(a[k])) * t; return { x: m(0), z: m(2), rx: m(3), rz: m(4), nose: m(9) }; };
const dollMix = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
function dollGrow(q, grid, helm) { // a hairstyle or beard on this head: each corner is a point of the head's grid and a step away from it
  const n = q.v.length / 6, v = new Array(n * 8), N = new Float64Array(n * 3), same = {}, key = []; for (let i = 0; i < n; i++) { const a = i * 6, b = i * 8, k = q.v[a] * 3; for (let j = 0; j < 3; j++) v[b + j] = grid[k + j] + q.v[a + 1 + j]; if (helm) { const f = dollMix(1, 0.3, (v[b + 1] - 0.82) / 0.05); for (const j of [0, 1, 2]) if (j !== 1 || q.v[a + 2] > -0.02) v[b + j] = grid[k + j] + q.v[a + 1 + j] * f; } /* flattened under a helmet */ v[b + 6] = q.v[a + 4]; v[b + 7] = q.v[a + 5]; const s = [v[b], v[b + 1], v[b + 2]].map(x => Math.round(x * 2500)).join(); key[i] = same[s] ?? (same[s] = i); }
  for (let t = 0; t < q.i.length; t += 3) { const [a, b, c] = [q.i[t] * 8, q.i[t + 1] * 8, q.i[t + 2] * 8], x1 = v[b] - v[a], y1 = v[b + 1] - v[a + 1], z1 = v[b + 2] - v[a + 2], x2 = v[c] - v[a], y2 = v[c + 1] - v[a + 1], z2 = v[c + 2] - v[a + 2], m = [y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2]; for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) N[key[q.i[t + k]] * 3 + j] += m[j]; }
  for (let i = 0; i < n; i++) { const k = key[i] * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; for (let j = 0; j < 3; j++) v[i * 8 + 3 + j] = N[k + j] / l; } return { v, i: q.i };
}
function dollShoes(P, foot, c, under) { // a shoe takes the foot's place, as long and as high as it was drawn (under long trousers a boot's top stays inside)
  const W = [[0, 0.008], [0.05, 0.024], [0.2, 0.034], [0.45, 0.037], [0.75, 0.044], [0.9, 0.039], [1, 0.012]], w = t => { let i = 0; while (i < W.length - 2 && W[i + 1][0] < t) i++; return dollMix(W[i][1], W[i + 1][1], (t - W[i][0]) / (W[i + 1][0] - W[i][0])); };
  for (const s of ['L', 'R']) { const sg = s === 'L' ? 1 : -1, x0 = foot[0] * sg, z0 = foot[1] - 0.008; P['shoe' + s] = { kind: 'fwd', box: 1, bone: 'shin' + s, cell: [768, 1024, 256, 128], seg: 16, rings: c.rings.map(([t, lo, h1]) => [t, lo, under ? Math.min(h1, 0.07) : h1]).map(([t, lo, hi]) => [x0 + sg * 0.02 * Math.max(0, t - 0.3) / 0.7, (lo + hi) / 2, z0 + t * c.len, w(t), (hi - lo) / 2, 'shin' + s, 'shin' + s, 0, 0, 0, t]) };
    const R = P['shoe' + s].rings, shut = (r, dz) => { const q = r.slice(); q[2] += dz; q[3] = 0; return q; }; R.unshift(shut(R[0], -0.003)); R.push(shut(R[R.length - 1], 0.004)); // v.0566 (GM: "the shoes all have a hole in the front you can see into them"): the toe and heel were open ends; they close to a seam now
  }
}
const v25BodyDef = n => ({ ...DOLL[n], alpha: 0.12 });
function v25BodyOf(t) { // whose wrap this token stands in, or null for its painted figure or card
    if (!V25.bodySpec || !(num(t.swarm, 1) <= 1)) return null; const f = v25Opt('crowd') ? DOLL_PARTY.cody : v25Opt('body') ? dollOf(t) : null, n = f && dollName(f); return n && dollLoad(n) ? n : null;
}
function v25BodyGeo(name) { // the body and what it wears as one shape, shared by everyone who looks like this
  const T = V25.T, S = V25.bodySpec, W = v25BodyDef(name), K = V25.bodyGeo || (V25.bodyGeo = {}); if (K[name]) return K[name];
  const B = Object.keys(S.bones), P = [], U = [], I = [], SI = [], SW = [], seams = [], own = [], hand = S.bones.handR[1], wear = W.wear, up = new T.Vector3(0, 1, 0), spans = []; /* which corners belong to which part (1632) */
  for (const [pn, q] of Object.entries(W.parts)) { spans.push([pn, P.length / 3]);
    if (q.kind === 'mesh') { // a real shape: its own normals, places in the picture (in pixels) and bones; hair and eyes just follow the head
      const { v, w, i: I2 } = q.mesh, at = {}, sp = B.indexOf('spine'), hd = B.indexOf('head'); for (const i of I2) { if (at[i] == null) { at[i] = P.length / 3; const k = i * 8; P.push(v[k], v[k + 1], v[k + 2]); own.push(at[i], v[k + 3], v[k + 4], v[k + 5]); U.push(v[k + 6] / W.size, 1 - v[k + 7] / W.high); if (w) { const m = i * 6; SI.push(w[m], w[m + 2], w[m + 4], 0); SW.push(w[m + 1] / 100, w[m + 3] / 100, w[m + 5] / 100, 0); } else { const t = dollMix(0, 1, (v[k + 1] - 0.762) / 0.035); SI.push(sp, hd, 0, 0); SW.push(1 - t, t, 0, 0); } } I.push(at[i]); } continue; }
    const R = q.rings, n = R.length, cape = q.kind === 'cape', seg = q.seg ? q.seg : /cane|thumb/.test(pn) ? 8 : cape ? 28 : pn === 'head' || pn === 'torso' ? 20 : 12, [cx, cy, cw, ch] = q.cell, off = q.off || (q.bone === 'handR' ? hand : [0, 0, 0]), start = P.length / 3;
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
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 0.75); g.userData.shared = true; g.userData.spans = spans; if (GAME) figShade(g, W); /* v.0638 (1632) */ return (K[name] = g);
}
function v25BodyMat(tex, alpha, uKey) { // a figure's skin: its picture, shaded by whichever way its light comes from (v.0631: the game's 3D Mobs wear it too, 1626)
  const T = V25.T;
  const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, alphaTest: alpha, forceSinglePass: true /* v.0641: a solid figure is drawn once, not its back and then its front; one you can see through still is (v25Tokens) */ });
  mat.customProgramCacheKey = () => 'v25body'; mat.onBeforeCompile = sh => { sh.uniforms.uKey = uKey;
    sh.vertexShader = 'varying vec3 vBN;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n  vBN = mat3(modelMatrix) * objectNormal;');
    sh.fragmentShader = 'varying vec3 vBN;\nuniform vec3 uKey;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 bn = normalize(vBN) * (gl_FrontFacing ? 1.0 : -1.0); float bk = dot(bn, normalize(uKey)) * 0.5 + 0.5;
      diffuseColor.rgb *= (0.56 + 0.5 * bk * bk + 0.08 * bn.y) * (gl_FrontFacing ? 1.0 : 0.6); // the inside of a cloak is darker`); };
  return mat;
}
function v25BodyMake(name, sz) {
  const T = V25.T, S = V25.bodySpec, uKey = { value: new T.Vector3(0.3, 0.8, 0.5) }, bones = {}, list = [];
  for (const [n, [par, at]] of Object.entries(S.bones)) { const b = bones[n] = new T.Bone(); b.name = n; const o = par ? S.bones[par][1] : [0, 0, 0]; b.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); b.userData.y = b.position.y; if (par) bones[par].add(b); list.push(b); }
  const m = new T.SkinnedMesh(v25BodyGeo(name), (GAME ? figMat : v25BodyMat)(DOLL[name].tex, v25BodyDef(name).alpha || 0, uKey, DOLL[name])); m.add(bones.hips); m.updateMatrixWorld(true); m.bind(new T.Skeleton(list)); m.frustumCulled = false; m.scale.setScalar(V25_FIG_H * sz * (GAME ? 1.04 : 1)); if (GAME) bones.head.scale.setScalar(.88); /* v.0638: a little less head */ m.position.y = V25_FOOT;
  const box = V25.bodyBox || (V25.bodyBox = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 1, 10).translate(0, 0.5, 0), new T.MeshBasicMaterial())); m.raycast = (ray, hits) => { const h = []; box.matrixWorld.copy(m.matrixWorld); T.Mesh.prototype.raycast.call(box, ray, h); h.forEach(x => { x.object = m; hits.push(x); }); }; // clicks test a simple post, not every triangle
  return { m, bones, uKey, walk: 0, step: 0, turn: null, seed: Math.random() * 9, x: null, z: null };
}
function v25BodyPose(o, p, dt) { // facing, walking, breathing
  if (o.body.beast) return beastPose(o, p, dt); // v.0631: a 3D Mob (1626)
  const b = o.body, J = b.bones, now = performance.now() / 1000, want = Math.PI / 2 - (o.face == null ? Math.PI / 2 : o.face);
  if (b.turn == null) b.turn = want; const d = Math.atan2(Math.sin(want - b.turn), Math.cos(want - b.turn)); const turned = Math.abs(d) > 0.004 ? d * Math.min(1, dt * (GAME ? 9 : 12)) : 0; if (turned) { b.turn += turned; V25.dirty = true; } b.m.rotation.y = b.turn;
  const went = b.x == null ? 0 : Math.hypot(p.x - b.x, p.z - b.z); b.x = p.x; b.z = p.z; b.step += Math.min(went, 0.3) * 5.2; const on = went > 0.0005 ? 1 : 0; if (GAME) bodyGait(b, went, dt); /* v.0648 (1634) */ else if (Math.abs(on - b.walk) > 0.01) { b.walk += (on - b.walk) * Math.min(1, dt * 9); V25.dirty = true; } else b.walk = on;
  const w = b.walk, s = Math.sin(b.step), t = now + b.seed, br = Math.sin(t * 1.7), i = 1 - w, H = v25BodyDef(o.bodyName).hold || {}, holds = H.R === 'cane';
  J.legL.rotation.x = -s * 0.55 * w; J.legR.rotation.x = s * 0.55 * w; J.shinL.rotation.x = Math.max(0, Math.sin(b.step + 2.2)) * 0.8 * w; J.shinR.rotation.x = Math.max(0, Math.sin(b.step + 2.2 + Math.PI)) * 0.8 * w;
  J.armL.rotation.set(s * 0.5 * w - 0.05, 0, -0.17 + br * 0.012 * i); J.foreL.rotation.set(-0.22 - 0.25 * w, 0, -0.1);
  J.armR.rotation.set((holds ? -0.18 : -0.05) - s * 0.42 * w, 0, 0.17 - br * 0.012 * i); J.foreR.rotation.set((holds ? -0.75 : -0.22) - 0.15 * w, 0, 0.1);
  J.handR.rotation.set(holds ? 0.93 + s * 0.42 * w * 0.7 : 0, 0, holds ? -0.27 : 0); // the cane stays upright
  gearPose(J, H, s, w, br * i);
  J.spine.rotation.set(0.03 * w + br * 0.008 * i, s * 0.08 * w, Math.sin(t * 0.6) * 0.012 * i); J.head.rotation.set(-0.02 * w - br * 0.006 * i, Math.sin(t * 0.37) * 0.1 * i - s * 0.06 * w, 0);
  J.hips.position.y = J.hips.userData.y + Math.abs(Math.cos(b.step)) * 0.012 * w - 0.008 * w + br * 0.0015 * i;
  bodyCrouch(b, o.low ? 1 : 0, s, w, dt); if (GAME) bodyStance(b, o.ready ? 1 : 0, H, w, dt, o.bodyName); /* v.0630 (1625) */ if (GAME) bodyMove(b, w, turned, dt); if (b.swing) bodySwing(b); if (GAME) bodyGrip(b, o.bodyName);
  let kx = 0.25, ky = 0.9, kz = 0.45; for (const [e, f] of o.lit || []) { const q = f * e.l.intensity / 3.2 * 1.6, L = Math.hypot(num(e.src.x) - p.x, num(e.src.y) - p.z) || 1; kx += (num(e.src.x) - p.x) / L * q; kz += (num(e.src.y) - p.z) / L * q; ky += 0.35 * q; } b.uKey.value.set(kx, ky, kz);
}

/* ---------- v.0581 (GM: "a sneaking animation where the characters kneel down and low walk") ----------
   Laid over whatever pose the figure is in: standing still it goes down on one knee, moving it walks low on bent legs, leaning forward. The hips sink by exactly as much as the legs fold (thigh and shin are
   both 0.185 of the figure's height), so a foot or the knee is always on the floor. Eases in and out. The game sets o.low (1612); the table app doesn't. Look only. */
function bodyCrouch(b, to, s, w, dt) {
  if (b.low == null) b.low = to; if (Math.abs(to - b.low) > 0.004) { b.low += (to - b.low) * Math.min(1, dt * 8); V25.dirty = true; } else b.low = to; const c = b.low, J = b.bones; if (!c) return;
  const mix = (x, y, k) => x + (y - x) * k, lift = q => Math.max(0, Math.sin(b.step + 2.2 + q)) * 0.55, B = 0.185, need = [];
  for (const [k, kneel, sg, q] of [['L', [-1.5, 1.5], -1, 0], ['R', [0.12, 1.62], 1, Math.PI]]) { const th = J['leg' + k].rotation, sh = J['shin' + k].rotation; th.x = mix(th.x, mix(kneel[0], -0.8 + sg * s * 0.42, w), c); sh.x = mix(sh.x, mix(kneel[1], 1.3 + lift(q), w), c); const f = Math.cos(th.x + sh.x); need.push(B * Math.cos(th.x) + B * f + 0.04 * Math.max(0, f), B * Math.cos(th.x) + 0.04); }
  J.hips.position.y -= (0.41 - Math.max(...need)) * c; J.spine.rotation.x += 0.36 * c; J.head.rotation.x -= 0.28 * c; J.armL.rotation.x -= 0.2 * c; J.armR.rotation.x -= 0.2 * c;
}

/* ---------- v.0590 (GM: "add a swing animation for the sword and a double swing for the dagger") ----------
   Laid over the figure's pose like the crouch. A swing is a list of cuts, one hand each: { hand, at (ms it starts), hit (ms the blade lands), end, twist (how far the body turns into it) }. In a cut the forearm goes up with the blade
   back over the shoulder, comes down through the target, follows through across the body and settles. A new weapon is one more line. The game says when (b.swing = { k, t }, 1610); the table app doesn't. Look only. */
/* v.0591 (GM: "make cleave do a horizontal slice instead and also when the weapons swing can you add a silver swoosh"): `cut` picks the arm's path (BODY_CUTS): 'over' = over the shoulder and down, 'flat' = straight out to the side
   and across at shoulder height. The swoosh is the blade's own path over the last BODY_TRAIL ms: the pose is worked out again for a row of moments just gone and a ribbon laid through them, so it's smooth however slow the screen, and fits
   whatever is in the hand (the tip is the point of the held thing farthest from the fist). White along the tip, silver behind it, gone at the grip. */
const BODY_SWINGS = { sword: [{ hand: 'R', cut: 'over', at: 0, hit: 260, thru: 110, end: 700, twist: .55 }], wide: [{ hand: 'R', cut: 'flat', at: 0, hit: 270, thru: 150, end: 820, twist: .95 }], daggers: [{ hand: 'R', cut: 'over', at: 0, hit: 240, thru: 110, end: 560, twist: .5 }, { hand: 'L', cut: 'over', at: 210, hit: 470, thru: 110, end: 820, twist: .5 }] };
const BODY_CUTS = { over: { up: [-2.2, .25, -.9, 1.2], hit: [-.85, -.12, -.25, 2.45], past: [-.45, -.5, -.35, 2.3] }, flat: { up: [-1.42, -1.3, -.15, 3.2], hit: [-1.45, 0, -.12, 3.2], past: [-1.42, 1.05, -.2, 3.25] } }; // upper arm forward and across, elbow, wrist
const BODY_TRAIL = 150, BODY_TRAIL_N = 28;
function bodyCut(c, ms, rest) { // where that arm is at a moment of the cut, and how far the body is turned into it
  const K = BODY_CUTS[c.cut], t1 = c.at + (c.hit - c.at) * .5, t3 = c.hit + c.thru, q = (from, to) => Math.max(0, Math.min(1, (ms - from) / (to - from))), soft = k => k * k * (3 - 2 * k), mix = (A, B, k) => A.map((v, i) => B[i] == null ? v : v + (B[i] - v) * k);
  if (K.up.length < 4) K.up[3] = K.hit[3] = K.past[3] = null; if (K.up[3] == null) rest = [...rest]; const wrist = rest[3], fix = p => { if (p[3] == null) p[3] = wrist; return p; };
  if (ms < t1) { const k = soft(q(c.at, t1)); return [mix(rest, K.up, k), k]; } if (ms < c.hit) { const k = q(t1, c.hit) ** 1.5; return [fix(mix(K.up, K.hit, k)), 1 - 1.7 * k]; }
  if (ms < t3) { const k = q(c.hit, t3), e = 1 - (1 - k) ** 1.6; return [fix(mix(K.hit, K.past, e)), -.7 - .3 * e]; } const k = soft(q(t3, c.end)); return [mix(fix([...K.past]), rest, k), -(1 - k)];
}
function bodyTip(b, hand) { // the held thing's far end, from the hand's own joint
  const geo = b.m.geometry, K = geo.userData.tips || (geo.userData.tips = {}); if (K[hand]) return K[hand]; const at = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, h = V25.bodySpec.bones['hand' + hand][1], n = Object.keys(V25.bodySpec.bones).indexOf('hand' + hand); let best = [0, 0, 0], d = 0;
  for (let i = 0; i < at.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === n) w += sw.getComponent(i, k); if (w < .9) continue; const p = [at.getX(i) - h[0], at.getY(i) - h[1], at.getZ(i) - h[2]], l = Math.hypot(...p); if (l > d) { d = l; best = p; } } return (K[hand] = new V25.T.Vector3(...best));
}
function bodySwing(b) {
  const L = BODY_SWINGS[b.swing.k], ms = performance.now() - b.swing.t, J = b.bones, sp = J.spine.rotation, hd = J.head.rotation, trails = b.trails || (b.trails = {}); V25.dirty = true; if (!L || ms > Math.max(...L.map(c => c.end))) { b.swing = null; for (const k in trails) trails[k].visible = false; return; }
  const base = [sp.x, sp.y, hd.y], rests = L.map(c => { const sg = c.hand === 'R' ? 1 : -1, up = BODY_CUTS[c.cut].up[3]; let x = J['hand' + c.hand].rotation.x; if (up) while (x < up - Math.PI) x += 2 * Math.PI; return [J['arm' + c.hand].rotation.x, sg * J['arm' + c.hand].rotation.z, J['fore' + c.hand].rotation.x, x]; }),
    side = L.map(c => [J['fore' + c.hand].rotation.z, J['hand' + c.hand].rotation.y, J['hand' + c.hand].rotation.z]), stood = [J.hips.position.y, J.hips.position.z, J.hips.rotation.y, ...['R', 'L'].flatMap(k => [J['leg' + k].rotation.x, J['shin' + k].rotation.x])]; // v.0630: a swing can start from a stance (1625)
  const pose = t => { let turn = 0, lean = 0; L.forEach((c, i) => { if (c.leg || t < c.at || t > c.end) return; const sg = c.hand === 'R' ? 1 : -1, [p, body] = bodyCut(c, t, rests[i]); J['arm' + c.hand].rotation.set(p[0], 0, sg * p[1]); J['fore' + c.hand].rotation.x = p[2]; J['hand' + c.hand].rotation.x = p[3];
      if (b.ready) { const t1 = c.at + (c.hit - c.at) * .5, t3 = c.hit + c.thru, e = Math.min(1, Math.max(0, t < t3 ? (t - c.at) / (t1 - c.at) : 1 - (t - t3) / (c.end - t3))), q = side[i], F = J['fore' + c.hand].rotation, h = J['hand' + c.hand].rotation; F.z = q[0] + ((c.line ? 0 : sg * .1) - q[0]) * e; h.y = q[1] * (1 - e); h.z = q[2] + ((c.line || c.bare ? 0 : -sg * .27) - q[2]) * e; if (c.cut === 'flat') lean -= base[0] * e; /* a level cut needs a straight back */ }
      if (c.lunge) bodyLunge(J, stood, Math.max(0, -body) * c.lunge); turn -= sg * body * c.twist; if (c.twist) lean += Math.max(0, -body) * .16; });
    sp.x = base[0] + lean; sp.y = base[1] + turn; hd.y = base[2] - turn * .8;
    L.forEach((c, i) => { if (c.line && t >= c.at && t <= c.end) { const k = Math.min(1, Math.max(0, -bodyCut(c, t, rests[i])[1] / .7)); J['arm' + c.hand].rotation.z -= (c.hand === 'R' ? 1 : -1) * (J.hips.rotation.y + sp.y) * k; bodyPoint(b, c, t, side[i], rests[i][3]); } }); }; // a thrust goes straight at them however side-on the body is; // the eyes stay on the target
  const box = b.m.parent; if (box) box.updateWorldMatrix(true, false);
  for (const c of L) if (!c.bare) { const t0 = c.at + (c.hit - c.at) * .5, t9 = c.hit + c.thru, to = Math.min(ms, t9), from = Math.max(t0, ms - BODY_TRAIL), on = box && to - from > 4; let m = trails[c.hand]; if (!on) { if (m) m.visible = false; continue; }
    if (!m) { const T = V25.T, g = new T.BufferGeometry(), n = (BODY_TRAIL_N + 1) * 3, ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 4), 4)); for (let i = 0; i < BODY_TRAIL_N; i++) for (let k = 0; k < 2; k++) { const a = i * 3 + k; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(ix);
      m = trails[c.hand] = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = 6; m.raycast = () => {}; } if (m.parent !== box) box.add(m); m.visible = true;
    const tip = bodyTip(b, c.hand), P = m.geometry.attributes.position, C = m.geometry.attributes.color, v = b.tv || (b.tv = new V25.T.Vector3());
    for (let i = 0; i <= BODY_TRAIL_N; i++) { const t = from + (to - from) * i / BODY_TRAIL_N, a = Math.max(0, 1 - (ms - t) / BODY_TRAIL) ** 1.3; pose(t); b.m.updateMatrixWorld(true); const H = J['hand' + c.hand].matrixWorld;
      if (c.line) { bodyLine(b, m, i, tip, H, box, a); continue; }
      [[.3, .74, .79, .88, 0], [.72, .82, .87, .95, .5], [1.04, 1, 1, 1, .95]].forEach(([f, r, g, bl, o], k) => { v.copy(tip).multiplyScalar(f).applyMatrix4(H); box.worldToLocal(v); P.setXYZ(i * 3 + k, v.x, v.y, v.z); C.setXYZW(i * 3 + k, r, g, bl, o * a); }); }
    P.needsUpdate = C.needsUpdate = true; }
  pose(ms);
  for (const c of L) if (c.leg && ms < c.end) { const e = ms < c.hit ? (ms / c.hit) ** 1.5 : 1 - Math.min(1, Math.max(0, (ms - c.hit - c.thru) / (c.end - c.hit - c.thru))), th = J['leg' + c.leg].rotation, sh = J['shin' + c.leg].rotation, bend = ms < c.hit ? Math.sin(Math.PI * ms / c.hit) : 0; th.x -= 1.35 * e; sh.x += 1.1 * bend; sp.x -= .22 * e; } // v.0603: a kick
}
function bodyLunge(J, S, k) { // v.0630: onto the front (right) foot, the back one staying where it is
  const B = .185, F = (a, s) => -(B * Math.sin(a) + (B + .04) * Math.sin(a + s)), at = (x, y) => x + (y - x) * k, rx = J.legR.rotation, rs = J.shinR.rotation, lx = J.legL.rotation, ls = J.shinL.rotation; rx.x = at(S[3], -.95); rs.x = at(S[4], .85); lx.x = at(S[5], .5); ls.x = at(S[6], .22);
  const high = (a, s) => B * Math.cos(a) + (B + .04) * Math.cos(a + s); J.hips.position.y = S[0] + Math.max(high(rx.x, rs.x), high(lx.x, ls.x)) - Math.max(high(S[3], S[4]), high(S[5], S[6])); J.hips.position.z = S[1] + F(S[5], S[6]) - F(lx.x, ls.x);
}
function bodyPoint(b, c, t, q, x) { // v.0630: a thrust's blade stays level and pointed at the target from the draw to the hit, wherever the arm is
  const T = V25.T, Q = b.pq || (b.pq = [new T.Quaternion(), new T.Quaternion(), new T.Euler(), new T.Vector3()]), J = b.bones, h = J['hand' + c.hand], t3 = c.hit + c.thru, e = Math.min(1, Math.max(0, t < t3 ? (t - c.at) / 90 : 1 - (t - t3) / (c.end - t3)));
  b.m.updateMatrixWorld(true); b.m.worldToLocal(Q[3].setFromMatrixPosition(h.matrixWorld)); Q[0].setFromEuler(Q[2].set(Math.PI / 2, 0, 0)); Q[1].setFromEuler(Q[2].set(0, Math.atan2(-Q[3].x, Math.max(.3, 1 - Q[3].z)), 0)); Q[0].premultiply(Q[1]);
  Q[1].copy(J.hips.quaternion).multiply(J.spine.quaternion).multiply(J['arm' + c.hand].quaternion).multiply(J['fore' + c.hand].quaternion).invert(); Q[0].premultiply(Q[1]); h.rotation.set(x, q[1], q[2]); h.quaternion.slerp(Q[0], e * e * (3 - 2 * e));
}
function bodyLine(b, m, i, tip, H, box, a) { // v.0630: a thrust's path is a line, so its streak is a thin ribbon turned to the camera
  const T = V25.T, V = b.lv || (b.lv = [new T.Vector3(), new T.Vector3(), new T.Vector3()]), P = m.geometry.attributes.position, C = m.geometry.attributes.color; V[0].copy(tip).applyMatrix4(H); V[1].setFromMatrixPosition(H).sub(V[0]).normalize(); V[2].copy(V25.cam.position).sub(V[0]).cross(V[1]).normalize();
  for (let k = 0; k < 3; k++) { V[1].copy(V[0]).addScaledVector(V[2], (k - 1) * (.006 + .024 * a)); box.worldToLocal(V[1]); P.setXYZ(i * 3 + k, V[1].x, V[1].y, V[1].z); C.setXYZW(i * 3 + k, 1, 1, 1, k === 1 ? .95 * a : 0); }
}

/* ---------- v.0552: choosing a made-up figure ----------
   On the GM's crawler sheet (Overview) for now; the crawler wizard, for players, is next. */
function dollPickHTML(t) {
  if (t.kind !== 'crawler') return ''; const f = dollOf(t) || {}, on = !!f.sex, at = (k, v) => `data-act="dollSet" data-id="${t.id}" data-k="${k}" data-v="${v}"`, val = k => num(f[k], DOLL_KEYS.find(q => q[0] === k)[2]);
  const b = (k, v, lab, cur, tip = '') => `<button class="sm ${cur ? 'on' : ''}" ${at(k, v)} title="${tip}">${lab}</button>`, line = (lab, h) => `<div class="row dollRow"><span class="muted small">${lab}</span>${h}</div>`, list = (k, L) => L.map(([, lab], i) => b(k, i, lab, val(k) === i)).join('');
  const dots = (k, L, col) => L.map((q, i) => `<span class="dollDot ${val(k) === i ? 'on' : ''}" role="button" tabindex="0" ${at(k, i)} title="${q[0]}" style="background:rgb(${col(q)})"></span>`).join(''), rgb = q => q.slice(1).join(','), dye = (L, k) => /^(tshirt|hoodie|sweats)$/.test(L[val(k)][0]);
  return `<div style="grid-column:1/-1" class="dollPick"><label>🧍 3D figure</label><div class="row dollRow">${b('sex', '', 'Painted art', !on, 'Their painted figure or portrait')}${b('sex', 'male', 'Man', f.sex === 'male')}${b('sex', 'female', 'Woman', f.sex === 'female')}${on ? b('dice', 1, '🎲 Surprise me', false, 'A random look') : ''}</div>${on ? line('Face', [0, 1, 2, 3, 4, ...(f.sex === 'male' ? [5] : [])].map(i => b('head', i, i + 1, val('head') === i)).join('')) + line('Skin', dots('skin', DOLL_TONES, q => [214 * q[1], 160 * q[2], 126 * q[3]].map(v => Math.min(255, Math.round(v))).join(','))) + line('Hair', list('hair', DOLL_HAIR)) + line('Beard', list('beard', DOLL_BEARD)) + line('Hair color', dots('hc', DOLL_HC, rgb))
    + line('Top', list('top', DOLL_TOP)) + (dye(DOLL_TOP, 'top') ? line('Top color', dots('tc', DOLL_DYE, rgb)) : '') + line('Pants', list('bottom', DOLL_BOTTOM)) + (dye(DOLL_BOTTOM, 'bottom') ? line('Pants color', dots('bc', DOLL_DYE, rgb)) : '') + line('Shoes', list('shoes', DOLL_SHOES)) : ''}</div>`;
}
act = (orig => function (name, id, el) {
  if (name !== 'dollSet') return orig.apply(this, arguments); const t = tok(id), k = el && el.dataset.k, v = el && el.dataset.v, K = DOLL_KEYS.find(q => q[0] === k); if (IS_PLAYER || !t || t.kind !== 'crawler' || !(K || k === 'sex' || k === 'dice')) return;
  const f = dollOf(t); mutate(() => { if (k === 'sex') { if (/^(male|female)$/.test(v)) t.figure = f ? { ...f, sex: v } : dollNew(v); else if (DOLL_PARTY[v25FigOf(t)]) t.figure = { sex: 'painted' }; else delete t.figure; return; }
    if (!f) return; if (k === 'dice') { const r = n => Math.floor(Math.random() * n), m = f.sex === 'male'; t.figure = { sex: f.sex, ...(f.wear ? { wear: f.wear } : {}), head: r(m ? 6 : 5), skin: r(DOLL_TONES.length), hair: m ? r(5) : [1, 3, 3, 4, 4, 2][r(6)], beard: m && r(2) ? 1 + r(6) : 0, hc: r(10) ? r(8) : 8 + r(4), top: 1 + r(5), tc: r(DOLL_DYE.length), bottom: 1 + r(4), bc: r(DOLL_DYE.length), shoes: 1 + r(4) }; return; }
    t.figure = { ...f, [k]: Math.min(K[1] - 1, Math.max(0, Math.floor(num(v)))) }; });
})(act);
document.head.insertAdjacentHTML('beforeend', `<style>
  .dollRow { gap: 4px; flex-wrap: wrap; margin-top: 4px; align-items: center } .dollRow > .muted { flex: 0 0 72px }
  .dollDot { width: 22px; height: 22px; border-radius: 50%; border: 2px solid rgba(255,255,255,.25); cursor: pointer; flex: none } .dollDot.on { border-color: #22d3ee; box-shadow: 0 0 6px #22d3ee }
</style>`);
