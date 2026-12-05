// Generates tools/seeds/smash.json. Super Smash Bros. Ultimate only.
// Fighter facts below are from the Ultimate roster (89 fighters including DLC, Mii Fighters counted
// as three, Pokémon Trainer's Pokémon also accepted on their own).
import fs from 'node:fs';

// name | aliases | tags   (tags: 64 = original Smash 64 roster, echo, dlc, third, fe = Fire Emblem,
//                          sword, mario = Super Mario series, poke = Pokémon, zelda, kirby, metroid, sf = Star Fox)
const ROSTER = `
Mario||64 mario
Donkey Kong|DK|64
Link||64 zelda sword
Samus||64 metroid
Dark Samus||echo metroid
Yoshi||64
Kirby||64 kirby
Fox|Fox McCloud|64 sf
Pikachu||64 poke
Luigi||64 mario
Ness||64
Captain Falcon|Falcon|64
Jigglypuff|Puff|64 poke
Peach|Princess Peach|mario
Daisy|Princess Daisy|echo mario
Bowser||mario
Ice Climbers|Ice Climber,Popo,Nana|
Sheik||zelda
Zelda|Princess Zelda|zelda
Dr. Mario|Doctor Mario|mario
Pichu||poke
Falco|Falco Lombardi|sf
Marth||fe sword
Lucina||fe echo sword
Young Link||zelda sword
Ganondorf|Ganon|zelda sword
Mewtwo||poke
Roy||fe sword
Chrom||fe echo sword
Mr. Game & Watch|Game and Watch,Mr Game and Watch,G&W|
Meta Knight||kirby sword
Pit||sword
Dark Pit|Pittoo|echo sword
Zero Suit Samus|ZSS|metroid
Wario||
Snake|Solid Snake|third
Ike||fe sword
Pokemon Trainer|Pokémon Trainer,PT|poke
Squirtle||poke
Ivysaur||poke
Charizard||poke
Diddy Kong|Diddy|
Lucas||
Sonic|Sonic the Hedgehog|third
King Dedede|Dedede,DDD|kirby
Olimar|Captain Olimar,Alph|
Lucario||poke
R.O.B.|ROB,Robot|
Toon Link||zelda sword
Wolf|Wolf O'Donnell|sf
Villager||
Mega Man|Megaman|third
Wii Fit Trainer||
Rosalina & Luma|Rosalina,Rosalina and Luma|mario
Little Mac|Mac|
Greninja||poke
Mii Brawler||
Mii Swordfighter||sword
Mii Gunner||
Palutena||
Pac-Man|Pacman|third
Robin||fe sword
Shulk||sword
Bowser Jr.|Bowser Jr,Bowser Junior,Koopalings|mario
Duck Hunt|Duck Hunt Duo|
Ryu||third
Ken||third echo
Cloud|Cloud Strife|third sword
Corrin||fe sword
Bayonetta||third
Inkling||
Ridley||metroid
Simon|Simon Belmont|third
Richter|Richter Belmont|third echo
King K. Rool|King K Rool,K. Rool,K Rool|
Isabelle||
Incineroar||poke
Piranha Plant||dlc mario
Joker||dlc third
Hero||dlc third sword
Banjo & Kazooie|Banjo,Banjo and Kazooie,Banjo-Kazooie|dlc third
Terry|Terry Bogard|dlc third
Byleth||dlc fe sword
Min Min||dlc
Steve|Alex,Minecraft Steve|dlc third sword
Sephiroth||dlc third sword
Pyra/Mythra|Pyra,Mythra,Pyra and Mythra|dlc sword
Kazuya|Kazuya Mishima|dlc third
Sora||dlc third sword`;
const F = ROSTER.trim().split('\n').map((l) => { const [name, al, tags] = l.split('|'); return { name, aliases: al ? al.split(',') : [], tags: (tags || '').split(/\s+/).filter(Boolean) }; });

