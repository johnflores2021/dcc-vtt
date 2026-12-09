/* ---------- v.0205 (GM request): no automatic checks while setting up ----------
   While ✏️ Edit mode, 🧩 Setup or the combat setup phase is on, tokens dropped or dragged around the map don't roll anything:
   no passive Detect Trap (which would also use up each crawler's one roll at that trap), no Perception against hidden Mobs,
   and traps don't fire (that part was already true). The checks happen once setup is over, from where the tokens really stand. */
const checksPaused = () => !IS_PLAYER && (setupOn() || !!(state.combat.active && state.combat.setup));
trapSweep = (orig => function () { if (checksPaused()) return; return orig.apply(this, arguments); })(trapSweep);
detectSweep = (orig => function () { if (checksPaused()) return; return orig.apply(this, arguments); })(detectSweep);
trapsCheck = (orig => function () {
  if (checksPaused()) { (state.objects || []).forEach(o => { if (o.trap) delete o.trap.inside; }); for (const k of Object.keys(trapLast)) delete trapLast[k]; return; }
  return orig.apply(this, arguments);
})(trapsCheck);
