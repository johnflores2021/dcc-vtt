/* ---------- v.0550 (GM: "can we test out a 3d crawler ... use art to wrap it like we have the other objects ... we may use these to
   be able to add armor and stuff to them later") ----------
   One 3D body shared by every crawler, wrapped in that crawler's own art. Cody is the test; everybody else keeps their painted sheet.
   • The body (assets/figures/body3d.json) is a set of tubes (head, torso, arms, legs, shoes), each a list of rings, on a small
     skeleton: about 3,000 triangles, drawn in one go. Joints: hips, chest, head, shoulders, elbows, hands, legs, knees.
   • The art is one picture per crawler (assets/figures/NAME/body.webp): each tube unrolled in its own patch, painted from the
     crawler's sheet (tools/bake_body3d_cody.py).
   • What a crawler wears is more parts in the same list, moved by the same skeleton (`wear`: Cody's cloak and cane). Armour made once
     fits every crawler, since they all share the body. To come: picking the parts from the crawler's equipped gear.
   • It really turns, walks when it moves and breathes when it stands; that is only a few joints a frame, on the graphics card.
   Light: the same as the painted figures (v25TokLight: the light where they stand), plus shading by which way the surface looks towards
   the strongest of those lights. No light or shadow of its own to pay for, and the same on Light 3D.
   Look only: moves, hits and rules don't know about it. ⚙️ Toggles → 🧍 3D crawler (test) goes back to the painted figure; 👥 puts the
   test body on everybody, to see how a crowd of them runs on the laptop. */
