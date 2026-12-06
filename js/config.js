// Site-wide settings. Everything tunable lives here.

// Rarity tiers, most common first. Points match the design doc (10/15/30/60/85/100).
// Names are placeholders of our own; change them freely.
export const TIERS = [
  { name: 'Common',        points: 10 },
  { name: 'Clever',        points: 15 },
  { name: 'Sharp',         points: 30 },
  { name: 'Rare',          points: 60 },
  { name: 'Deep Pull',     points: 85 },
  { name: 'One of a Kind', points: 100 },
];

export const SECONDS_PER_PROMPT = 25;

// The daily game rolls over at midnight in this time zone.
export const TIME_ZONE = 'Pacific/Honolulu';

// Where played answers are stored: a Supabase table (see README, "Answer collection").
// The publishable key is meant to be public; the table's rules only let it add rows.
export const SUPABASE_URL = 'https://adwugsbkmsvgyammscqk.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_BHj1AFtcIA-qCC2yM7VOGA_d7YU3Ww0';

// Alternative for self-hosting with server/collect.mjs: set this to 'collect'. Empty = not used.
export const COLLECT_URL = '';

export const GAMES = [
  { id: 'hawaii',    name: 'Hawaii',              tagline: 'Local kine trivia',          prompts: 7 },
  { id: 'smash',     name: 'Smash Ultimate',      tagline: 'Fighters, stages and more',  prompts: 7 },
  { id: 'europe',    name: 'European Geography',  tagline: 'Type a country that fits',   prompts: 7 },
  { id: 'english',   name: 'English',             tagline: 'Words, books and authors',   prompts: 7 },
  { id: 'starwars',  name: 'Star Wars',           tagline: 'Canon and Legends',          prompts: 7 },
  { id: 'chemistry', name: 'Chemistry',           tagline: 'Elements and compounds',     prompts: 7 },
  { id: 'kalani',    name: 'Kalani High School',  tagline: 'Falcon pride',               prompts: 5 },
];
