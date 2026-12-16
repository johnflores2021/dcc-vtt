/* ---------- v.0348: System AI Game Show skin — one look for the whole app (UI polish, phase 1) ----------
   Toggles → Game Show skin puts body.skinShow on the page (on unless turned off) and switches the Scrapyard skin off
   while it's on. Everything — the top bar too — gets textured art from assets/skin/show-*.png (drawn by
   tools/make_show_skin.py): dark hex-plate buttons with a cyan neon rim, gold "game show" primary buttons, red danger
   buttons, chamfered frames with gold corner brackets, tabs, switches, drop-downs, and WoW-style unit frames
   (chrome portrait ring, textured health trough) for the GM's Party and Hostiles strips.
   v.0349: the plain, gold, red and pressed buttons are now cut from the GM's own Gemini-made button
   (tools/cut_gemini_button.py), and the Party / Hostiles / selected unit frames from their Gemini-made unit
   frame (tools/cut_gemini_frame.py: cyan parts go red for Hostiles, gold for the selected card; the gold brackets stay), the portrait ring from their Gemini-made chrome ring, and the card / panel / pop-up frames from their
   Gemini-made square frame with gold corners (tools/cut_gemini_panel.py; the gloss band is taken out of the stretching middle). Art is drawn at 2x: slice numbers are image pixels, border widths are half of them. */
