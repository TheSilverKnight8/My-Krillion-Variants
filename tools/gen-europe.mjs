// Generates tools/seeds/europe.json from the fact table below.
// Country set per the design doc: Europe's sovereign states plus Turkey, Russia and Cyprus;
// no other borderline countries (so no Georgia, Armenia, Azerbaijan, Kazakhstan, Kosovo).
// Facts are as of 2026. Rarity: answers ordered by population (crowd stand-in), blended with pageviews.
import fs from 'node:fs';

const C = {}; // name -> facts
const def = (name, o) => { C[name] = { name, aliases: [], borders: [], ...o }; };
def('Albania',      { capital: 'Tirana', pop: 2.4, nato: 1, slavic: 0, borders: ['Montenegro', 'North Macedonia', 'Greece'] });
def('Andorra',      { capital: 'Andorra la Vella', pop: 0.08, euroUser: 1, monarchy: 1, landlocked: 1, romance: 1, borders: ['France', 'Spain'] });
def('Austria',      { capital: 'Vienna', pop: 9.2, eu: 1, euro: 1, schengen: 1, landlocked: 1, germanic: 1, alps: 1, danube: 1, rhine: 1, redwhite: 1, borders: ['Germany', 'Czech Republic', 'Slovakia', 'Hungary', 'Slovenia', 'Italy', 'Switzerland', 'Liechtenstein'] });
def('Belarus',      { capital: 'Minsk', pop: 9.1, landlocked: 1, ussr: 1, slavic: 1, cyrillic: 1, borders: ['Russia', 'Ukraine', 'Poland', 'Lithuania', 'Latvia'] });
def('Belgium',      { capital: 'Brussels', pop: 11.8, eu: 1, euro: 1, nato: 1, schengen: 1, monarchy: 1, northsea: 1, romance: 1, germanic: 1, olympics: 1, borders: ['France', 'Luxembourg', 'Germany', 'Netherlands'] });
def('Bosnia and Herzegovina', { aliases: ['Bosnia', 'BiH', 'Bosnia Herzegovina'], capital: 'Sarajevo', pop: 3.2, yugo: 1, slavic: 1, cyrillic: 1, med: 1, adriatic: 1, borders: ['Croatia', 'Serbia', 'Montenegro'] });
def('Bulgaria',     { capital: 'Sofia', pop: 6.4, eu: 1, euro: 1, nato: 1, schengen: 1, slavic: 1, cyrillic: 1, blacksea: 1, danube: 1, borders: ['Romania', 'Serbia', 'North Macedonia', 'Greece', 'Turkey'] });
def('Croatia',      { capital: 'Zagreb', pop: 3.9, eu: 1, euro: 1, nato: 1, schengen: 1, yugo: 1, slavic: 1, med: 1, adriatic: 1, danube: 1, borders: ['Slovenia', 'Hungary', 'Serbia', 'Bosnia and Herzegovina', 'Montenegro'] });
def('Cyprus',       { capital: 'Nicosia', pop: 1.3, eu: 1, euro: 1, island: 1, med: 1, greek: 1, borders: ['United Kingdom'] }); // Akrotiri and Dhekelia
def('Czech Republic', { aliases: ['Czechia'], wiki: 'Czech Republic', capital: 'Prague', pop: 10.9, eu: 1, nato: 1, schengen: 1, landlocked: 1, slavic: 1, borders: ['Germany', 'Poland', 'Slovakia', 'Austria'] });
def('Denmark',      { capital: 'Copenhagen', pop: 6.0, eu: 1, nato: 1, schengen: 1, monarchy: 1, nordic: 1, germanic: 1, baltic: 1, northsea: 1, nordiccross: 1, redwhite: 1, borders: ['Germany'] });
def('Estonia',      { capital: 'Tallinn', pop: 1.37, eu: 1, euro: 1, nato: 1, schengen: 1, ussr: 1, baltic: 1, borders: ['Latvia', 'Russia'] });
def('Finland',      { capital: 'Helsinki', pop: 5.6, eu: 1, euro: 1, nato: 1, schengen: 1, nordic: 1, baltic: 1, nordiccross: 1, olympics: 1, borders: ['Sweden', 'Norway', 'Russia'] });
def('France',       { capital: 'Paris', pop: 68.6, eu: 1, euro: 1, nato: 1, schengen: 1, romance: 1, med: 1, northsea: 1, alps: 1, rhine: 1, olympics: 1, worldcup: 1, borders: ['Belgium', 'Luxembourg', 'Germany', 'Switzerland', 'Italy', 'Monaco', 'Spain', 'Andorra'] });
def('Germany',      { capital: 'Berlin', pop: 83.5, eu: 1, euro: 1, nato: 1, schengen: 1, germanic: 1, baltic: 1, northsea: 1, alps: 1, danube: 1, rhine: 1, olympics: 1, worldcup: 1, borders: ['Denmark', 'Poland', 'Czech Republic', 'Austria', 'Switzerland', 'France', 'Luxembourg', 'Belgium', 'Netherlands'] });
def('Greece',       { capital: 'Athens', pop: 10.4, eu: 1, euro: 1, nato: 1, schengen: 1, med: 1, greek: 1, olympics: 1, borders: ['Albania', 'North Macedonia', 'Bulgaria', 'Turkey'] });
def('Hungary',      { capital: 'Budapest', pop: 9.6, eu: 1, nato: 1, schengen: 1, landlocked: 1, danube: 1, borders: ['Austria', 'Slovakia', 'Ukraine', 'Romania', 'Serbia', 'Croatia', 'Slovenia'] });
def('Iceland',      { capital: 'Reykjavik', pop: 0.39, nato: 1, schengen: 1, nordic: 1, island: 1, germanic: 1, nordiccross: 1 });
def('Ireland',      { aliases: ['Republic of Ireland', 'Eire'], wiki: 'Republic of Ireland', capital: 'Dublin', pop: 5.3, eu: 1, euro: 1, island: 1, germanic: 1, borders: ['United Kingdom'] });
def('Italy',        { capital: 'Rome', pop: 59, eu: 1, euro: 1, nato: 1, schengen: 1, romance: 1, med: 1, adriatic: 1, alps: 1, olympics: 1, worldcup: 1, borders: ['France', 'Switzerland', 'Austria', 'Slovenia', 'San Marino', 'Vatican City'] });
def('Latvia',       { capital: 'Riga', pop: 1.85, eu: 1, euro: 1, nato: 1, schengen: 1, ussr: 1, baltic: 1, redwhite: 1, borders: ['Estonia', 'Lithuania', 'Belarus', 'Russia'] });
def('Liechtenstein',{ capital: 'Vaduz', pop: 0.04, schengen: 1, monarchy: 1, landlocked: 1, germanic: 1, alps: 1, rhine: 1, notlargest: 1, borders: ['Switzerland', 'Austria'] });
def('Lithuania',    { capital: 'Vilnius', pop: 2.9, eu: 1, euro: 1, nato: 1, schengen: 1, ussr: 1, baltic: 1, borders: ['Latvia', 'Belarus', 'Poland', 'Russia'] });
def('Luxembourg',   { capital: 'Luxembourg', pop: 0.67, eu: 1, euro: 1, nato: 1, schengen: 1, monarchy: 1, landlocked: 1, romance: 1, germanic: 1, borders: ['Belgium', 'Germany', 'France'] });
def('Malta',        { capital: 'Valletta', pop: 0.56, eu: 1, euro: 1, schengen: 1, island: 1, med: 1, germanic: 1, notlargest: 1, redwhite: 1 });
def('Moldova',      { capital: 'Chisinau', pop: 2.4, landlocked: 1, ussr: 1, romance: 1, danube: 1, borders: ['Romania', 'Ukraine'] });
def('Monaco',       { capital: 'Monaco', pop: 0.04, euroUser: 1, monarchy: 1, romance: 1, med: 1, alps: 1, redwhite: 1, borders: ['France'] });
def('Montenegro',   { capital: 'Podgorica', pop: 0.62, euroUser: 1, nato: 1, yugo: 1, slavic: 1, cyrillic: 1, med: 1, adriatic: 1, eagle: 1, borders: ['Croatia', 'Bosnia and Herzegovina', 'Serbia', 'Albania'] });
def('Netherlands',  { aliases: ['Holland', 'The Netherlands'], capital: 'Amsterdam', pop: 18, eu: 1, euro: 1, nato: 1, schengen: 1, monarchy: 1, germanic: 1, northsea: 1, rhine: 1, olympics: 1, borders: ['Belgium', 'Germany'] });
def('North Macedonia', { aliases: ['Macedonia'], capital: 'Skopje', pop: 1.8, nato: 1, landlocked: 1, yugo: 1, slavic: 1, cyrillic: 1, borders: ['Serbia', 'Bulgaria', 'Greece', 'Albania'] });
def('Norway',       { capital: 'Oslo', pop: 5.6, nato: 1, schengen: 1, monarchy: 1, nordic: 1, germanic: 1, northsea: 1, nordiccross: 1, borders: ['Sweden', 'Finland', 'Russia'] });
def('Poland',       { capital: 'Warsaw', pop: 37, eu: 1, nato: 1, schengen: 1, slavic: 1, baltic: 1, redwhite: 1, borders: ['Germany', 'Czech Republic', 'Slovakia', 'Ukraine', 'Belarus', 'Lithuania', 'Russia'] });
def('Portugal',     { capital: 'Lisbon', pop: 10.6, eu: 1, euro: 1, nato: 1, schengen: 1, romance: 1, borders: ['Spain'] });
def('Romania',      { capital: 'Bucharest', pop: 19, eu: 1, nato: 1, schengen: 1, romance: 1, blacksea: 1, danube: 1, borders: ['Hungary', 'Serbia', 'Bulgaria', 'Moldova', 'Ukraine'] });
def('Russia',       { aliases: ['Russian Federation'], capital: 'Moscow', pop: 146, ussr: 1, slavic: 1, cyrillic: 1, baltic: 1, blacksea: 1, olympics: 1, borders: ['Norway', 'Finland', 'Estonia', 'Latvia', 'Lithuania', 'Poland', 'Belarus', 'Ukraine'] });
def('San Marino',   { capital: 'San Marino', pop: 0.034, euroUser: 1, landlocked: 1, romance: 1, notlargest: 1, borders: ['Italy'] });
def('Serbia',       { capital: 'Belgrade', pop: 6.6, landlocked: 1, yugo: 1, slavic: 1, cyrillic: 1, danube: 1, eagle: 1, borders: ['Hungary', 'Romania', 'Bulgaria', 'North Macedonia', 'Montenegro', 'Bosnia and Herzegovina', 'Croatia'] });
def('Slovakia',     { capital: 'Bratislava', pop: 5.4, eu: 1, euro: 1, nato: 1, schengen: 1, landlocked: 1, slavic: 1, danube: 1, borders: ['Czech Republic', 'Poland', 'Ukraine', 'Hungary', 'Austria'] });
def('Slovenia',     { capital: 'Ljubljana', pop: 2.1, eu: 1, euro: 1, nato: 1, schengen: 1, yugo: 1, slavic: 1, med: 1, adriatic: 1, alps: 1, borders: ['Italy', 'Austria', 'Hungary', 'Croatia'] });
def('Spain',        { capital: 'Madrid', pop: 48.6, eu: 1, euro: 1, nato: 1, schengen: 1, monarchy: 1, romance: 1, med: 1, olympics: 1, worldcup: 1, borders: ['Portugal', 'France', 'Andorra', 'United Kingdom'] }); // Gibraltar
def('Sweden',       { capital: 'Stockholm', pop: 10.6, eu: 1, nato: 1, schengen: 1, monarchy: 1, nordic: 1, germanic: 1, baltic: 1, nordiccross: 1, olympics: 1, borders: ['Norway', 'Finland'] });
def('Switzerland',  { capital: 'Bern', pop: 9.0, schengen: 1, landlocked: 1, romance: 1, germanic: 1, alps: 1, rhine: 1, notlargest: 1, redwhite: 1, borders: ['Germany', 'France', 'Italy', 'Austria', 'Liechtenstein'] });
def('Turkey',       { aliases: ['Turkiye', 'Türkiye'], capital: 'Ankara', pop: 85, nato: 1, blacksea: 1, med: 1, notlargest: 1, redwhite: 1, borders: ['Greece', 'Bulgaria'] });
def('Ukraine',      { capital: 'Kyiv', pop: 33, ussr: 1, slavic: 1, cyrillic: 1, blacksea: 1, danube: 1, borders: ['Russia', 'Belarus', 'Poland', 'Slovakia', 'Hungary', 'Romania', 'Moldova'] });
def('United Kingdom', { aliases: ['UK', 'U.K.', 'Britain', 'Great Britain'], capital: 'London', pop: 69, nato: 1, monarchy: 1, island: 1, germanic: 1, northsea: 1, olympics: 1, worldcup: 1, borders: ['Ireland', 'Spain', 'Cyprus'] });
def('Vatican City', { aliases: ['Vatican', 'Holy See', 'Vatican City State'], capital: 'Vatican City', pop: 0.0008, euroUser: 1, monarchy: 1, landlocked: 1, romance: 1, borders: ['Italy'] });

