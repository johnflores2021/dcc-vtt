/* ---------- v.0333: Scrapyard skin — painted rusty-metal frames, plates and switches (menus pass, phase 1) ----------
   Toggles → Scrapyard skin puts body.skinScrap on the page (v.0334: on unless turned off). Panels, menus, pop-ups, buttons, tabs, drop-downs and the ON/OFF
   switches get painted art from assets/skin/ (9-slice border-image, so one frame fits any size). The System AI's own voice
   (the whole top bar, roll card, toasts, banners) keeps its holo glow when the System AI skin is on too: that's the hybrid.
   Pieces are half-size cuts of the frames sheet; slice numbers are in those pixels. */
skinApply = (orig => function () { orig.apply(this, arguments); document.body.classList.toggle('skinScrap', !state.scrapOff); })(skinApply);
document.head.insertAdjacentHTML('beforeend', `<style>
  /* Frames draw over each box's own edge (border-image width + outset), so nothing on screen moves or resizes. */
  body.skinScrap{ --scrapFill:linear-gradient(180deg,#1a1714,#100f0d); --scrapText:#efe2c8; --brass:#e7c27a }
  /* panels: thin worn-steel card frame */
  body.skinScrap .sec{border-color:transparent;border-image:url(assets/skin/skin-frame-card.png) 16 / 11px / 3px stretch;border-radius:0;background:var(--scrapFill);box-shadow:none}
  body.skinScrap .sec h3{font:800 12.5px var(--ui2,var(--hud));text-transform:uppercase;letter-spacing:.1em;color:var(--brass);text-shadow:0 1px 0 #000}
  body.skinScrap .sec h3::before{content:none}
  /* map toolbars and drop-down menus: heavy riveted frame */
  body.skinScrap .mt-bar,body.skinScrap .tb-drop{border-color:transparent;border-image:url(assets/skin/skin-frame-panel.png) 46 / 12px / 6px stretch;border-radius:0;background:var(--scrapFill);box-shadow:0 10px 26px rgba(0,0,0,.55)}
  /* pop-ups: iron window frame, bolt-head close button */
  body.skinScrap .mdl-card{border-color:transparent;border-image:url(assets/skin/skin-frame-modal.png) 52 / 24px / 8px stretch;border-radius:0;background:var(--scrapFill);box-shadow:0 30px 80px rgba(0,0,0,.75)}
  body.skinScrap .mdl-x{border:0!important;border-image:none!important;background:url(assets/skin/skin-btn-close.png) center/contain no-repeat!important;
    font-size:0!important;color:transparent!important;box-shadow:none!important;filter:drop-shadow(0 2px 2px #000)}
  body.skinScrap .mdl-x *{display:none}
  /* buttons (not the top bar, which stays System AI holo): dark scratched plate; primary / selected: brass; pressed: sunken */
  body.skinScrap button:not(.tb-item):not(.mdl-x):not(.token):not(.die):not(#topbar *){
    border-color:transparent!important;border-image:url(assets/skin/skin-btn.png) 36 fill / 5px stretch!important;border-radius:0!important;
    background:transparent!important;color:var(--scrapText);box-shadow:none!important;text-shadow:0 1px 1px #000}
  body.skinScrap button:is(.pri,.on,.amber):not(.tb-item):not(#topbar *),body.skinScrap .mt-btn.on{
    border-image:url(assets/skin/skin-btn-primary.png) 36 fill / 5px stretch!important;color:#2a1704!important;text-shadow:0 1px 0 rgba(255,236,190,.45)}
  body.skinScrap button:not(.tb-item):not(.mdl-x):not(#topbar *):active:not(:disabled){border-image:url(assets/skin/skin-btn-pressed.png) 36 fill / 5px stretch!important;transform:translateY(1px)}
  body.skinScrap button:not(.tb-item):not(.mdl-x):not(#topbar *):hover:not(:disabled){filter:brightness(1.18)}
  body.skinScrap button:not(#topbar *):disabled{filter:grayscale(.6) brightness(.7)}
  /* side-panel tabs */
  body.skinScrap #tabs{background:#0e0d0b}
  body.skinScrap #tabs button:not(.on){color:#cdbb98!important}
  /* drop-downs: leather strip with metal ends */
  body.skinScrap select:not(#topbar *){border-color:transparent;border-image:url(assets/skin/skin-dropdown.png) 20 26 fill / 6px 9px stretch;border-radius:0;background:transparent;color:var(--scrapText)}
  body.skinScrap select option{background:#1a1714;color:var(--scrapText)}
  /* menu entries stay flat; their ON/OFF pill becomes the painted lever switch */
  body.skinScrap .tb-drop{min-width:300px}
  body.skinScrap .tb-item{border-radius:0}
  body.skinScrap .tb-item:hover:not(:disabled){background:rgba(231,194,122,.08);border-color:rgba(231,194,122,.25)}
  body.skinScrap .tb-state{width:44px;height:20px;flex:none;border:0;padding:0;font-size:0;color:transparent;background:url(assets/skin/skin-toggle-off.png) center/contain no-repeat}
  body.skinScrap .tb-item.on .tb-state{background-image:url(assets/skin/skin-toggle-on.png)}
</style>`);
