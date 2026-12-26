/* ---------- v.0549 (GM: fuller rooms; the laptop is the target) ----------
   Every prop used to be its own drawing job for the graphics card, often several (a barrel is three pieces and a shadow), so a map
   with furnished rooms would have cost hundreds more jobs a frame. Once the props are placed, everything that stands still is joined
   into one big shape per picture, so forty barrels cost the same as one. Same look. Machines and other props with moving parts stay
   as they are. Rebuilt only when a prop is added, moved, turned or removed. */
function v25JoinProps(grp, live, by = 0) { // v.0599: by: one shape per block of this many squares instead of one for the whole map, so what's off screen isn't drawn (bigger maps with a lot in them)
  const T = V25.T, bins = new Map(), gone = [], A = new T.Vector3(), nm = new T.Matrix3(); grp.updateMatrixWorld(true);
  const keyOf = (m, mat) => { const t = x => x ? (x.source ? x.source.uuid + x.repeat.toArray() + x.offset.toArray() : x.uuid) : '-'; return [mat.type, t(mat.map), t(mat.normalMap), mat.normalScale ? mat.normalScale.x : '', mat.color ? mat.color.toArray().map(v => v.toFixed(3)) : '', mat.roughness, mat.metalness, mat.alphaTest, mat.transparent, mat.opacity, mat.side, mat.depthWrite, mat.blending, mat.customProgramCacheKey(), m.castShadow, m.receiveShadow, m.renderOrder].join('|'); };
  const walk = o => { if (live.has(o) || !o.visible) return; if (o.isMesh) join(o); o.children.forEach(walk); };
  const join = m => {
    const g = m.geometry, at = g.attributes, mats = Array.isArray(m.material) ? m.material : [m.material]; if (m.isInstancedMesh || m.isSkinnedMesh || !at.position || !at.normal || !at.uv || Object.keys(at).some(k => !['position', 'normal', 'uv'].includes(k)) || mats.some(q => q.vertexColors)) return;
    const n = g.index ? g.index.count : at.position.count, parts = Array.isArray(m.material) ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]; nm.getNormalMatrix(m.matrixWorld);
    for (const p of parts) { const mat = mats[p.materialIndex]; if (!mat || mat.visible === false) continue; const k = keyOf(m, mat) + (by ? '|' + Math.floor(m.matrixWorld.elements[12] / by) + ',' + Math.floor(m.matrixWorld.elements[14] / by) : ''); let B = bins.get(k); if (!B) bins.set(k, B = { mat, m, P: [], N: [], U: [], I: [] }); const seen = new Map();
      for (let i = p.start; i < Math.min(n, p.start + p.count); i++) { const v = g.index ? g.index.getX(i) : i; let j = seen.get(v);
        if (j == null) { seen.set(v, j = B.P.length / 3); A.fromBufferAttribute(at.position, v).applyMatrix4(m.matrixWorld); B.P.push(A.x, A.y, A.z); A.fromBufferAttribute(at.normal, v).applyMatrix3(nm).normalize(); B.N.push(A.x, A.y, A.z); B.U.push(at.uv.getX(v), at.uv.getY(v)); } B.I.push(j); } }
    gone.push(m);
  };
  grp.children.forEach(walk); gone.forEach(m => { m.parent.remove(m); if (!m.geometry.userData.shared) m.geometry.dispose(); });
  for (const { mat, m, P, N, U, I } of bins.values()) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const q = new T.Mesh(g, mat); q.castShadow = m.castShadow; q.receiveShadow = m.receiveShadow; q.renderOrder = m.renderOrder; grp.add(q); }
}
v25Objects = (orig => function () { const key = V25.objKey, r = orig.apply(this, arguments); if (V25.objKey !== key && V25.objs) v25JoinProps(V25.objs, new Set(V25PM.live.map(L => L.g)), v25Dir() === 'gaslamp' ? 11 : 0); return r; })(v25Objects);
