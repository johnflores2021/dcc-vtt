/* ----- Light effects: flicker / pulse / strobe / steady (old app's light animation modes) ----- */
const LIGHT_FX = [['flicker', '🔥 Flicker'], ['pulse', '🔮 Pulse'], ['strobe', '⚡ Strobe'], ['steady', '💡 Steady']];
const lightFxOf = L => L.fx || (/^#(ffb057|ff8a3d|ffb347|ff6a00)$/i.test(L.color || '') || L.prop || L.obj ? 'flicker' : /^#(46d9d2|5dffb0|b07bff)$/i.test(L.color || '') ? 'pulse' : 'steady');
function lightAnimSVG(L, r) {
  const k = lightFxOf(L), seed = (String(L.id || '').charCodeAt(1) || 3) % 7;
  if (k === 'flicker') return `<animate attributeName="r" values="${[1, 1.035, .985, 1.02, .97, 1.03, 1].map(v => (v * r).toFixed(1)).join(';')}" dur="${(.9 + seed * .07).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;.9;1;.94;.86;1" dur="${(.7 + seed * .05).toFixed(2)}s" repeatCount="indefinite"/>`;
  if (k === 'pulse') return `<animate attributeName="r" values="${(r * .92).toFixed(1)};${(r * 1.06).toFixed(1)};${(r * .92).toFixed(1)}" dur="2.8s" repeatCount="indefinite"/><animate attributeName="opacity" values=".72;1;.72" dur="2.8s" repeatCount="indefinite"/>`;
  if (k === 'strobe') return `<animate attributeName="opacity" values="1;1;.45;1;1;.5;1" keyTimes="0;.3;.34;.5;.8;.84;1" dur="${(.55 + seed * .05).toFixed(2)}s" repeatCount="indefinite"/>`;
  return '';
}