const crowdOrder = ['Mario', 'Pikachu', 'Link', 'Kirby', 'Fox', 'Donkey Kong', 'Samus', 'Luigi', 'Bowser', 'Yoshi', 'Sonic', 'Peach', 'Captain Falcon', 'Jigglypuff', 'Ness', 'Marth', 'Ganondorf', 'Zelda', 'Sheik', 'Falco', 'Snake', 'Cloud', 'Joker', 'Steve', 'Sora', 'Mewtwo', 'Meta Knight', 'Wario', 'Pit', 'Lucario', 'Ike', 'Roy', 'King Dedede', 'Greninja', 'Inkling', 'Ridley', 'Pac-Man', 'Mega Man', 'Villager', 'Isabelle', 'Diddy Kong', 'Bayonetta', 'Ryu', 'Ken', 'Lucina', 'Young Link', 'Toon Link', 'Daisy', 'Dr. Mario', 'Zero Suit Samus', 'Charizard', 'Incineroar', 'Sephiroth', 'Kazuya', 'Hero', 'Terry', 'Banjo & Kazooie', 'Byleth', 'Pyra/Mythra', 'Min Min', 'Pichu', 'Lucas', 'Wolf', 'Little Mac', 'Shulk', 'Robin', 'Corrin', 'Chrom', 'King K. Rool', 'Simon', 'Richter', 'Palutena', 'Rosalina & Luma', 'Bowser Jr.', 'Olimar', 'Ice Climbers', 'Dark Pit', 'Dark Samus', 'Mr. Game & Watch', 'R.O.B.', 'Wii Fit Trainer', 'Duck Hunt', 'Piranha Plant', 'Pokemon Trainer', 'Squirtle', 'Ivysaur', 'Mii Brawler', 'Mii Swordfighter', 'Mii Gunner'];
const rank = (n) => { const i = crowdOrder.indexOf(n); if (i < 0) throw new Error('order missing ' + n); return i; };
const pick = (pred) => F.filter(pred).sort((a, b) => rank(a.name) - rank(b.name)).map((f) => ({ name: f.name, aliases: f.aliases }));
const has = (t) => (f) => f.tags.includes(t);

const P = [];
const add = (id, text, answers, extra = {}) => P.push({ id: 'ssb-' + id, cat: extra.cat || 'fighters', text, answers, ...extra });
add('fighter', 'Name a playable fighter in Super Smash Bros. Ultimate.', pick(() => true));
add('original64', 'Name one of the 12 fighters from the original Super Smash Bros. (N64) roster.', pick(has('64')));
add('echo', 'Name an Echo Fighter in Smash Ultimate.', pick(has('echo')));
add('dlc', 'Name a Smash Ultimate DLC fighter (Fighters Pass or Piranha Plant).', pick(has('dlc')));
add('third', 'Name a third-party fighter in Smash Ultimate (from a non-Nintendo series).', pick(has('third')));
add('fe', 'Name a Fire Emblem fighter in Smash Ultimate.', pick(has('fe')));
add('sword', 'Name a Smash Ultimate fighter who fights with a sword or blade.', pick(has('sword')));
add('poke', 'Name a Pokémon you can play as in Smash Ultimate.', pick((f) => has('poke')(f) && f.name !== 'Pokemon Trainer'));
add('mario', 'Name a Smash Ultimate fighter from the Super Mario series.', pick(has('mario')));
add('zelda', 'Name a Smash Ultimate fighter from The Legend of Zelda series.', pick(has('zelda')));
add('kirby', 'Name a Smash Ultimate fighter from the Kirby series.', pick(has('kirby')));
add('metroid', 'Name a Smash Ultimate fighter from the Metroid series.', pick(has('metroid')));
add('starfox', 'Name a Smash Ultimate fighter from the Star Fox series.', pick(has('sf')));

const hand = JSON.parse(fs.readFileSync(new URL('./seeds/smash-hand.json', import.meta.url), 'utf8'));
const seed = { game: 'smash', proxyWeight: 0.3, vocab: F.map((f) => [f.name, ...f.aliases]).concat(hand.vocab || []), prompts: [...P, ...hand.prompts] };
fs.writeFileSync(new URL('./seeds/smash.json', import.meta.url), JSON.stringify(seed, null, 1) + '\n');
console.error(`smash seed: ${seed.prompts.length} prompts`);
