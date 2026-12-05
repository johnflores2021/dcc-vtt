/* ---------- Dice ---------- */
// Parses things like "3d6+4", "1d10+F", "2d8+1d6+3". F = current floor.
function rollExpr(expr) {
  const src = String(expr || '').replace(/\s+/g, '').replace(/F/gi, String(F()));
  if (!src) return null;
  const terms = src.match(/[+-]?[^+-]+/g); if (!terms) return null;
  let total = 0; const parts = [], dice = []; // v.0161: dice keeps every die rolled (sides + value) for the damage card
  for (const term of terms) {
    const sign = term[0] === '-' ? -1 : 1, body = term.replace(/^[+-]/, '');
    const m = /^(\d*)d(\d+)$/i.exec(body);
    if (m) {
      const n = Math.min(100, parseInt(m[1] || '1', 10)), sides = parseInt(m[2], 10);
      if (!sides) return null;
      const rolls = []; for (let i = 0; i < n; i++) rolls.push(1 + Math.floor(Math.random() * sides));
      const sum = rolls.reduce((a, b) => a + b, 0); total += sign * sum; rolls.forEach(v => dice.push({ s: sides, v, neg: sign < 0 })); parts.push(`${sign < 0 ? '−' : ''}${n}d${sides}[${rolls.join(',')}]`);
    } else if (/^\d+$/.test(body)) { total += sign * parseInt(body, 10); parts.push(`${sign < 0 ? '−' : '+'}${body}`); }
    else return null;
  }
  return { expr: String(expr), total: Math.max(0, total), detail: parts.join(' '), dice };
}

