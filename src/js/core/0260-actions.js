/* ---------- Actions ---------- */
function viewCenterCell() {
  const r = $('#wrap').getBoundingClientRect(), m = state.map;
  const bx = (r.width / 2 - view.tx) / view.s, by = (r.height / 2 - view.ty) / view.s;
  const start = { x: Math.max(0, Math.floor((bx - m.offX) / m.cell)), y: Math.max(0, Math.floor((by - m.offY) / m.cell)) };
  const taken = (x, y) => state.tokens.some(t => x < t.x + t.size && x + 1 > t.x && y < t.y + t.size && y + 1 > t.y);
  for (let r2 = 0; r2 < 40; r2++) for (let dy = -r2; dy <= r2; dy++) for (let dx = -r2; dx <= r2; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r2) continue;
    const x = start.x + dx, y = start.y + dy; if (x >= 0 && y >= 0 && !taken(x, y)) return { x, y };
  }
  return start;
}
// Random crawler names (first + last), never repeating a name already on the board
const NAME_FIRST = ['Aaliyah','Abe','Ada','Alejandro','Amara','Andre','Ari','Bea','Bodhi','Brenda','Caleb','Camila','Chen','Dante','Darnell','Delia','Dev','Dolores',
  'Eli','Elena','Ezra','Farah','Felix','Gabe','Gloria','Hank','Hana','Imani','Isaac','Ivy','Jamal','Jasmine','Javier','Jun','Kai','Keisha','Kenji','Lena','Leo',
  'Lupe','Malik','Marisol','Milo','Nadia','Nico','Nora','Omar','Opal','Priya','Quinn','Rafael','Rosa','Ruth','Sam','Selena','Silas','Tamsin','Theo','Tomas',
  'Uma','Val','Wade','Wren','Xavier','Yara','Yusuf','Zara','Zeke'];
const NAME_LAST = ['Abara','Becker','Castillo','Dubois','Ellison','Fenwick','Garza','Hale','Iwata','Jensen','Kowalski','Lindqvist','Mbeki','Novak','Okafor','Pham',
  'Quintero','Reyes','Sato','Thorne','Underwood','Vance','Whitfield','Xiong','Yilmaz','Zamora','Brandt','Calloway','Delacroix','Esposito','Farrow','Gutierrez',
  'Hollis','Ibarra','Kincaid','Larkin','Moreau','Nakamura','Osei','Petrov','Ramsey','Solano','Tran','Varga','Wexler','Yoon'];
