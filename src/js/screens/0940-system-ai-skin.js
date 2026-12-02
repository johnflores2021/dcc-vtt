/* ---------- v.0063: System AI skin — body.skinAI on every screen (GM, TV, deck); tokens that lose HB flash red ---------- */
const skinOn = () => !state.skinOff;
function skinApply() { document.body.classList.toggle('skinAI', skinOn()); try { juice(); } catch (e) { console.warn('juice', e); } } // v.0064: the hit flash moved to juice()
renderBoard = (orig => function (...a) { const r = orig(...a); try { skinApply(); } catch (e) { console.warn('skin', e); } return r; })(renderBoard);
renderDeck = (orig => function (...a) { const r = orig(...a); try { skinApply(); } catch (e) { console.warn('skin', e); } return r; })(renderDeck);