skinApply = (orig => function () {
  orig.apply(this, arguments);
  const on = !state.showOff;
  document.body.classList.toggle('skinShow', on);
  if (on) document.body.classList.remove('skinScrap');
})(skinApply);
document.head.insertAdjacentHTML('beforeend', `<style>
  body.skinShow{ --showText:#e3f6fb; --showDim:#9fb6c4; --showGold:#fcd34d; --showFill:linear-gradient(180deg,#0e1420,#070a11) }
  /* ---- buttons: everything that is a plain button, top bar included ---- */
  body.skinShow :is(button,.tb-btn,.tb-pill):not(.tb-item):not(.mdl-x):not(.token):not(.die):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button){
    border-color:transparent!important;border-image:url(assets/skin/show-btn.png) 40 fill / 9px stretch!important;
    border-radius:0!important;background:transparent!important;color:var(--showText);box-shadow:none!important;text-shadow:0 1px 2px #000;
    transition:filter .12s,transform .06s}
  body.skinShow :is(button,.tb-btn,.tb-pill):is(.pri,.on,.amber,.amber-o,.allSet):not(.tb-item):not(.mdl-x):not(.token):not(.die):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button),
  body.skinShow.skinShow .mt-btn.on:not(.tb-item):not(.mdl-x):not(.token):not(.die):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button),body.skinShow.skinShow .tb-menu[open] > .tb-btn:not(.tb-item):not(.mdl-x):not(.token):not(.die):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button){
    border-image:url(assets/skin/show-btn-primary.png) 40 fill / 9px stretch!important;color:#fff1c2!important;text-shadow:0 0 8px rgba(252,191,36,.55),0 1px 2px #000}
  body.skinShow :is(button,.tb-btn,.tb-pill):is(.rose,.danger,.bad,.red):not(.tb-item):not(.mdl-x):not(.token):not(.die):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button){
    border-image:url(assets/skin/show-btn-danger.png) 40 fill / 9px stretch!important;color:#ffe4ea!important}
  body.skinShow :is(button,.tb-btn):not(.tb-item):not(.mdl-x):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button):hover:not(:disabled){filter:brightness(1.22) drop-shadow(0 0 6px rgba(34,211,238,.35))}
  body.skinShow :is(button,.tb-btn):not(.tb-item):not(.mdl-x):not(.dk-card):not(.abBtn):not(.beltSlot):not(#tabs button):not(.pri):not(.on):not(.amber):active:not(:disabled){
    border-image:url(assets/skin/show-btn-pressed.png) 40 fill / 9px stretch!important;transform:translateY(1px)}
  body.skinShow button:disabled{filter:grayscale(.7) brightness(.65)}
  body.skinShow .mt-btn.on-soft{filter:brightness(1.25) saturate(1.3)}
  /* ---- frames ---- */
  body.skinShow .sec{border-color:transparent;border-image:url(assets/skin/show-frame-card.png) 46 fill / 20px / 3px stretch;border-radius:0;background:transparent;box-shadow:none}
  body.skinShow .sec h3{font:700 13px var(--ui2,var(--hud));text-transform:uppercase;letter-spacing:.12em;color:var(--showGold);text-shadow:0 0 8px rgba(252,211,77,.35),0 1px 0 #000}
  body.skinShow .sec h3::before{content:none}
  body.skinShow .mt-bar,body.skinShow .tb-drop{border-color:transparent;border-image:url(assets/skin/show-frame-panel.png) 61 fill / 16px / 4px stretch;border-radius:0;background:transparent;box-shadow:0 10px 26px rgba(0,0,0,.6)}
  body.skinShow .mdl-card{border-color:transparent;border-image:url(assets/skin/show-frame-modal.png) 76 fill / 24px / 6px stretch;border-radius:0;background:transparent;box-shadow:0 30px 80px rgba(0,0,0,.75),0 0 40px rgba(34,211,238,.12)}
  body.skinShow .mdl-x{border:0!important;border-image:none!important;background:url(assets/skin/show-btn-close.png) center/contain no-repeat!important;
    font-size:0!important;color:transparent!important;box-shadow:none!important;filter:drop-shadow(0 0 4px rgba(244,63,94,.5))}
  body.skinShow .mdl-x *{display:none}
  /* ---- top bar: a broadcast control desk ---- */
  body.skinShow #topbar{background:linear-gradient(180deg,#0c1220,#060910);border-bottom:0;box-shadow:0 1px 0 rgba(34,211,238,.45),0 6px 18px rgba(0,0,0,.5)}
  /* ---- side-panel tabs ---- */
  body.skinShow #tabs{background:#070a11;gap:3px;padding:6px 6px 0}
  body.skinShow #tabs button{border-color:transparent!important;border-image:url(assets/skin/show-tab.png) 12 12 4 fill / 6px 6px 2px stretch!important;
    border-radius:0!important;background:transparent!important;color:var(--showDim)!important;box-shadow:none!important;font-family:var(--ui2,var(--hud));letter-spacing:.03em;text-transform:uppercase}
  body.skinShow #tabs button.on{border-image:url(assets/skin/show-tab-on.png) 12 12 4 fill / 6px 6px 2px stretch!important;color:#e6fbff!important;text-shadow:0 0 8px rgba(34,211,238,.7)}
  body.skinShow #tabs button:hover:not(.on){color:var(--showText)!important;filter:brightness(1.2)}
  /* ---- drop-downs and switches ---- */
  body.skinShow select{border-color:transparent;border-image:url(assets/skin/show-dropdown.png) 16 40 16 16 fill / 6px 18px 6px 8px stretch;border-radius:0;background:transparent;color:var(--showText);-webkit-appearance:none;appearance:none;padding-right:22px}
  body.skinShow select option{background:#0c111b;color:var(--showText)}
  body.skinShow .tb-drop{min-width:300px}
  body.skinShow .tb-item{border-radius:0}
  body.skinShow .tb-item:hover:not(:disabled){background:rgba(34,211,238,.08);border-color:rgba(34,211,238,.3)}
  body.skinShow .tb-state{width:44px;height:20px;flex:none;border:0;padding:0;font-size:0;color:transparent;background:url(assets/skin/show-toggle-off.png) center/contain no-repeat}
  body.skinShow .tb-item.on .tb-state{background-image:url(assets/skin/show-toggle-on.png)}
  /* ---- unit frames: GM dock Party and Hostiles ---- */
  body.skinShow .dk-card,body.skinShow .dk-pcard{border-color:transparent!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;
    border-image:url(assets/skin/show-unit-party.png) 92 113 fill / 24px 30px stretch!important}
  body.skinShow .dk-card{border-image-source:url(assets/skin/show-unit-hostile.png)!important;padding:8px 16px 8px 12px!important;min-width:180px;max-width:210px;gap:9px}
  body.skinShow .dk-pcard{width:224px;padding:9px 16px 9px 14px!important;gap:3px}
  body.skinShow :is(.dk-card,.dk-pcard).sel{border-image-source:url(assets/skin/show-unit-sel.png)!important;filter:drop-shadow(0 0 8px rgba(252,211,77,.35))}
  body.skinShow .dk-card.tgt{filter:drop-shadow(0 0 8px rgba(244,63,94,.6))}
  body.skinShow .dk-card:hover,body.skinShow .dk-pcard:hover{filter:brightness(1.15)}
  body.skinShow .dk-pic{position:relative;border:0!important;box-shadow:inset 0 0 0 1px rgba(0,0,0,.6)}
  body.skinShow .dk-pic::after{content:"";position:absolute;inset:-15%;background:url(assets/skin/show-ring.png) center/contain no-repeat;pointer-events:none}
  body.skinShow .dk-card .dk-pic{width:34px!important;height:34px!important;margin:0 2px 0 5px}
  body.skinShow .dk-pcard .dk-pic{width:26px!important;height:26px!important;margin:4px 5px 4px 3px}
  body.skinShow .dk-body b,body.skinShow .dk-ptop b{font:700 13.5px var(--ui2,var(--body));letter-spacing:.03em;color:#f1f8fb;text-shadow:0 1px 2px #000}
  body.skinShow .dk-bar{height:8px;border-radius:0;border:3px solid transparent;border-image:url(assets/skin/show-bar.png) 8 fill / 3px stretch;background:transparent;box-sizing:content-box;margin:0 -3px}
  body.skinShow .dk-bar > i{border-radius:1px;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 0 6px currentColor}
  body.skinShow .dk-pips i{height:8px;border-radius:1px;border-color:#2b3a4f;box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
  body.skinShow .dk-ap{color:var(--showGold);text-shadow:0 0 6px rgba(252,211,77,.4)}
  body.skinShow .dk-label{font:700 12px var(--ui2,var(--hud));letter-spacing:.1em;width:118px}
  body.skinShow .dk-label.hostile{text-shadow:0 0 8px rgba(251,113,133,.5)} body.skinShow .dk-label.party{text-shadow:0 0 8px rgba(103,232,249,.5)}
  body.skinShow #dock{background:linear-gradient(180deg,#080c14,#05070c)}
  body.skinShow .dk-row{border-bottom-color:rgba(34,211,238,.08)}
  /* ---- player deck: the main tab buttons (Combat, Inspect, Skills…) grouped in one framed box (v.0367) ---- */
  body.skinShow.deck .subtabs:has(> button[data-deck="tab"]){border:1px solid transparent;border-image:url(assets/skin/show-frame-card.png) 46 fill / 20px / 3px stretch;
    padding:11px 9px 10px;margin:10px 0 12px;gap:6px;justify-content:center}
  /* v.0368: Combat is a tall button on the left (both rows); the rest sit in even rows of four beside it */
  body.skinShow.deck .subtabs:has(> button[data-deck="tab"]){display:grid;grid-template-columns:.78fr repeat(4,minmax(0,1fr));grid-auto-rows:minmax(40px,auto);gap:7px 5px;align-items:stretch}
  body.skinShow.deck .subtabs > button[data-deck="tab"]{margin:0;width:100%;min-width:0;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;overflow:hidden;text-overflow:clip;font-size:12px;letter-spacing:0;padding-left:1px!important;padding-right:1px!important}
  body.skinShow.deck .subtabs > button[data-deck="tab"] img{width:16px!important;height:16px!important;margin:0!important;flex:none}
  body.skinShow.deck .subtabs > button[data-deck="tab"][data-id="combat"]{grid-row:span 2;flex-direction:column!important;display:flex!important;gap:4px;font-size:11.5px;font-weight:800;letter-spacing:.03em;text-transform:uppercase}
  body.skinShow.deck .subtabs > button[data-deck="tab"][data-id="combat"] .emoWrap{display:flex;flex-direction:column;align-items:center;gap:4px;line-height:1}
  body.skinShow.deck .subtabs > button[data-deck="tab"][data-id="combat"] img{width:28px!important;height:28px!important}
  body.skinShow.deck .subtabs > button[data-deck="tab"] .emoWrap{display:inline-flex;align-items:center;gap:3px}
  /* ---- player deck: health block, stat tiles, belt and quiver strips, icon action slots ---- */
  body.skinShow :is(.deckBars,.packStrip,.tile){border-color:transparent!important;border-image:url(assets/skin/show-frame-card.png) 46 fill / 20px / 3px stretch;border-radius:0!important;background:transparent!important}
  body.skinShow .deckBars{padding:12px 14px}
  body.skinShow .tile b,body.skinShow .tile .v{text-shadow:0 0 8px rgba(34,211,238,.35)}
  body.skinShow .abBtn:not(.beltSlot){border-color:transparent!important;border-radius:0!important;border-image:url(assets/skin/show-btn.png) 40 fill / 9px stretch!important;background:transparent!important}
  body.skinShow .abBtn:not(.beltSlot):hover:not(:disabled){filter:brightness(1.22) drop-shadow(0 0 6px rgba(34,211,238,.45))}
  body.skinShow .abBtn.on,body.skinShow .abBtn.sel{border-image-source:url(assets/skin/show-btn-primary.png)!important}
  /* v.0373: an ability that's active (aiming at a target, or its panel open) is lit up gold and pulses; tap it again to turn it off */
  body.skinShow .abBtn.aiming:not(.beltSlot),body.skinShow .abBtn.on:not(.beltSlot){border-image-source:url(assets/skin/show-btn-primary.png)!important;transform:translateY(-2px);
    animation:abActive 1.3s ease-in-out infinite;box-shadow:none!important}
  @keyframes abActive{0%,100%{filter:drop-shadow(0 0 4px rgba(252,191,36,.55)) brightness(1.1)}50%{filter:drop-shadow(0 0 11px rgba(252,191,36,.95)) brightness(1.3)}}
</style>`);
