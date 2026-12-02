/* ---------- v.0062: after the glow, each die glides into its number box on the roll card ---------- */
// Die i flies to the i-th .die box in #rollCard (the same order diceFromRoll uses, Evade rows included). It shrinks to the box's size and
// turns so its number faces the screen, upright. The card's numbers stay hidden until the dice arrive; then each box pops.
const DICE_FLY = 700;
function diceSlots() { // the visible number boxes on the roll card, or null when the card isn't on screen
  const card = $('#rollCard'); if (!card || card.offsetParent === null || getComputedStyle(card).display === 'none') return null;
  const els = [...card.querySelectorAll('.die')]; if (!els.length) return null;
  const rects = els.map(e => e.getBoundingClientRect());
  return rects.every(r => r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) ? rects : null;
}
function diceFly(THREE, G, run, lit) {
  const rects = diceSlots(); if (!rects || rects.length < G.meshes.length) return false;
  const cam = G.camera, camPos = cam.getWorldPosition(new THREE.Vector3()), camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), half = Math.tan(cam.fov * Math.PI / 360);
  const plan = G.meshes.map((mesh, i) => {
    const r = rects[i], ndc = new THREE.Vector2((r.left + r.width / 2) / innerWidth * 2 - 1, -((r.top + r.height / 2) / innerHeight) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, cam);
    const dist = camPos.distanceTo(mesh.position) * .55, to = ray.ray.at(dist, new THREE.Vector3()); // halfway toward the camera, so it passes over everything
    const scale = Math.max(.08, r.height * 1.25 * dist * half / (G.R * innerHeight)); // shrink to the box's height
    const toCam = camPos.clone().sub(to).normalize(), { top } = mesh.userData;
    const q1 = new THREE.Quaternion().setFromUnitVectors(G.normals[top], toCam); // number faces the screen…
    const up = G.ups[top].clone().applyQuaternion(q1), flat = v => v.clone().sub(toCam.clone().multiplyScalar(v.dot(toCam))).normalize();
    const u = flat(up), w = flat(camUp), ang = Math.atan2(u.clone().cross(w).dot(toCam), u.dot(w)); // …and stands upright
    const q = new THREE.Quaternion().setFromAxisAngle(toCam, ang).multiply(q1);
    return { mesh, from: mesh.position.clone(), to, q0: mesh.quaternion.clone(), q, scale, s0: mesh.scale.x || 1, done: false };
  });
  const t0 = performance.now(), ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const fly = now => {
    if (run !== DICE.run) return;
    let left = 0;
    plan.forEach((p, i) => {
      if (p.done) return;
      const t = Math.min(1, Math.max(0, now - t0 - i * 90) / DICE_FLY), e = ease(t); // the dice leave one after another
      p.mesh.position.lerpVectors(p.from, p.to, e); p.mesh.position.y += Math.sin(Math.PI * e) * 2.5; // a small arc
      p.mesh.quaternion.slerpQuaternions(p.q0, p.q, Math.min(1, e * 1.4)); p.mesh.scale.setScalar(p.s0 + (p.scale - p.s0) * e);
      if (t >= 1) { p.done = true; p.mesh.visible = false; diceArrive(i); } else left++;
    });
    G.renderer.render(G.scene, G.camera);
    if (left) return requestAnimationFrame(fly);
    diceHold(false); document.querySelectorAll('#rollCard .rc-total').forEach(el => { el.classList.remove('diceArrive'); void el.offsetWidth; el.classList.add('diceArrive'); });
    setTimeout(() => { if (run === DICE.run) { G.cv.style.display = 'none'; G.meshes.forEach(m => { m.visible = true; m.scale.setScalar(1); }); } }, 60);
  };
  requestAnimationFrame(fly);
  return true;
}
function diceArrive(i) { // the box the die landed in shows its number with a pop
  const el = document.querySelectorAll('#rollCard .die')[i]; if (!el) return;
  el.classList.add('diceShown'); el.classList.remove('diceArrive'); void el.offsetWidth; el.classList.add('diceArrive');
}
function diceLandFx(crit) { const cv = DICE.gfx && DICE.gfx.cv; if (!cv) return; cv.classList.remove('nat20', 'nat1'); void cv.offsetWidth; cv.classList.add(crit ? 'nat20' : 'nat1'); }
function diceClack(v) { // a short wooden knock, louder for harder hits
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const ctx = diceClack.ctx || (diceClack.ctx = new A()), now = ctx.currentTime, len = Math.floor(ctx.sampleRate * .05);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 1800 + Math.random() * 1400; bp.Q.value = 1.4;
    g.gain.value = Math.min(.5, v / 40); src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(now);
  } catch (e) {}
}
renderBoard = (orig => function (...a) { const r = orig(...a); try { diceWatch(); } catch (e) { console.warn('dice', e); } return r; })(renderBoard);
renderDeck = (orig => function (...a) { const r = orig(...a); try { diceWatch(); } catch (e) { console.warn('dice', e); } return r; })(renderDeck);

