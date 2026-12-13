export interface GlossaryMatch {
  term: string;
  language: 'sw' | 'sheng';
  englishGloss: string;
  swahiliGloss: string;
}

const SWAHILI_TOKENS = new Set([
  'mheshimiwa', 'mshtakiwa', 'mlalamishi', 'shahidi', 'mahakama', 'dhamana',
  'kesi', 'hakimu', 'wakili', 'ushahidi', 'karani', 'upelelezi', 'kortini',
  'tarehe', 'kifungu', 'shtaka', 'mashtaka', 'utetezi', 'kanuni', 'adhabu',
  'ndio', 'ndiyo', 'hapana', 'sawa', 'lakini', 'kwamba', 'nilikuwa', 'sikuwa',
  'naomba', 'mteja', 'wangu', 'yupo', 'hapo', 'leo', 'kesho', 'jana', 'saa',
  'usiku', 'asubuhi', 'mchana', 'jioni', 'nyumbani', 'kelele', 'kubwa', 'wiki',
  'mbili', 'kukamilisha', 'amerekodi', 'wote', 'yote', 'kwa', 'katika', 'chini',
  'juu', 'mimi', 'wewe', 'yeye', 'sisi', 'nyinyi', 'wao', 'hapa', 'kule',
  'kuna', 'hakuna', 'bila', 'pamoja', 'baada', 'kabla', 'wakati', 'mwaka',
  'mwezi', 'siku', 'kumi', 'moja', 'tatu', 'nne', 'tano', 'sita', 'saba',
  'nane', 'tisa', 'ishirini', 'thelathini', 'arobaini', 'hamsini', 'mia',
  'elfu', 'tafadhali', 'asante', 'samahani', 'kweli', 'uongo', 'haki',
  'sheria', 'polisi', 'askari', 'gereza', 'rumande', 'faini', 'kifungo',
  'kosa', 'wizi', 'hatia', 'hukumu', 'uamuzi', 'ombi', 'nakala', 'ripoti',
  'taarifa', 'kukana', 'kukiri', 'kuzungumza', 'kusikia', 'kuona', 'nalimwona',
  'nilimwona', 'nikasikia', 'tunahitaji', 'alisema', 'walisema', 'nilienda',
  'alikuja', 'walikuja', 'kuhusu', 'sababu', 'ambapo', 'ambaye', 'ambao',
  'huko', 'humo', 'hii', 'hizi', 'hiyo', 'hilo', 'haya', 'wale', 'hawa',
  'yule', 'huyu', 'mwingine', 'wengine', 'bado', 'tayari', 'tena', 'tu',
  'sana', 'kabisa', 'karibu', 'mbali', 'ndani', 'nje', 'kwanza', 'mwisho',
  'jina', 'langu', 'lako', 'lake', 'umri', 'kazi', 'nyumba', 'barabara',
  'duka', 'gari', 'simu', 'pesa', 'shilingi', 'namba', 'nambari', 'jinai',
  'madai', 'ardhi', 'familia', 'watoto', 'ndugu', 'rafiki', 'jirani',
  'rufaa', 'kiapo', 'shauri', 'hakika', 'tayari', 'upande', 'jamhuri',
]);

const SHENG_TOKENS = new Set([
  'maze', 'manze', 'msee', 'wasee', 'buda', 'beshte', 'mtaa', 'mbogi',
  'makarao', 'karao', 'rada', 'cheki', 'noma', 'ngori', 'poa', 'freshi',
  'mboka', 'wera', 'ganji', 'chapaa', 'doh', 'soo', 'rwabe', 'ngiri',
  'mzinga', 'dinga', 'ndai', 'form', 'stori', 'fiti', 'bana', 'yaani',
  'kwani', 'niaje', 'mambo', 'vipi', 'alafu', 'hivo', 'maneno', 'bro',
  'boss', 'ati', 'joh', 'morio', 'mathree', 'matatu', 'boda', 'nduthi',
  'kibandaski', 'kibanda', 'keja', 'mchamaa', 'jamaa', 'dame', 'chali',
  'mresh', 'mtoto', 'mjunior', 'mzae', 'mkubwa', 'mdosi', 'mdogo',
  'saka', 'cheza', 'hepa', 'ingia', 'toka', 'chorea', 'wacha', 'acha',
  'bonga', 'show', 'ambia', 'skiza', 'sikiza', 'chill', 'fika', 'ishia',
  'kula', 'piga', 'shika', 'kamata', 'fungwa', 'toklezea', 'potea',
  'niko', 'tuko', 'wako', 'ako', 'ngata', 'msoto', 'riba', 'mchongoano',
  'doba', 'mchizi', 'chokora', 'matha', 'faza', 'feva', 'sanaa', 'kasheshe',
]);

