function drawVfxInstances(ctx, gs, nowMs) { // one-shot spell & skill animations (old app's VFX library, unchanged drawing code)
  for (let i = FXI.length - 1; i >= 0; i--) {
    const v = FXI[i];
    const elapsed = nowMs - v.startTime;
    if (elapsed >= v.durationMs) { FXI.splice(i, 1); continue; }
    const p = Math.max(0, Math.min(1, elapsed / v.durationMs));
    const fade = p < 0.15 ? p / 0.15 : 1 - Math.pow((p - 0.15) / 0.85, 1.6);
    const col = v.vfxColor || '#38bdf8';
    const targetRadius = gs * (v.dstSpan || 1) * 0.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (v.isMiss || v.vfxType === 'miss') {
      const side = v.missSide || 1;
      const vecX = v.dx - v.sx;
      const vecY = v.dy - v.sy;
      const dist = Math.hypot(vecX, vecY);
      const isMeleeWhiff = v.vfxType === 'slash' || dist <= gs * 1.45;

      if (isMeleeWhiff) {
        // Deflected melee slash / whiff arc + sparks
        const arcR = targetRadius * 1.25;
        const baseAng = dist > 1 ? Math.atan2(vecY, vecX) : -Math.PI * 0.5;
        const sweep = baseAng + side * (-0.9 + p * 1.9);
        ctx.strokeStyle = fxRgba('#cbd5e1', 0.8 * fade);
        ctx.lineWidth = 5 * (1 - p * 0.45);
        ctx.lineCap = 'round';
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, arcR, sweep - 0.65, sweep);
        ctx.stroke();
        ctx.setLineDash([]);

        // Metallic deflect glint
        const gx = v.dx + Math.cos(sweep) * arcR;
        const gy = v.dy + Math.sin(sweep) * arcR;
        ctx.fillStyle = fxRgba('#ffffff', 0.9 * fade);
        ctx.beginPath();
        ctx.arc(gx, gy, 3.5 * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Ranged Spell / Bolt / Lightning veers wide past target & fizzles out!
        const ux = vecX / (dist || 1);
        const uy = vecY / (dist || 1);
        const perpX = -uy * side;
        const perpY = ux * side;
        const missOffset = targetRadius * 1.15 + gs * 0.35;
        const overshoot = gs * 0.85;
        const missEndX = v.dx + perpX * missOffset + ux * overshoot;
        const missEndY = v.dy + perpY * missOffset + uy * overshoot;

        const travel = Math.min(1, p * 2.2);
        const tailT = Math.max(0, travel - 0.45);
        const hx = v.sx + (missEndX - v.sx) * travel;
        const hy = v.sy + (missEndY - v.sy) * travel;
        const tx = v.sx + (missEndX - v.sx) * tailT;
        const ty = v.sy + (missEndY - v.sy) * tailT;

        ctx.strokeStyle = fxRgba(col, 0.5 * fade);
        ctx.lineWidth = 6 * (1 - p * 0.5);
        ctx.lineCap = 'round';
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = fxRgba('#e2e8f0', 0.85 * fade);
        ctx.lineWidth = 2.5 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(hx, hy);
        ctx.stroke();

        // Fizzle puff where it sails past
        v.particles.slice(0, 12).forEach(pt => {
          const px = missEndX + Math.cos(pt.ang) * pt.speed * p * 0.45;
          const py = missEndY + Math.sin(pt.ang) * pt.speed * p * 0.45;
          ctx.fillStyle = fxRgba('#94a3b8', 0.7 * fade);
          ctx.beginPath();
          ctx.arc(px, py, pt.size * 0.75, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Floating "MISS!" / "EVADED!" callout pill rising over the target
      ctx.globalCompositeOperation = 'source-over';
      const floatY = v.dy - targetRadius - 14 - p * 18;
      const badgeTxt = v.missLabel || 'MISS!';
      ctx.font = '900 11px JetBrains Mono, monospace';
      const tw = ctx.measureText(badgeTxt).width + 12;
      ctx.fillStyle = `rgba(15, 23, 42, ${0.92 * fade})`;
      ctx.strokeStyle = `rgba(148, 163, 184, ${0.85 * fade})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(v.dx - tw / 2, floatY - 9, tw, 18, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = `rgba(226, 232, 240, ${fade})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTxt, v.dx, floatY);

      ctx.restore();
      continue;
    }

    if (v.vfxType === 'lightning') {
      // Multi-segment jagged crackling lightning bolts + forked sub-arcs & electric sparks
      const boltProgress = Math.min(1, p * 2.8);
      const endX = v.sx + (v.dx - v.sx) * boltProgress;
      const endY = v.sy + (v.dy - v.sy) * boltProgress;
      const dx = endX - v.sx;
      const dy = endY - v.sy;
      const dist = Math.hypot(dx, dy) || 1;
      const segments = Math.max(6, Math.min(22, Math.floor(dist / 16)));
      const tick = Math.floor(elapsed / 45);
      const hashJitter = (seed) => {
        const s = Math.sin(seed * 127.1 + tick * 311.7) * 43758.5453;
        return (s - Math.floor(s)) * 2 - 1;
      };

      const drawJaggedBolt = (sx, sy, ex, ey, amp, lineW, alpha, seedOffset) => {
        const bdx = ex - sx;
        const bdy = ey - sy;
        const bdist = Math.hypot(bdx, bdy) || 1;
        const bnx = -bdy / bdist;
        const bny = bdx / bdist;
        const pts = [{ x: sx, y: sy }];
        for (let s = 1; s < segments; s++) {
          const t = s / segments;
          const env = Math.sin(t * Math.PI);
          const off = hashJitter(s + seedOffset) * amp * env;
          pts.push({ x: sx + bdx * t + bnx * off, y: sy + bdy * t + bny * off });
        }
        pts.push({ x: ex, y: ey });

        ctx.strokeStyle = fxRgba(col, 0.45 * alpha);
        ctx.lineWidth = lineW * 3.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        ctx.strokeStyle = fxRgba('#ffffff', 0.96 * alpha);
        ctx.lineWidth = lineW;
        ctx.beginPath();
        pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        return pts;
      };

      const mainPts = drawJaggedBolt(v.sx, v.sy, endX, endY, gs * 0.34, 3.2, fade, 1);
      drawJaggedBolt(v.sx, v.sy, endX, endY, gs * 0.48, 1.5, fade * 0.78, 41);

      if (mainPts.length > 4) {
        const branchIdx = Math.floor(mainPts.length * 0.55);
        const bp = mainPts[branchIdx];
        const forkAngle = Math.atan2(dy, dx) + hashJitter(99) * 0.75;
        const forkLen = Math.min(dist * 0.45, gs * 1.4);
        drawJaggedBolt(bp.x, bp.y, bp.x + Math.cos(forkAngle) * forkLen, bp.y + Math.sin(forkAngle) * forkLen, gs * 0.18, 1.4, fade * 0.85, 77);
      }

      const arcR = targetRadius * (0.7 + 0.45 * Math.abs(hashJitter(13)));
      ctx.strokeStyle = fxRgba(col, 0.8 * fade);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, arcR, 0, Math.PI * 2);
      ctx.stroke();

      v.particles.forEach((pt, idx) => {
        const jx = hashJitter(idx * 3 + 5) * gs * 0.25;
        const jy = hashJitter(idx * 3 + 9) * gs * 0.25;
        const px = v.dx + Math.cos(pt.ang) * pt.speed * p * 0.85 + jx;
        const py = v.dy + Math.sin(pt.ang) * pt.speed * p * 0.85 + jy;
        ctx.fillStyle = fxRgba(idx % 2 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'beam') {
      // High-energy laser / lance beam with muzzle flash, helical energy ribbon & impact shock-cone
      const beamProgress = Math.min(1, p * 2.8);
      const bx = v.sx + (v.dx - v.sx) * beamProgress;
      const by = v.sy + (v.dy - v.sy) * beamProgress;
      const bdx = bx - v.sx;
      const bdy = by - v.sy;
      const bdist = Math.hypot(bdx, bdy) || 1;
      const nx = -bdy / bdist;
      const ny = bdx / bdist;

      // Muzzle flash ring at caster
      const muzR = gs * (0.18 + 0.24 * Math.sin(Math.min(1, p * 2) * Math.PI));
      ctx.strokeStyle = fxRgba(col, 0.8 * fade);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(v.sx, v.sy, muzR, 0, Math.PI * 2);
      ctx.stroke();

      // Wide outer bloom + mid beam + hot white core
      ctx.lineCap = 'round';
      ctx.strokeStyle = fxRgba(col, 0.28 * fade);
      ctx.lineWidth = (20 + Math.sin(p * 28) * 3) * (1 - p * 0.35);
      ctx.beginPath();
      ctx.moveTo(v.sx, v.sy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = fxRgba(col, 0.72 * fade);
      ctx.lineWidth = 9 * (1 - p * 0.4);
      ctx.beginPath();
      ctx.moveTo(v.sx, v.sy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.strokeStyle = fxRgba('#ffffff', 0.96 * fade);
      ctx.lineWidth = 3.5 * (1 - p * 0.45);
      ctx.beginPath();
      ctx.moveTo(v.sx, v.sy);
      ctx.lineTo(bx, by);
      ctx.stroke();

      // Helical energy ribbon spiraling along the beam
      const helixSteps = Math.max(10, Math.min(36, Math.floor(bdist / 10)));
      ctx.strokeStyle = fxRgba(col, 0.85 * fade);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let s = 0; s <= helixSteps; s++) {
        const t = s / helixSteps;
        const wave = Math.sin(t * Math.PI * 6 - p * 24) * gs * 0.16 * Math.sin(t * Math.PI);
        const hx = v.sx + bdx * t + nx * wave;
        const hy = v.sy + bdy * t + ny * wave;
        if (s === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.stroke();

      // Impact flare & directional sparks at target
      if (beamProgress >= 0.85) {
        const impP = Math.min(1, (p - 0.28) / 0.72);
        const impR = targetRadius * (0.45 + impP * 0.85);
        const grad = ctx.createRadialGradient(v.dx, v.dy, 1, v.dx, v.dy, impR);
        grad.addColorStop(0, fxRgba('#ffffff', 0.9 * fade));
        grad.addColorStop(0.5, fxRgba(col, 0.55 * fade));
        grad.addColorStop(1, fxRgba(col, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, impR, 0, Math.PI * 2);
        ctx.fill();

        v.particles.forEach((pt, idx) => {
          const px = v.dx + Math.cos(pt.ang) * pt.speed * impP * 1.05;
          const py = v.dy + Math.sin(pt.ang) * pt.speed * impP * 1.05;
          ctx.fillStyle = fxRgba(idx % 3 === 0 ? '#ffffff' : col, fade);
          ctx.beginPath();
          ctx.arc(px, py, pt.size * (1 - impP * 0.45), 0, Math.PI * 2);
          ctx.fill();
        });
      }
    } else if (v.vfxType === 'projectile') {
      // Blazing comet bolt with spinning star core, flickering ember tail & multi-ring impact detonation
      const travel = Math.min(1, p * 2.15);
      const tailTravel = Math.max(0, travel - 0.42);
      const headX = v.sx + (v.dx - v.sx) * travel;
      const headY = v.sy + (v.dy - v.sy) * travel;
      const tailX = v.sx + (v.dx - v.sx) * tailTravel;
      const tailY = v.sy + (v.dy - v.sy) * tailTravel;
      const impactP = p > 0.46 ? (p - 0.46) / 0.54 : 0;

      if (travel < 1) {
        const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
        grad.addColorStop(0, fxRgba(col, 0));
        grad.addColorStop(0.7, fxRgba(col, 0.78 * fade));
        grad.addColorStop(1, fxRgba('#ffffff', 0.98 * fade));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(headX, headY);
        ctx.stroke();

        // Spinning 4-point star head
        const starR = 9;
        ctx.save();
        ctx.translate(headX, headY);
        ctx.rotate(p * 18);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? starR : starR * 0.35;
          const a = (Math.PI * k) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Trailing ember sparks along flight path
        for (let k = 0; k < 6; k++) {
          const ft = tailTravel + (travel - tailTravel) * (k / 6);
          const ex = v.sx + (v.dx - v.sx) * ft + Math.sin(p * 30 + k * 2.1) * 6;
          const ey = v.sy + (v.dy - v.sy) * ft + Math.cos(p * 26 + k * 1.7) * 6;
          ctx.fillStyle = fxRgba(col, 0.75 * fade);
          ctx.beginPath();
          ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Crisp 2-ring detonation + radial shrapnel
        const ring1 = targetRadius * (0.35 + impactP * 1.25);
        const ring2 = targetRadius * (0.2 + impactP * 0.8);
        ctx.strokeStyle = fxRgba(col, 0.9 * fade);
        ctx.lineWidth = 3.5 * (1 - impactP * 0.6);
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, ring1, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = fxRgba('#ffffff', 0.85 * fade);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, ring2, 0, Math.PI * 2);
        ctx.stroke();

        v.particles.forEach((pt, idx) => {
          const px = v.dx + Math.cos(pt.ang) * pt.speed * impactP * 1.05;
          const py = v.dy + Math.sin(pt.ang) * pt.speed * impactP * 1.05;
          ctx.fillStyle = fxRgba(idx % 3 === 0 ? '#ffffff' : col, fade);
          ctx.beginPath();
          ctx.arc(px, py, pt.size * (1 - impactP * 0.45), 0, Math.PI * 2);
          ctx.fill();
        });
      }
    } else if (v.vfxType === 'burst') {
      // 3-Stage Cinematic Explosion: white flash -> billowing elemental cloud lobes -> dual shockwaves + embers
      const easeOut = 1 - Math.pow(1 - p, 2.4);
      const blastR = targetRadius + gs * 1.65 * easeOut;

      // Billowing cloud lobes around center
      const lobeCount = 7;
      for (let l = 0; l < lobeCount; l++) {
        const la = (Math.PI * 2 * l) / lobeCount + p * 0.5;
        const ld = blastR * 0.36 * easeOut;
        const lx = v.dx + Math.cos(la) * ld;
        const ly = v.dy + Math.sin(la) * ld;
        const lr = blastR * (0.48 + (l % 2) * 0.14);
        const lGrad = ctx.createRadialGradient(lx, ly, 2, lx, ly, lr);
        lGrad.addColorStop(0, fxRgba('#ffffff', 0.42 * fade));
        lGrad.addColorStop(0.42, fxRgba(col, 0.48 * fade));
        lGrad.addColorStop(1, fxRgba(col, 0));
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }

      // White-hot core flash in first 35%
      if (p < 0.4) {
        const flashFade = 1 - p / 0.4;
        const cGrad = ctx.createRadialGradient(v.dx, v.dy, 1, v.dx, v.dy, targetRadius * 1.2);
        cGrad.addColorStop(0, fxRgba('#ffffff', 0.95 * flashFade));
        cGrad.addColorStop(1, fxRgba(col, 0));
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, targetRadius * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dual expanding shockwave rings
      ctx.strokeStyle = fxRgba(col, 0.9 * fade);
      ctx.lineWidth = 4 * (1 - p * 0.55);
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, blastR * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = fxRgba('#ffffff', 0.65 * fade);
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, blastR * 0.64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Embers & debris sparks
      v.particles.forEach((pt, idx) => {
        const px = v.dx + Math.cos(pt.ang) * pt.speed * p * 1.38;
        const py = v.dy + Math.sin(pt.ang) * pt.speed * p * 1.38 - p * gs * 0.25;
        ctx.fillStyle = fxRgba(idx % 4 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'slash') {
      // Tapered glowing crescent blade-wave + cross-cut glint + directional hit sparks
      const baseAng = Math.hypot(v.dx - v.sx, v.dy - v.sy) > 2 ? Math.atan2(v.dy - v.sy, v.dx - v.sx) : -Math.PI * 0.25;
      const arcR = targetRadius * (1.1 + p * 0.35);
      const sweepStart = baseAng - 1.35 + p * 0.6;
      const sweepEnd = baseAng - 0.55 + p * 1.85;

      // Outer energy crescent
      ctx.strokeStyle = fxRgba(col, 0.45 * fade);
      ctx.lineWidth = 16 * (1 - p * 0.55);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, arcR, sweepStart, sweepEnd);
      ctx.stroke();

      // Main colored blade arc
      ctx.strokeStyle = fxRgba(col, 0.92 * fade);
      ctx.lineWidth = 7 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, arcR, sweepStart + 0.15, sweepEnd);
      ctx.stroke();

      // Razor white edge
      ctx.strokeStyle = fxRgba('#ffffff', 0.98 * fade);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, arcR + 1.5, sweepStart + 0.25, sweepEnd);
      ctx.stroke();

      // Cross-cut impact star flash
      if (p > 0.15 && p < 0.7) {
        const xf = Math.sin(((p - 0.15) / 0.55) * Math.PI);
        const len = targetRadius * 0.95 * xf;
        ctx.strokeStyle = fxRgba('#ffffff', 0.9 * xf);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(v.dx - Math.cos(baseAng + 0.7) * len, v.dy - Math.sin(baseAng + 0.7) * len);
        ctx.lineTo(v.dx + Math.cos(baseAng + 0.7) * len, v.dy + Math.sin(baseAng + 0.7) * len);
        ctx.stroke();
      }

      v.particles.forEach((pt, idx) => {
        const px = v.dx + Math.cos(pt.ang) * pt.speed * p * 0.95;
        const py = v.dy + Math.sin(pt.ang) * pt.speed * p * 0.95;
        ctx.fillStyle = fxRgba(idx % 2 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'shield') {
      // Interlocking hexagonal rune-barrier dome + rotating geometric ward arcs
      const domeR = targetRadius * (0.7 + 0.58 * Math.min(1, p * 2.2));
      const grad = ctx.createRadialGradient(v.dx, v.dy, domeR * 0.15, v.dx, v.dy, domeR * 1.2);
      grad.addColorStop(0, fxRgba(col, 0.06 * fade));
      grad.addColorStop(0.68, fxRgba(col, 0.42 * fade));
      grad.addColorStop(1, fxRgba('#ffffff', 0.85 * fade));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, domeR * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Rotating hexagon lattice
      ctx.save();
      ctx.translate(v.dx, v.dy);
      ctx.rotate(p * 1.6);
      ctx.strokeStyle = fxRgba('#ffffff', 0.75 * fade);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let h = 0; h < 6; h++) {
        const ha = (Math.PI * 2 * h) / 6;
        const hx = Math.cos(ha) * domeR * 0.92;
        const hy = Math.sin(ha) * domeR * 0.92;
        if (h === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Counter-rotating segmented ward ring
      ctx.strokeStyle = fxRgba(col, 0.9 * fade);
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = p * 55;
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, domeR * 1.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      v.particles.forEach(pt => {
        const a = pt.ang + p * 3.8;
        const px = v.dx + Math.cos(a) * domeR * 1.12;
        const py = v.dy + Math.sin(a) * domeR * 1.12;
        ctx.fillStyle = fxRgba('#ffffff', fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'heal') {
      // Warm ground bloom + twin rising light ribbons + floating glowing "+" healing crosses
      const ringR = targetRadius * (0.75 + p * 0.65);
      const gGrad = ctx.createRadialGradient(v.dx, v.dy, 2, v.dx, v.dy, ringR);
      gGrad.addColorStop(0, fxRgba('#ffffff', 0.45 * fade));
      gGrad.addColorStop(0.55, fxRgba(col, 0.35 * fade));
      gGrad.addColorStop(1, fxRgba(col, 0));
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, ringR, 0, Math.PI * 2);
      ctx.fill();

      // Twin rising spiral ribbons
      for (let rIdx = 0; rIdx < 2; rIdx++) {
        ctx.strokeStyle = fxRgba(rIdx === 0 ? col : '#ffffff', 0.85 * fade);
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const t = s / 18;
          const ang = t * Math.PI * 3 + p * 8 + rIdx * Math.PI;
          const rx = v.dx + Math.cos(ang) * targetRadius * (0.85 - t * 0.25);
          const ry = v.dy + targetRadius * 0.35 - t * gs * 1.35 * Math.min(1, p * 1.6);
          if (s === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();
      }

      // Floating "+" sparkles
      v.particles.slice(0, 14).forEach((pt, idx) => {
        const px = v.dx + pt.offsetX * 1.25 + Math.sin(p * 6 + pt.phase) * 5;
        const py = v.dy + pt.offsetY * 0.7 - p * gs * 1.15;
        const sz = 4.5 * (1 - p * 0.3);
        ctx.strokeStyle = fxRgba(idx % 2 === 0 ? '#ffffff' : col, fade);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - sz, py);
        ctx.lineTo(px + sz, py);
        ctx.moveTo(px, py - sz);
        ctx.lineTo(px, py + sz);
        ctx.stroke();
      });
    } else if (v.vfxType === 'aura') {
      // Rotating arcane glyph / rune ring + shimmering upward motes
      const ringR = targetRadius * (0.85 + p * 0.45);
      ctx.save();
      ctx.translate(v.dx, v.dy);
      ctx.rotate(p * 2.4);
      ctx.strokeStyle = fxRgba(col, 0.85 * fade);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = fxRgba('#ffffff', 0.7 * fade);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, ringR * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 8 radial rune ticks
      for (let t = 0; t < 8; t++) {
        const a = (Math.PI * 2 * t) / 8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * ringR * 0.76, Math.sin(a) * ringR * 0.76);
        ctx.lineTo(Math.cos(a) * ringR * 1.06, Math.sin(a) * ringR * 1.06);
        ctx.stroke();
      }
      ctx.restore();

      v.particles.forEach((pt, idx) => {
        const px = v.dx + pt.offsetX * 1.3 + Math.sin(p * 5 + pt.phase) * 6;
        const py = v.dy + pt.offsetY - p * gs * 0.9;
        ctx.fillStyle = fxRgba(idx % 3 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * (1 - p * 0.35), 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'vortex') {
      // Swirling dark-core maelstrom at target + 4 curved soul-siphon tendrils back to caster
      const coreR = targetRadius * (1.2 - p * 0.4);
      for (let arm = 0; arm < 3; arm++) {
        const startA = p * 7 + (Math.PI * 2 * arm) / 3;
        ctx.strokeStyle = fxRgba(arm === 0 ? '#ffffff' : col, 0.85 * fade);
        ctx.lineWidth = arm === 0 ? 2 : 3.2;
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, coreR * (0.7 + arm * 0.16), startA, startA + Math.PI * 1.15);
        ctx.stroke();
      }

      // 4 curved siphon ribbons traveling from target -> caster
      const dist = Math.hypot(v.sx - v.dx, v.sy - v.dy) || 1;
      const perpX = -(v.sy - v.dy) / dist;
      const perpY = (v.sx - v.dx) / dist;
      for (let r = 0; r < 4; r++) {
        const side = r % 2 === 0 ? 1 : -1;
        const amp = gs * (0.28 + r * 0.1) * side;
        ctx.strokeStyle = fxRgba(r === 0 ? '#ffffff' : col, 0.65 * fade);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let s = 0; s <= 16; s++) {
          const t = (s / 16) * Math.min(1, p * 1.5);
          const swirl = Math.sin(t * Math.PI * 2 + p * 10 + r) * amp * Math.sin(t * Math.PI);
          const px = v.dx + (v.sx - v.dx) * t + perpX * swirl;
          const py = v.dy + (v.sy - v.dy) * t + perpY * swirl;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      v.particles.forEach((pt, idx) => {
        const t = Math.min(1, Math.max(0, p * 1.25 - (idx % 6) * 0.04));
        const swirl = Math.sin(t * Math.PI * 2 + pt.phase) * gs * 0.35 * (1 - t);
        const px = v.dx + (v.sx - v.dx) * t + perpX * swirl;
        const py = v.dy + (v.sy - v.dy) * t + perpY * swirl;
        ctx.fillStyle = fxRgba(idx % 3 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'teleport') {
      // Collapsing origin portal + vertical blink pillar + erupting destination portal
      const p1R = Math.max(4, targetRadius * (1.25 - p * 0.95));
      const p2R = Math.max(4, targetRadius * (0.25 + p * 1.05));
      [ { x: v.sx, y: v.sy, r: p1R }, { x: v.dx, y: v.dy, r: p2R } ].forEach((ptl, idx) => {
        const g = ctx.createRadialGradient(ptl.x, ptl.y, 1, ptl.x, ptl.y, ptl.r * 1.2);
        g.addColorStop(0, fxRgba('#ffffff', 0.7 * fade));
        g.addColorStop(0.5, fxRgba(col, 0.45 * fade));
        g.addColorStop(1, fxRgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ptl.x, ptl.y, ptl.r * 1.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = fxRgba(idx === 0 ? col : '#ffffff', 0.9 * fade);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ptl.x, ptl.y, ptl.r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Afterimage warp streak
      ctx.strokeStyle = fxRgba(col, 0.65 * fade);
      ctx.lineWidth = 4 * (1 - p * 0.6);
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(v.sx, v.sy);
      ctx.lineTo(v.dx, v.dy);
      ctx.stroke();
      ctx.setLineDash([]);

      v.particles.forEach((pt, idx) => {
        const originX = idx % 2 === 0 ? v.sx : v.dx;
        const originY = idx % 2 === 0 ? v.sy : v.dy;
        const px = originX + Math.cos(pt.ang) * pt.speed * p * 0.9;
        const py = originY + Math.sin(pt.ang) * pt.speed * p * 0.9;
        ctx.fillStyle = fxRgba(idx % 3 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'summon') {
      // Glowing summoning pentagram/star circle + jagged erupting ground spikes/roots + rising motes
      const ringR = targetRadius * 1.2;
      ctx.save();
      ctx.translate(v.dx, v.dy);
      ctx.rotate(p * 1.5);
      ctx.strokeStyle = fxRgba(col, 0.9 * fade);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner 5-point summoning star
      ctx.strokeStyle = fxRgba('#ffffff', 0.72 * fade);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
        const sx = Math.cos(a) * ringR * 0.92;
        const sy = Math.sin(a) * ringR * 0.92;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      // Erupting jagged spikes / tendrils
      const spikeCount = 8;
      for (let s = 0; s < spikeCount; s++) {
        const a = (Math.PI * 2 * s) / spikeCount + p * 0.35;
        const baseR = ringR * 0.42;
        const tipR = ringR * (0.65 + Math.sin(p * Math.PI) * 0.85);
        ctx.strokeStyle = fxRgba(s % 2 === 0 ? col : '#ffffff', fade);
        ctx.lineWidth = 3.6 * (1 - p * 0.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(v.dx + Math.cos(a) * baseR, v.dy + Math.sin(a) * baseR);
        ctx.lineTo(v.dx + Math.cos(a) * tipR, v.dy + Math.sin(a) * tipR);
        ctx.stroke();
      }

      v.particles.forEach((pt, idx) => {
        const px = v.dx + pt.offsetX * 1.3;
        const py = v.dy + pt.offsetY - p * gs * 0.85;
        ctx.fillStyle = fxRgba(idx % 3 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'bite') {
      // Snapping upper & lower fang jaws chomping onto the target + crimson/spark bite marks
      const jawOpen = Math.max(0, Math.sin(Math.min(1, p * 1.45) * Math.PI));
      const snapAngle = (1 - jawOpen) * 0.62;
      const baseAng = Math.hypot(v.dx - v.sx, v.dy - v.sy) > 2 ? Math.atan2(v.dy - v.sy, v.dx - v.sx) : 0;
      const jawR = targetRadius * 1.08;
      const biteCol = col === '#38bdf8' ? '#f43f5e' : col;

      [-1, 1].forEach(dir => {
        ctx.save();
        ctx.translate(v.dx, v.dy);
        ctx.rotate(baseAng + dir * snapAngle);

        // Curved jaw arc
        ctx.strokeStyle = fxRgba(biteCol, 0.9 * fade);
        ctx.lineWidth = 4.2 * (1 - p * 0.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, jawR, -0.55, 0.55);
        ctx.stroke();

        // Sharp triangular teeth along the jaw
        const toothCount = 5;
        for (let t = 0; t < toothCount; t++) {
          const frac = (t / (toothCount - 1)) * 2 - 1;
          const ta = frac * 0.46;
          const outerX = Math.cos(ta) * jawR;
          const outerY = Math.sin(ta) * jawR;
          const tipX = Math.cos(ta) * (jawR - gs * 0.22);
          const tipY = Math.sin(ta) * (jawR - gs * 0.22);
          const sideA = ta + (t % 2 === 0 ? 0.08 : -0.08);
          const bx = Math.cos(sideA) * jawR;
          const by = Math.sin(sideA) * jawR;

          ctx.fillStyle = fxRgba('#f8fafc', 0.95 * fade);
          ctx.beginPath();
          ctx.moveTo(outerX, outerY);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(bx, by);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      });

      v.particles.slice(0, 14).forEach((pt, idx) => {
        const px = v.dx + Math.cos(pt.ang) * pt.speed * p * 0.7;
        const py = v.dy + Math.sin(pt.ang) * pt.speed * p * 0.7;
        ctx.fillStyle = fxRgba(idx % 2 === 0 ? '#fda4af' : biteCol, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (v.vfxType === 'arrow') {
      // Flying arrow with wooden shaft, fletched tail feathers, pointed arrowhead & impact thud
      const travel = Math.min(1, p * 2.2);
      const ax = v.sx + (v.dx - v.sx) * travel;
      const ay = v.sy + (v.dy - v.sy) * travel;
      const ang = Math.atan2(v.dy - v.sy, v.dx - v.sx);
      const shaftLen = Math.min(gs * 0.55, Math.hypot(v.dx - v.sx, v.dy - v.sy) * 0.45);
      const tailX = ax - Math.cos(ang) * shaftLen;
      const tailY = ay - Math.sin(ang) * shaftLen;

      if (travel < 1) {
        // Motion wind streak
        ctx.strokeStyle = fxRgba(col, 0.45 * fade);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tailX - Math.cos(ang) * 14, tailY - Math.sin(ang) * 14);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        // Wooden arrow shaft
        ctx.strokeStyle = fxRgba('#d97706', 0.95 * fade);
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(ax, ay);
        ctx.stroke();

        // Pointed arrowhead
        const headLen = 9;
        ctx.fillStyle = fxRgba('#f8fafc', 0.98 * fade);
        ctx.beginPath();
        ctx.moveTo(ax + Math.cos(ang) * 3, ay + Math.sin(ang) * 3);
        ctx.lineTo(ax - Math.cos(ang - 0.52) * headLen, ay - Math.sin(ang - 0.52) * headLen);
        ctx.lineTo(ax - Math.cos(ang + 0.52) * headLen, ay - Math.sin(ang + 0.52) * headLen);
        ctx.closePath();
        ctx.fill();

        // Fletching feathers at tail
        ctx.strokeStyle = fxRgba(col, 0.9 * fade);
        ctx.lineWidth = 2;
        [-0.55, 0.55].forEach(fa => {
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(tailX - Math.cos(ang + fa) * 7, tailY - Math.sin(ang + fa) * 7);
          ctx.stroke();
        });
      } else {
        const impP = Math.min(1, (p - 0.45) / 0.55);
        ctx.strokeStyle = fxRgba(col, 0.85 * fade);
        ctx.lineWidth = 2.5 * (1 - impP * 0.5);
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, targetRadius * (0.25 + impP * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (v.vfxType === 'spit') {
      // Viscous spit / acid / venom glob stream with trailing droplets & splat ring
      const travel = Math.min(1, p * 2.1);
      const sx2 = v.sx + (v.dx - v.sx) * travel;
      const sy2 = v.sy + (v.dy - v.sy) * travel;
      const spitCol = col === '#38bdf8' ? '#84cc16' : col;

      if (travel < 1) {
        const droplets = 5;
        for (let d = 0; d < droplets; d++) {
          const dt = Math.max(0, travel - d * 0.08);
          const dx2 = v.sx + (v.dx - v.sx) * dt + Math.sin(p * 24 + d * 2) * 3.5;
          const dy2 = v.sy + (v.dy - v.sy) * dt + Math.cos(p * 24 + d * 2) * 3.5;
          const rGlob = Math.max(2.5, (8 - d * 1.2));
          ctx.fillStyle = fxRgba(d === 0 ? '#ecfccb' : spitCol, 0.9 * fade);
          ctx.beginPath();
          ctx.arc(dx2, dy2, rGlob, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const splatP = Math.min(1, (p - 0.47) / 0.53);
        const splatR = targetRadius * (0.3 + splatP * 1.15);
        ctx.fillStyle = fxRgba(spitCol, 0.32 * fade);
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, splatR, 0, Math.PI * 2);
        ctx.fill();

        v.particles.slice(0, 14).forEach((pt, idx) => {
          const px = v.dx + Math.cos(pt.ang) * pt.speed * splatP * 0.9;
          const py = v.dy + Math.sin(pt.ang) * pt.speed * splatP * 0.9;
          ctx.fillStyle = fxRgba(idx % 2 === 0 ? '#ecfccb' : spitCol, fade);
          ctx.beginPath();
          ctx.arc(px, py, pt.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    } else {
      // nova: Triple staggered concentric sonic / shockwave rings + radial crest sparks
      const ring1 = targetRadius * 0.4 + gs * 1.75 * p;
      const ring2 = targetRadius * 0.3 + gs * 1.35 * Math.max(0, p - 0.1);
      const ring3 = targetRadius * 0.25 + gs * 0.95 * Math.max(0, p - 0.2);

      ctx.strokeStyle = fxRgba(col, 0.92 * fade);
      ctx.lineWidth = 5.5 * (1 - p * 0.6);
      ctx.beginPath();
      ctx.arc(v.dx, v.dy, ring1, 0, Math.PI * 2);
      ctx.stroke();

      if (p > 0.1) {
        ctx.strokeStyle = fxRgba('#ffffff', 0.82 * fade);
        ctx.lineWidth = 3 * (1 - p * 0.5);
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, ring2, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (p > 0.2) {
        ctx.strokeStyle = fxRgba(col, 0.65 * fade);
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(v.dx, v.dy, ring3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      v.particles.forEach((pt, idx) => {
        const px = v.dx + Math.cos(pt.ang) * ring1;
        const py = v.dy + Math.sin(pt.ang) * ring1;
        ctx.fillStyle = fxRgba(idx % 2 === 0 ? '#ffffff' : col, fade);
        ctx.beginPath();
        ctx.arc(px, py, pt.size * 0.9, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();
  }

}

