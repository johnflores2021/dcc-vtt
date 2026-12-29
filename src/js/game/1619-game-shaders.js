/* ---------- v.0621 (GM: "Faster map loading"): the graphics card's programs are prepared side by side ----------
   Laying out a map was never the slow part. The first time a browser shows an area, the graphics card has to prepare a small program (a shader) for every kind of surface, and most of the wait was that: about 5 of 7 seconds. So:
     • all of an area's programs are asked for at once behind the load card, and the board is first drawn when they're ready. Drawing straight away made it wait for them one by one
     • a program is made for an exact number of lights. A place with fewer (the saferoom has 4, the streets 8) is topped up with unlit ones far off the map, so it can use the ones already there
     • nothing is drawn while a map is still being laid out: the card hides it, and every half-built state wanted programs of its own
   The browser keeps the programs, so somebody coming back waits about as long as before. */
const GAME_SHADERS = { giveUp: 20000 }; // ms: then the board is drawn anyway
const gameReadying = () => !!GP.shading && performance.now() - GP.shading < GAME_SHADERS.giveUp; // the load card (1616) waits for this
if (GAME === 'play') {
  const pads = [];
  v25Lights = (orig => function () { // after Ultra's (1618), which has more lights
    const was = V25.lightKey, r = orig.apply(this, arguments); if (V25.lightKey === was) return r;
    const u = gameUltra(), live = V25.lights.filter(e => e.l.parent), cast = live.filter(e => e.l.castShadow).length, need = V25L.on || !live.length ? 0 /* no map yet: the title would wait for them */ : Math.max(0, GAS_LIVE - live.length), dark = !need ? 0 : Math.max(0, (u ? GAME_ULTRA.casters : 4) - cast);
    while (pads.length < need) { const l = new V25.T.PointLight('#000', 0, 1, 1.4), s = l.shadow; l.position.set(-60, 1, -60); s.mapSize.set(8, 8); s.autoUpdate = false; s.needsUpdate = true; pads.push(l); } // their shadow pictures are tiny and drawn once
    pads.forEach((l, i) => { l.castShadow = i < dark; if (i < need) V25.scene.add(l); else V25.scene.remove(l); }); return r;
  })(v25Lights);
  let seen = new WeakMap();
  v25Draw = (orig => function () {
    if (gameLaying()) { GP.shading = 0; seen = new WeakMap(); V25.dirty = true; return; }
    if (!gameCovered()) { GP.shading = 0; return orig.apply(this, arguments); }
    const r = V25.r; let fresh = false; V25.scene.traverse(o => { if (o.material && seen.get(o) !== o.material) { seen.set(o, o.material); fresh = true; } });
    if (fresh) { const t = r.getRenderTarget(); v25GlowInit(); r.setRenderTarget(V25B.sc); r.compile(V25.scene, V25.cam); r.setRenderTarget(t); GP.shading = GP.shading || performance.now(); } // for the picture it's really drawn into, or they'd be the wrong ones
    if (gameReadying() && !r.info.programs.every(p => p.isReady())) { V25.dirty = V25.shadowsDirty = true; return; }
    GP.shading = 0; return orig.apply(this, arguments);
  })(v25Draw);
}