const ENGLISH_MARKERS = new Set([
  'the', 'is', 'are', 'was', 'were', 'court', 'session', 'case', 'number',
  'accused', 'charged', 'with', 'contrary', 'section', 'penal', 'code',
  'plea', 'not', 'guilty', 'entered', 'mention', 'prosecution', 'opposes',
  'bail', 'complainant', 'fears', 'interference', 'client', 'has', 'fixed',
  'home', 'will', 'attend', 'every', 'and', 'then', 'heard', 'gate', 'open',
  'running', 'towards', 'main', 'road', 'witness', 'says', 'saw', 'recovered',
  'bag', 'near', 'shop', 'identified', 'kiosk', 'across', 'record', 'complete',
  'ruling', 'adjourned', 'your', 'honour', 'magistrate', 'judge', 'advocate',
  'counsel', 'defence', 'defense', 'police', 'officer', 'statement', 'evidence',
  'exhibit', 'date', 'order', 'ordered', 'matter', 'hearing', 'please', 'thank',
  'morning', 'afternoon', 'today', 'yesterday', 'tomorrow', 'would', 'could',
  'should', 'that', 'this', 'there', 'their', 'they', 'from', 'have', 'been',
  'under', 'against', 'before', 'after', 'during', 'until', 'between',
  'i', 'you', 'we', 'he', 'she', 'it', 'me', 'him', 'her', 'us', 'them',
  'my', 'our', 'his', 'a', 'an', 'to', 'of', 'in', 'on', 'for', 'at', 'by',
  'as', 'no', 'yes', 'or', 'but', 'if', 'so', 'do', 'did', 'does', 'be',
  'can', 'may', 'had', 'here', 'what', 'when', 'where', 'who', 'why',
  'how', 'said', 'went', 'came', 'asked', 'told', 'take', 'took', 'station',
  'surety', 'bond', 'remand', 'appeal', 'application', 'misc', 'criminal',
]);

