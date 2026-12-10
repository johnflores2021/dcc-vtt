/* ---------- v.0074: the rolled number floats off the die toward the screen, then slides into its box on the roll card; Reveal on the player's roll pop-up ---------- */
const DICE_NUM_MS = 1150;
diceFly = function (THREE, G, run) {
  const slots = diceSlots(), cam = G.camera, out = [];
  G.meshes.forEach((mesh, i) => {
    const { top, labels, style } = mesh.userData, sc = mesh.scale.x || 1;
    const face = G.normals[top].clone().applyQuaternion(mesh.quaternion).multiplyScalar(G.R * sc * .75).add(mesh.position), p = face.clone().project(cam);
    const edge = mesh.position.clone().add(new THREE.Vector3(G.R * sc, 0, 0)).project(cam), c = mesh.position.clone().project(cam);
    out.push({ i, slot: mesh.userData.slot != null ? mesh.userData.slot : i, x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, rad: Math.max(8, Math.abs(edge.x - c.x) / 2 * innerWidth), n: labels[top], style });
  });
  if (!out.length) return false;
  G.cv.classList.add('out'); // the dice fade as their numbers lift off
  let left = out.length;
  const finish = () => {
    diceHold(false);
    document.querySelectorAll('#rollCard .rc-total').forEach(el => { el.classList.remove('diceArrive'); void el.offsetWidth; el.classList.add('diceArrive'); });
    setTimeout(() => { if (run === DICE.run) G.cv.style.display = 'none'; }, 80);
  };
  out.forEach((o, k) => {
    const el = document.createElement('div'); el.className = 'diceNum ' + (o.style || 'std'); el.textContent = o.n;
    const base = Math.max(16, o.rad * 1.3); el.style.left = o.x + 'px'; el.style.top = o.y + 'px'; el.style.fontSize = base + 'px';
    document.body.appendChild(el);
    const r = slots && slots[o.slot], big = Math.min(5, Math.max(2.4, 64 / base)); // toward the screen: about 64 px tall at its closest
    const tx = r ? r.left + r.width / 2 - o.x : 0, ty = r ? r.top + r.height / 2 - o.y : -innerHeight * .12;
    const endS = r ? Math.max(.25, r.height * .7 / base) : big * .8;
    const a = el.animate([
      { transform: 'translate(-50%,-50%) scale(.6)', opacity: 0, easing: 'cubic-bezier(.2,1.5,.4,1)' },
      { transform: `translate(-50%,-75%) scale(${big})`, opacity: 1, offset: .38 },
      { transform: `translate(-50%,-75%) scale(${big})`, opacity: 1, offset: .52, easing: 'cubic-bezier(.65,0,.25,1)' },
      { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(${endS})`, opacity: r ? 1 : 0 }],
      { duration: DICE_NUM_MS, delay: k * 120, fill: 'forwards' });
    a.onfinish = () => { el.remove(); if (run !== DICE.run) return; diceArrive(o.slot); if (--left === 0) finish(); };
  });
  return true;
};
// The player's own open roll: Reveal and the AI Favor reroll on the pop-up over the map, not only in the deck panel
rollCardHTML = (orig => function (r, gm) {
  const h = orig(r, gm); if (!IS_DECK || !r || r.batch || r.revealed || r.crawlerId !== deckClaim()) return h;
  const t = tok(r.crawlerId); if (!t || t.dead) return h;
  return h + `<div class="row rcBtns" style="justify-content:center;gap:8px;margin-top:10px"><button class="pri" data-deck="rx" data-a="rxReveal" data-id="${t.id}" title="Lock in this roll and see how it went">Commit</button></div>`;
})(rollCardHTML);
if (IS_DECK) $('#rollCard').addEventListener('pointerdown', e => { if (e.target.closest('button')) e.stopPropagation(); }); // a tap on the buttons doesn't start a map pan

