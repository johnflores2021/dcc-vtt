/* ---------- v.0060: Inspect keeps the Swarm controls at the very bottom (rarely used; Attacks stay near the top) ---------- */
inspectMob = (orig => function (m) { return orig(m) + swarmHTML(m); })(inspectMob);