const GLOSSARY_DICTIONARY: Array<{
  pattern: RegExp;
  term: string;
  language: 'sw' | 'sheng';
  englishGloss: string;
  swahiliGloss: string;
}> = [
  { pattern: /\bmakarao\b/gi, term: 'makarao', language: 'sheng', englishGloss: 'police officers', swahiliGloss: 'maafisa wa polisi' },
  { pattern: /\bkarao\b/gi, term: 'karao', language: 'sheng', englishGloss: 'police officer', swahiliGloss: 'afisa wa polisi' },
  { pattern: /\bmboka\b/gi, term: 'mboka', language: 'sheng', englishGloss: 'work / employment / hustle', swahiliGloss: 'kazi / shughuli' },
  { pattern: /\bwera\b/gi, term: 'wera', language: 'sheng', englishGloss: 'work / job', swahiliGloss: 'kazi' },
  { pattern: /\b(ganji|chapaa|doh)\b/gi, term: 'doh/ganji/chapaa', language: 'sheng', englishGloss: 'money / cash', swahiliGloss: 'pesa / fedha' },
  { pattern: /\bsoo\b/gi, term: 'soo', language: 'sheng', englishGloss: 'one hundred shillings (KES 100)', swahiliGloss: 'shilingi mia moja' },
  { pattern: /\brwabe\b/gi, term: 'rwabe', language: 'sheng', englishGloss: 'two hundred shillings (KES 200)', swahiliGloss: 'shilingi mia mbili' },
  { pattern: /\bngiri\b/gi, term: 'ngiri', language: 'sheng', englishGloss: 'one thousand shillings (KES 1,000)', swahiliGloss: 'shilingi elfu moja' },
  { pattern: /\bmtaa\b/gi, term: 'mtaa', language: 'sheng', englishGloss: 'neighbourhood / residential area', swahiliGloss: 'mtaa / kitongoji' },
  { pattern: /\bkeja\b/gi, term: 'keja', language: 'sheng', englishGloss: 'house / room / residence', swahiliGloss: 'nyumba / chumba' },
  { pattern: /\b(ndai|dinga)\b/gi, term: 'ndai/dinga', language: 'sheng', englishGloss: 'motor vehicle / car', swahiliGloss: 'gari' },
  { pattern: /\bnduthi\b/gi, term: 'nduthi', language: 'sheng', englishGloss: 'motorcycle / boda-boda', swahiliGloss: 'pikipiki' },
  { pattern: /\b(noma|ngori)\b/gi, term: 'noma/ngori', language: 'sheng', englishGloss: 'trouble / serious problem / conflict', swahiliGloss: 'tatizo / shida kubwa' },
  { pattern: /\brada\b/gi, term: 'rada', language: 'sheng', englishGloss: 'situational awareness / alert / update', swahiliGloss: 'hali halisi / tahadhari' },
  { pattern: /\bcheki\b/gi, term: 'cheki', language: 'sheng', englishGloss: 'look / see / check', swahiliGloss: 'tazama / angalia' },
  { pattern: /\bmbogi\b/gi, term: 'mbogi', language: 'sheng', englishGloss: 'group / crowd / crew', swahiliGloss: 'kundi la watu' },
  { pattern: /\b(wasee|msee)\b/gi, term: 'msee/wasee', language: 'sheng', englishGloss: 'person / people / folks', swahiliGloss: 'mtu / watu' },
  { pattern: /\bbeshte\b/gi, term: 'beshte', language: 'sheng', englishGloss: 'friend / associate', swahiliGloss: 'rafiki' },
  { pattern: /\bbuda\b/gi, term: 'buda', language: 'sheng', englishGloss: 'older man / father / mate', swahiliGloss: 'mzee / baba' },
  { pattern: /\bbonga\b/gi, term: 'bonga', language: 'sheng', englishGloss: 'speak / talk', swahiliGloss: 'zungumza / ongea' },
  { pattern: /\bhepa\b/gi, term: 'hepa', language: 'sheng', englishGloss: 'flee / evade / dodge', swahiliGloss: 'kimbia / kwepa' },
  { pattern: /\bskiza\b/gi, term: 'skiza', language: 'sheng', englishGloss: 'listen', swahiliGloss: 'sikiliza' },
  { pattern: /\b(maze|manze)\b/gi, term: 'maze/manze', language: 'sheng', englishGloss: 'colloquial emphasis ("honestly / man")', swahiliGloss: 'msemo wa msisitizo' },
  { pattern: /\bkwa ground\b/gi, term: 'kwa ground', language: 'sheng', englishGloss: 'at the scene / in reality on site', swahiliGloss: 'mahali pa tukio / hali halisi' },
  { pattern: /\bmzinga\b/gi, term: 'mzinga', language: 'sheng', englishGloss: 'bottle (often alcohol)', swahiliGloss: 'chupa' },
  { pattern: /\bmathree\b/gi, term: 'mathree', language: 'sheng', englishGloss: 'public commuter minibus (matatu)', swahiliGloss: 'matatu / gari la abiria' },
  { pattern: /\bkibandaski\b/gi, term: 'kibandaski', language: 'sheng', englishGloss: 'small roadside food kiosk', swahiliGloss: 'kibanda cha chakula' },

  { pattern: /\bmheshimiwa\b/gi, term: 'Mheshimiwa', language: 'sw', englishGloss: 'Your Honour / Honourable Magistrate or Judge', swahiliGloss: 'Mheshimiwa Hakimu au Jaji' },
  { pattern: /\bmshtakiwa\b/gi, term: 'mshtakiwa', language: 'sw', englishGloss: 'the accused person', swahiliGloss: 'mtu anayeshtakiwa' },
  { pattern: /\bmlalamishi\b/gi, term: 'mlalamishi', language: 'sw', englishGloss: 'the complainant', swahiliGloss: 'mtoa malalamiko' },
  { pattern: /\bdhamana\b/gi, term: 'dhamana', language: 'sw', englishGloss: 'bail / bond', swahiliGloss: 'dhamana ya mahakama' },
  { pattern: /\bupelelezi\b/gi, term: 'upelelezi', language: 'sw', englishGloss: 'criminal investigation', swahiliGloss: 'uchunguzi wa polisi' },
  { pattern: /\bushahidi\b/gi, term: 'ushahidi', language: 'sw', englishGloss: 'evidence / testimony', swahiliGloss: 'ushahidi mahakamani' },
  { pattern: /\bshahidi\b/gi, term: 'shahidi', language: 'sw', englishGloss: 'witness', swahiliGloss: 'shahidi' },
  { pattern: /\bkarani\b/gi, term: 'karani', language: 'sw', englishGloss: 'court clerk', swahiliGloss: 'karani wa mahakama' },
  { pattern: /\bwakili\b/gi, term: 'wakili', language: 'sw', englishGloss: 'advocate / legal counsel', swahiliGloss: 'wakili wa sheria' },
  { pattern: /\bmahakama\b/gi, term: 'mahakama', language: 'sw', englishGloss: 'the court', swahiliGloss: 'mahakama' },
  { pattern: /\bkotini\b/gi, term: 'kotini', language: 'sw', englishGloss: 'in court', swahiliGloss: 'mahakamani' },
  { pattern: /\bshtaka\b/gi, term: 'shtaka', language: 'sw', englishGloss: 'criminal charge', swahiliGloss: 'shtaka' },
  { pattern: /\bkifungu\b/gi, term: 'kifungu', language: 'sw', englishGloss: 'statutory section', swahiliGloss: 'kifungu cha sheria' },
  { pattern: /\btarehe\b/gi, term: 'tarehe', language: 'sw', englishGloss: 'calendar date', swahiliGloss: 'tarehe' },
  { pattern: /\bnaomba\b/gi, term: 'naomba', language: 'sw', englishGloss: 'I request / apply for', swahiliGloss: 'naomba' },
  { pattern: /\bsi kweli\b/gi, term: 'si kweli', language: 'sw', englishGloss: 'it is not true (denial)', swahiliGloss: 'si kweli' },
  { pattern: /\bkelele\b/gi, term: 'kelele', language: 'sw', englishGloss: 'noise / shouting / commotion', swahiliGloss: 'kelele' },
  { pattern: /\brufaa\b/gi, term: 'rufaa', language: 'sw', englishGloss: 'appeal', swahiliGloss: 'rufaa ya mahakama' },
];

