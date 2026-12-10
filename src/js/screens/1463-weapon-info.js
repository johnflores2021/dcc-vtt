/* ---------- v.0270 (GM request): an attack made with a weapon says which weapon, and what it does ----------
   A Skill attack (Handgun, Longsword…) is made with a particular weapon, and weapons can have their own tricks (the Flintlock
   of the Gator's crocodile, the Deathroll's pair bonus). The crawler now sees which one:
   • the attack's tooltip on the deck and GM Inspect has a Weapon section: its name, what it does (its notes), whether a
     handgun is loaded;
   • two weapons of the same Skill each get their own icon, labelled with the weapon (see 1406);
   • the roll card and the log say "Handgun (Flintlock of the Gator) vs Goblin". */
attackTip = (orig => function (t, a) {
  const h = orig.apply(this, arguments), w = t && a && (itemOf(t, a.itemId || '') || itemOf(t, a.swapId || '')); if (!w) return h;
  const sec = `<div class="tp-w"><b>🗡 ${esc(w.name)}</b>${isGun(w) ? ` <span class="tp-tag ${w.empty ? 'warn' : ''}">${w.empty ? 'Empty: reload first' : 'Loaded'}</span>` : ''}${w.notes ? `<div class="tp-n">${esc(tclip(w.notes, 220))}</div>` : ''}</div>`;
  return h.replace('</div>', '</div>' + sec); // right under the heading
})(attackTip);
startRoll = (orig => function (opts) {
  const k = opts && opts.kind === 'attack' && opts.ctx && opts.ctx.attack, c = k && tok(opts.crawlerId), w = c && (itemOf(c, k.itemId || '') || itemOf(c, k.swapId || ''));
  if (w && opts.label != null && !String(opts.label).includes(w.name)) opts = { ...opts, label: / vs /.test(opts.label) ? String(opts.label).replace(/ vs /, ` (${w.name}) vs `) : `${opts.label} (${w.name})` };
  return orig.call(this, opts);
})(startRoll);
document.head.insertAdjacentHTML('beforeend', `<style>.tp-w { margin: 4px 0 6px; padding: 5px 7px; border-radius: 6px; background: #0f172a; border: 1px solid #334155 } .tp-w .tp-n { margin-top: 3px } .tp-tag.warn { background: #78350f; color: #fde68a }</style>`);