// sanity: borders are symmetric
for (const c of Object.values(C)) for (const b of c.borders) {
  if (!C[b]) throw new Error(`${c.name}: unknown neighbor ${b}`);
  if (!C[b].borders.includes(c.name)) throw new Error(`${c.name} borders ${b} but not the reverse`);
}

const all = Object.values(C);
const usesEuro = (c) => c.euro || c.euroUser;
const P = [];
const add = (id, text, pred, extra = {}) => P.push({ id: 'eu-' + id, text, test: pred, ...extra });

add('eu', 'Name a member of the European Union.', (c) => c.eu);
add('euro', 'Name a country where the euro is the everyday currency.', usesEuro);
add('euro-nonEU', 'Name a country that uses the euro but is not in the EU.', (c) => usesEuro(c) && !c.eu);
add('eu-noeuro', 'Name an EU member that does not use the euro.', (c) => c.eu && !c.euro);
add('nato', 'Name a European member of NATO.', (c) => c.nato);
add('nato-nonEU', 'Name a NATO member that is not in the EU.', (c) => c.nato && !c.eu);
add('eu-nonNATO', 'Name an EU member that is not in NATO.', (c) => c.eu && !c.nato);
add('noeu', 'Name a European country that is not in the EU.', (c) => !c.eu);
add('schengen-nonEU', 'Name a Schengen Area country that is not in the EU.', (c) => c.schengen && !c.eu);
add('landlocked', 'Name a landlocked European country.', (c) => c.landlocked);
add('monarchy', 'Name a European country with a monarch as head of state.', (c) => c.monarchy);
add('nordic', 'Name a Nordic country.', (c) => c.nordic);
add('ussr', 'Name a European country that was part of the Soviet Union.', (c) => c.ussr);
add('yugo', 'Name a country that was part of Yugoslavia.', (c) => c.yugo);
add('island', 'Name a European island country.', (c) => c.island);
add('big', 'Name a European country with more than 50 million people.', (c) => c.pop > 50);
add('small', 'Name a European country with fewer than 1 million people.', (c) => c.pop < 1);
add('med', 'Name a country with a coastline on the Mediterranean Sea (Adriatic and Aegean count).', (c) => c.med);
add('adriatic', 'Name a country with a coastline on the Adriatic Sea.', (c) => c.adriatic);
add('baltic', 'Name a country with a coastline on the Baltic Sea.', (c) => c.baltic);
add('blacksea', 'Name a European country with a coastline on the Black Sea.', (c) => c.blacksea);
add('northsea', 'Name a country with a coastline on the North Sea.', (c) => c.northsea);
add('danube', 'Name a country the Danube flows through or along.', (c) => c.danube);
add('rhine', 'Name a country the Rhine flows through or along.', (c) => c.rhine);
add('alps', 'Name a country with part of the Alps.', (c) => c.alps);
add('danube-capital', 'Name a country whose capital sits on the Danube.', (c) => ['Vienna', 'Bratislava', 'Budapest', 'Belgrade'].includes(c.capital));
add('cap-B', 'Name a European country whose capital starts with B.', (c) => c.capital.startsWith('B'));
add('cap-V', 'Name a European country whose capital starts with V.', (c) => c.capital.startsWith('V'));
add('cap-S', 'Name a European country whose capital starts with S.', (c) => c.capital.startsWith('S'));
add('cap-M', 'Name a European country whose capital starts with M.', (c) => c.capital.startsWith('M'));
add('cap-same', 'Name a European country whose capital has the same name as the country.', (c) => ['Andorra', 'Luxembourg', 'Monaco', 'San Marino', 'Vatican City'].includes(c.name));
add('notlargest', 'Name a European country whose capital is not its largest city.', (c) => c.notlargest);
add('romance', 'Name a European country with a Romance language (French, Italian, Spanish...) as an official language.', (c) => c.romance);
add('germanic', 'Name a European country with a Germanic language (German, English, Dutch, Swedish...) as an official language.', (c) => c.germanic);
add('slavic', 'Name a country with a Slavic language as its main official language.', (c) => c.slavic);
add('cyrillic', 'Name a European country that officially uses the Cyrillic alphabet.', (c) => c.cyrillic);
add('nordiccross', 'Name a country whose flag has a Nordic (Scandinavian) cross.', (c) => c.nordiccross);
add('redwhite', 'Name a European country whose flag is only red and white.', (c) => c.redwhite);
add('eagle', 'Name a European country whose flag shows a double-headed eagle.', (c) => c.eagle);
add('olympics', 'Name a European country that has hosted the Summer Olympics.', (c) => c.olympics, { note: 'Moscow 1980 counts for Russia.' });
add('worldcup', 'Name a European country that has won the men\'s FIFA World Cup.', (c) => c.worldcup, { aliases: { 'United Kingdom': ['England'], Germany: ['West Germany'] } });
for (const c of all.filter((c) => c.borders.length >= 4)) {
  add('borders-' + c.name.toLowerCase().replace(/ /g, '-'), `Name a European country that borders ${c.name === 'Czech Republic' ? 'Czechia' : c.name}.`, (x) => c.borders.includes(x.name), { cat: 'borders' });
}