export function detectSegmentLanguage(text: string): string {
  const cleaned = (text || '').toLowerCase().trim();
  if (!cleaned) return 'und';

  const words = cleaned
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return 'und';

  let enCount = 0;
  let swCount = 0;
  let shengCount = 0;

  if (/\bkwa ground\b/.test(cleaned) || /\bsi unajua\b/.test(cleaned) || /\bni aje\b/.test(cleaned)) {
    shengCount += 2;
  }

  for (const w of words) {
    if (SHENG_TOKENS.has(w)) {
      shengCount++;
    } else if (SWAHILI_TOKENS.has(w)) {
      swCount++;
    } else if (ENGLISH_MARKERS.has(w)) {
      enCount++;
    }
  }

  const tags: string[] = [];
  if (enCount > 0) tags.push('en');
  if (swCount > 0) tags.push('sw');
  if (shengCount > 0) tags.push('sheng');

  if (tags.length === 0) {
    const hasSwahiliAffix = words.some((w) => /^(ni|na|tu|wa|ali|wali|kwa)[a-z]{3,}$/.test(w) && /[aeiou]$/.test(w));
    return hasSwahiliAffix ? 'sw' : 'und';
  }

  return tags.join('-');
}

export function extractKenyanGlossaryMatches(text: string): GlossaryMatch[] {
  if (!text) return [];
  const matches: GlossaryMatch[] = [];
  const seen = new Set<string>();

  for (const entry of GLOSSARY_DICTIONARY) {
    const matched = text.match(entry.pattern);
    if (matched && matched.length > 0) {
      const exactTerm = matched[0];
      const key = `${entry.language}:${entry.term}`;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          term: exactTerm,
          language: entry.language,
          englishGloss: entry.englishGloss,
          swahiliGloss: entry.swahiliGloss,
        });
      }
    }
  }

  return matches;
}

export function formatLanguageLabel(code: string): string {
  if (!code || code === 'und') return 'Unclassified';
  const map: Record<string, string> = {
    en: 'English',
    sw: 'Kiswahili',
    sheng: 'Sheng',
    'en-sw': 'English / Kiswahili',
    'sw-en': 'Kiswahili / English',
    'en-sheng': 'English / Sheng',
    'sw-sheng': 'Kiswahili / Sheng',
    'en-sw-sheng': 'English / Kiswahili / Sheng',
  };
  return map[code.toLowerCase()] || code.toUpperCase();
}