Object.assign(V25_OPT, { body: ['dccvtt.body3d', '🧍 3D crawler (test: Cody)'], crowd: ['dccvtt.body3dAll', '👥 Everybody as the 3D test crawler (speed test)'] }); V25_OPT_OFF.crowd = true;
fetch('assets/figures/body3d.json').then(r => r.ok ? r.json() : null).catch(() => null).then(m => { V25.bodySpec = m; V25.dirty = true; });
function v25BodyOf(t) { // whose wrap this token stands in, or null for its painted figure or card
  const S = V25.bodySpec; if (!S || !(num(t.swarm, 1) <= 1)) return null; if (v25Opt('crowd')) return Object.keys(S.bodies)[0];
  if (!v25Opt('body') || t.kind !== 'crawler') return null; const n = v25FigOf(t); return n && S.bodies[n] ? n : null;
}
function v25BodyGeo(name) { // the body and what it wears as one shape, shared by everyone who looks like this
  const T = V25.T, S = V25.bodySpec, K = V25.bodyGeo || (V25.bodyGeo = {}); if (K[name]) return K[name];
  const B = Object.keys(S.bones), P = [], U = [], I = [], SI = [], SW = [], seams = [], hand = S.bones.handR[1], wear = S.bodies[name].wear || [], up = new T.Vector3(0, 1, 0);
  for (const [pn, q] of Object.entries(S.parts)) {
    if (pn === 'cape' && !wear.includes(pn) || /^(cane|fist)$/.test(pn) && !wear.includes('cane') || pn === 'thumbR' && wear.includes('cane')) continue; // a hand round something is a fist
    const R = q.rings, n = R.length, cape = q.kind === 'cape', seg = /cane|thumb/.test(pn) ? 8 : cape ? 28 : pn === 'head' || pn === 'torso' ? 20 : 12, [cx, cy, cw, ch] = q.cell, off = q.bone === 'handR' ? hand : [0, 0, 0], start = P.length / 3;
    R.forEach((r, i) => {
      const [x, y, z, rx, rz] = r, a = r[5] || q.bone, b = r[6] || a, w = r[6] ? r[7] ?? 0.5 : 0, prev = R[Math.max(0, i - 1)], next = R[Math.min(n - 1, i + 1)];
      let X = new T.Vector3(1, 0, 0); if (q.kind === 'path') { const d = new T.Vector3(next[0] - prev[0], next[1] - prev[1], 0).normalize(); X.set(-d.y, d.x, 0); } // across the limb, always towards the figure's left
      for (let k = 0; k <= seg; k++) {
        const u = k / seg, th = cape ? Math.PI + (u - 0.5) * 2 * r[8] * Math.PI / 180 * -1 : (u * 2 - 1) * Math.PI, sn = Math.sin(th), cs = Math.cos(th); let px, py, pz;
        if (cape) { const t = i / (n - 1), f = 1 + 0.045 * t * Math.cos((u - 0.5) * 34); px = x + sn * rx * f; pz = z + cs * rz * f; py = y - 0.04 * t * t * Math.cos((u - 0.5) * Math.PI) * (i === n - 1 ? 1 : 0.6) - (i < 3 ? 0.028 * Math.max(0, cs) : 0); }
        else if (q.kind === 'fwd') { px = x + sn * rx; pz = z; py = y + cs * rz; if (py < 0.004) py = 0.004; }
        else { px = x + X.x * sn * rx; py = y + X.y * sn * rx; pz = z + cs * rz; if (pn === 'head') pz += 0.016 * Math.exp(-(((y - 0.878) / 0.018) ** 2) - (th / 0.17) ** 2); } // a nose
        P.push(px + off[0], py + off[1], pz + off[2]); U.push((cx + 1 + (cw - 2) * u) / S.size, 1 - (cy + 1 + (ch - 2) * i / (n - 1)) / S.size); SI.push(B.indexOf(a), B.indexOf(b), 0, 0); SW.push(1 - w, w, 0, 0);
      }
      if (!cape) seams.push([start + i * (seg + 1), start + i * (seg + 1) + seg]);
    });
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = start + i * (seg + 1) + k, c = a + seg + 1, flip = q.kind === 'path' || cape || q.kind === 'fwd'; flip ? I.push(a, c, a + 1, a + 1, c, c + 1) : I.push(a, a + 1, c, a + 1, c + 1, c); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(); for (const [a, b] of seams) { v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } // no crease where a tube's two edges meet
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.5, 0), 0.75); g.userData.shared = true; return (K[name] = g);
}
function v25BodyMake(name, sz) {
  const T = V25.T, S = V25.bodySpec, uKey = { value: new T.Vector3(0.3, 0.8, 0.5) }, bones = {}, list = [];
  for (const [n, [par, at]] of Object.entries(S.bones)) { const b = bones[n] = new T.Bone(); b.name = n; const o = par ? S.bones[par][1] : [0, 0, 0]; b.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); b.userData.y = b.position.y; if (par) bones[par].add(b); list.push(b); }
  const mat = new T.MeshBasicMaterial({ map: v25Tex(`assets/figures/${name}/body.webp`), transparent: true, side: T.DoubleSide });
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
  const w = b.walk, s = Math.sin(b.step), t = now + b.seed, br = Math.sin(t * 1.7), i = 1 - w, holds = (V25.bodySpec.bodies[o.bodyName].wear || []).includes('cane');
  J.legL.rotation.x = -s * 0.55 * w; J.legR.rotation.x = s * 0.55 * w; J.shinL.rotation.x = Math.max(0, Math.sin(b.step + 2.2)) * 0.8 * w; J.shinR.rotation.x = Math.max(0, Math.sin(b.step + 2.2 + Math.PI)) * 0.8 * w;
  J.armL.rotation.set(s * 0.5 * w - 0.05, 0, -0.17 + br * 0.012 * i); J.foreL.rotation.set(-0.22 - 0.25 * w, 0, -0.1);
  J.armR.rotation.set((holds ? -0.18 : -0.05) - s * 0.42 * w, 0, 0.17 - br * 0.012 * i); J.foreR.rotation.set((holds ? -0.75 : -0.22) - 0.15 * w, 0, 0.1);
  J.handR.rotation.set(holds ? 0.93 + s * 0.42 * w * 0.7 : 0, 0, holds ? -0.27 : 0); // the cane stays upright
  J.fingR.scale.setScalar(holds ? 0.3 : 1); J.fingL.rotation.set(-0.15, 0, 0);
  J.spine.rotation.set(0.03 * w + br * 0.008 * i, s * 0.08 * w, Math.sin(t * 0.6) * 0.012 * i); J.head.rotation.set(-0.02 * w - br * 0.006 * i, Math.sin(t * 0.37) * 0.1 * i - s * 0.06 * w, 0);
  J.hips.position.y = J.hips.userData.y + Math.abs(Math.cos(b.step)) * 0.012 * w - 0.008 * w + br * 0.0015 * i;
  let kx = 0.25, ky = 0.9, kz = 0.45; for (const [e, f] of o.lit || []) { const q = f * e.l.intensity / 3.2 * 1.6, L = Math.hypot(num(e.src.x) - p.x, num(e.src.y) - p.z) || 1; kx += (num(e.src.x) - p.x) / L * q; kz += (num(e.src.y) - p.z) / L * q; ky += 0.35 * q; } b.uKey.value.set(kx, ky, kz);
}
