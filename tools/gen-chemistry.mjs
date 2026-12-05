// Generates tools/seeds/chemistry.json: element prompts from the table below, plus the
// hand-written compound/molecule prompts in tools/seeds/chemistry-compounds.json.
import fs from 'node:fs';

// Z symbol name category state(at 25 °C, 1 atm: s/l/g)
const TABLE = `
1 H Hydrogen nonmetal g|2 He Helium noble g|3 Li Lithium alkali s|4 Be Beryllium alkaline s|5 B Boron metalloid s|6 C Carbon nonmetal s|7 N Nitrogen nonmetal g|8 O Oxygen nonmetal g|9 F Fluorine halogen g|10 Ne Neon noble g
11 Na Sodium alkali s|12 Mg Magnesium alkaline s|13 Al Aluminium post s|14 Si Silicon metalloid s|15 P Phosphorus nonmetal s|16 S Sulfur nonmetal s|17 Cl Chlorine halogen g|18 Ar Argon noble g|19 K Potassium alkali s|20 Ca Calcium alkaline s
21 Sc Scandium transition s|22 Ti Titanium transition s|23 V Vanadium transition s|24 Cr Chromium transition s|25 Mn Manganese transition s|26 Fe Iron transition s|27 Co Cobalt transition s|28 Ni Nickel transition s|29 Cu Copper transition s|30 Zn Zinc transition s
31 Ga Gallium post s|32 Ge Germanium metalloid s|33 As Arsenic metalloid s|34 Se Selenium nonmetal s|35 Br Bromine halogen l|36 Kr Krypton noble g|37 Rb Rubidium alkali s|38 Sr Strontium alkaline s|39 Y Yttrium transition s|40 Zr Zirconium transition s
41 Nb Niobium transition s|42 Mo Molybdenum transition s|43 Tc Technetium transition s|44 Ru Ruthenium transition s|45 Rh Rhodium transition s|46 Pd Palladium transition s|47 Ag Silver transition s|48 Cd Cadmium transition s|49 In Indium post s|50 Sn Tin post s
51 Sb Antimony metalloid s|52 Te Tellurium metalloid s|53 I Iodine halogen s|54 Xe Xenon noble g|55 Cs Caesium alkali s|56 Ba Barium alkaline s|57 La Lanthanum lanthanide s|58 Ce Cerium lanthanide s|59 Pr Praseodymium lanthanide s|60 Nd Neodymium lanthanide s
61 Pm Promethium lanthanide s|62 Sm Samarium lanthanide s|63 Eu Europium lanthanide s|64 Gd Gadolinium lanthanide s|65 Tb Terbium lanthanide s|66 Dy Dysprosium lanthanide s|67 Ho Holmium lanthanide s|68 Er Erbium lanthanide s|69 Tm Thulium lanthanide s|70 Yb Ytterbium lanthanide s
71 Lu Lutetium lanthanide s|72 Hf Hafnium transition s|73 Ta Tantalum transition s|74 W Tungsten transition s|75 Re Rhenium transition s|76 Os Osmium transition s|77 Ir Iridium transition s|78 Pt Platinum transition s|79 Au Gold transition s|80 Hg Mercury transition l
81 Tl Thallium post s|82 Pb Lead post s|83 Bi Bismuth post s|84 Po Polonium post s|85 At Astatine halogen s|86 Rn Radon noble g|87 Fr Francium alkali s|88 Ra Radium alkaline s|89 Ac Actinium actinide s|90 Th Thorium actinide s
91 Pa Protactinium actinide s|92 U Uranium actinide s|93 Np Neptunium actinide s|94 Pu Plutonium actinide s|95 Am Americium actinide s|96 Cm Curium actinide s|97 Bk Berkelium actinide s|98 Cf Californium actinide s|99 Es Einsteinium actinide s|100 Fm Fermium actinide s
101 Md Mendelevium actinide s|102 No Nobelium actinide s|103 Lr Lawrencium actinide s|104 Rf Rutherfordium transition s|105 Db Dubnium transition s|106 Sg Seaborgium transition s|107 Bh Bohrium transition s|108 Hs Hassium transition s|109 Mt Meitnerium transition s|110 Ds Darmstadtium transition s
111 Rg Roentgenium transition s|112 Cn Copernicium transition s|113 Nh Nihonium post s|114 Fl Flerovium post s|115 Mc Moscovium post s|116 Lv Livermorium post s|117 Ts Tennessine halogen s|118 Og Oganesson noble s`;
// Note: states and categories of the superheavy elements (104+) are predicted, not measured;
// prompts that depend on state leave them out.

const E = TABLE.trim().split(/\n|\|/).map((s) => {
  const [z, sym, name, cat, state] = s.trim().split(/\s+/);
  return { z: +z, sym, name, cat, state };
});
const by = Object.fromEntries(E.map((e) => [e.sym, e]));
const ALIASES = { Al: ['Aluminum'], S: ['Sulphur'], Cs: ['Cesium'], Rg: ['Rontgenium'] };
const WIKI = { Hg: 'Mercury (element)' };
const syms = (s) => s.trim().split(/\s+/).map((x) => { if (!by[x]) throw new Error('bad symbol ' + x); return by[x]; });