// Non-European countries and places, so they are never fuzzy-matched to a European answer.
const vocab = ['Australia', 'Georgia', 'Armenia', 'Azerbaijan', 'Kazakhstan', 'Kosovo', 'Israel', 'Lebanon', 'Syria', 'Iraq', 'Iran', 'Morocco', 'Algeria', 'Tunisia', 'Libya', 'Egypt', 'United States', 'Canada', 'Mexico', 'Brazil', 'Argentina', 'Chile', 'Peru', 'Colombia', 'China', 'Japan', 'India', 'Pakistan', 'Mongolia', 'North Korea', 'South Korea', 'Greenland', 'Faroe Islands', 'Gibraltar', 'England', 'Scotland', 'Wales', 'Northern Ireland', 'Transnistria', 'Northern Cyprus', 'Yugoslavia', 'Soviet Union', 'Czechoslovakia', 'Prussia', 'Malaysia', 'Mali', 'Somalia', 'Serbia and Montenegro', 'Macau', 'Malawi', 'Oman', 'Yemen', 'Jordan', 'Kuwait', 'Qatar', 'Bahrain', 'Cuba', 'Chad', 'Niger', 'Nigeria', 'Uganda', 'Rwanda', 'Burundi', 'Gambia', 'Guinea', 'Ghana', 'Benin', 'Togo', 'Gabon', 'Kenya', 'Laos', 'Nepal', 'Bhutan', 'Tonga', 'Samoa', 'Fiji', 'Haiti', 'Panama', 'Belize', 'Bolivia', 'Ecuador', 'Uruguay', 'Paraguay', 'Venezuela', 'Guyana', 'Suriname', 'Vietnam', 'Thailand', 'Cambodia', 'Myanmar', 'Indonesia', 'Philippines', 'Singapore', 'Brunei', 'Taiwan', 'Afghanistan', 'Turkmenistan', 'Uzbekistan', 'Tajikistan', 'Kyrgyzstan', 'Saudi Arabia', 'Sudan', 'Ethiopia', 'Eritrea', 'Tanzania', 'Zambia', 'Zimbabwe', 'Botswana', 'Namibia', 'Angola', 'Mozambique', 'Madagascar', 'Mauritius', 'South Africa', 'Lesotho', 'Eswatini', 'Senegal', 'Liberia', 'Sierra Leone', 'New Zealand', 'Papua New Guinea', 'Sri Lanka', 'Bangladesh', 'Maldives', 'Jamaica', 'Bahamas', 'Barbados', 'Grenada', 'Dominica', 'Honduras', 'Guatemala', 'Nicaragua', 'El Salvador', 'Costa Rica'];

const seed = {
  game: 'europe',
  proxyWeight: 0.5,
  vocab,
  prompts: P.map((p) => {
    const answers = all.filter(p.test).sort((a, b) => b.pop - a.pop).map((c) => {
      const extra = p.aliases?.[c.name] || [];
      return { name: c.name, aliases: [...c.aliases, ...extra], wiki: c.wiki || c.name };
    });
    return { id: p.id, cat: p.cat || 'facts', text: p.text, answers };
  }),
};
fs.writeFileSync(new URL('./seeds/europe.json', import.meta.url), JSON.stringify(seed, null, 1) + '\n');
console.error(`europe seed: ${seed.prompts.length} prompts`);