const P = [];
const add = (id, text, list) => P.push({ id: 'chem-' + id, text, list });
const cat = (c) => E.filter((e) => e.cat === c);

add('noble', 'Name a noble gas.', cat('noble'));
add('halogen', 'Name a halogen.', cat('halogen'));
add('alkali', 'Name an alkali metal.', cat('alkali'));
add('alkaline', 'Name an alkaline earth metal.', cat('alkaline'));
add('lanthanide', 'Name a lanthanide.', cat('lanthanide'));
add('actinide', 'Name an actinide.', cat('actinide'));
add('metalloid', 'Name a metalloid.', cat('metalloid'));
add('transition', 'Name a transition metal.', cat('transition'));
add('gas', 'Name an element that is a gas at room temperature.', E.filter((e) => e.state === 'g'));
add('diatomic', 'Name an element that exists as diatomic molecules (like O₂).', syms('H N O F Cl Br I'));
add('first20', 'Name one of the first 20 elements (atomic numbers 1–20).', E.filter((e) => e.z <= 20));
add('period2', 'Name an element in period 2 of the periodic table.', E.filter((e) => e.z >= 3 && e.z <= 10));
add('group14', 'Name an element in group 14 (the carbon group).', syms('C Si Ge Sn Pb Fl'));
add('group15', 'Name an element in group 15 (the nitrogen group).', syms('N P As Sb Bi Mc'));
add('group16', 'Name an element in group 16 (the chalcogens).', syms('O S Se Te Po Lv'));
add('coinage', 'Name an element in the copper group (group 11).', syms('Cu Ag Au Rg'));
add('pgm', 'Name a platinum-group metal.', syms('Ru Rh Pd Os Ir Pt'));
add('single-letter', 'Name an element whose symbol is a single letter.', E.filter((e) => e.sym.length === 1));
add('latin', 'Name an element whose symbol does not come from its English name (like Fe for iron).', syms('Na K Fe Cu Ag Sn Sb W Au Hg Pb'));
add('place', 'Name an element named after a place.', syms('Am Bk Cf Db Er Tb Y Yb Eu Fr Ga Ge Hf Ho Lu Mg Mn Nh Mc Ts Lv Po Re Ru Sc Sr Tm Ds Hs Cu'));
add('person', 'Name an element named after a person.', syms('Sm Gd Cm Es Fm Md No Lr Rf Sg Bh Mt Rg Cn Fl Og'));
add('sky', 'Name an element named after a planet, moon, star or other body in space.', syms('He Se Te U Np Pu Ce Pd Hg'));
add('myth', 'Name an element named after a figure from mythology.', syms('Ti Th Pm V Nb Ta Hg'));
add('noium', 'Name an element whose name does not end in "-ium".', E.filter((e) => !/ium$/i.test(e.name)));
add('radioactive', 'Name an element with no stable isotopes.', E.filter((e) => e.z === 43 || e.z === 61 || e.z >= 83));
add('superheavy', 'Name an element with an atomic number above 100.', E.filter((e) => e.z > 100));
add('body', 'Name one of the six most common elements in the human body by mass.', syms('O C H N Ca P'));
add('liquid', 'Name an element that is liquid at room temperature or melts in your hand.', syms('Hg Br Ga Cs'));
for (const L of 'BCNPST') {
  const list = E.filter((e) => e.name[0] === L);
  add('starts-' + L, `Name an element whose name starts with ${L}.`, list);
}
for (const L of 'CS') {
  const list = E.filter((e) => e.sym[0] === L);
  add('sym-' + L, `Name an element whose symbol starts with ${L}.`, list);
}

const compounds = JSON.parse(fs.readFileSync(new URL('./seeds/chemistry-compounds.json', import.meta.url), 'utf8'));

const seed = {
  game: 'chemistry',
  proxyWeight: 0.5,
  vocab: E.map((e) => [e.name, ...(ALIASES[e.sym] || [])]).concat(compounds.vocab || []),
  prompts: [
    ...P.map((p) => ({
      id: p.id, cat: 'elements', text: p.text,
      // crowd stand-in for generated element lists: lighter elements are more familiar
      answers: [...p.list].sort((a, b) => a.z - b.z).map((e) => ({ name: e.name, aliases: [e.sym, ...(ALIASES[e.sym] || [])], wiki: WIKI[e.sym] || e.name })),
    })),
    ...compounds.prompts,
  ],
};
// Symbols as aliases are matched exactly only (they are too short for typo tolerance).
fs.writeFileSync(new URL('./seeds/chemistry.json', import.meta.url), JSON.stringify(seed, null, 1) + '\n');
console.error(`chemistry seed: ${seed.prompts.length} prompts`);
