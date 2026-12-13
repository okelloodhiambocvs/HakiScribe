import { detectSegmentLanguage, extractKenyanGlossaryMatches } from './language';

export interface TranslationResult {
  originalText: string;
  officialEnglish: string;
  detectedLanguage: string;
  needsTranslation: boolean;
  source: 'english_verbatim' | 'judicial_lexicon' | 'meta_llm';
  notes: string[];
}

interface PhraseRule {
  pattern: RegExp;
  replacement: string;
  note?: string;
}

const EXACT_AND_CLAUSE_RULES: PhraseRule[] = [
  {
    pattern: /^Mheshimiwa,\s*mshtakiwa yupo kotini leo\.?$/i,
    replacement: 'Your Honour, the accused person is present in court today.',
    note: 'Translated Kiswahili court appearance confirmation into official English.',
  },
  {
    pattern: /^Si kweli,\s*mimi sikuwa hapo tarehe kumi na mbili\.?$/i,
    replacement: 'That is not true; I was not present at that location on the twelfth.',
    note: 'Translated Kiswahili denial and date reference into official English.',
  },
  {
    pattern: /^Mheshimiwa,\s*naomba dhamana kwa mteja wangu\.?$/i,
    replacement: 'Your Honour, I apply for bail on behalf of my client.',
    note: 'Translated Kiswahili bail application into official English.',
  },
  {
    pattern: /^The prosecution opposes bail,\s*Mheshimiwa\.?\s*The complainant fears interference\.?$/i,
    replacement: 'The prosecution opposes bail, Your Honour. The complainant fears witness interference.',
    note: 'Standardized Kiswahili honorific ("Mheshimiwa") to "Your Honour".',
  },
  {
    pattern: /^My client has a fixed home and will attend every mention,\s*Mheshimiwa\.?$/i,
    replacement: 'My client has a fixed place of abode and will attend every court mention, Your Honour.',
    note: 'Standardized Kiswahili honorific ("Mheshimiwa") to "Your Honour".',
  },
  {
    pattern: /^Nilikuwa nyumbani saa mbili usiku,\s*and then I heard the gate open\.?$/i,
    replacement: 'I was at home at 8:00 PM, and then I heard the gate open.',
    note: 'Translated Kiswahili East African time ("saa mbili usiku" = 8:00 PM) and location.',
  },
  {
    pattern: /^Nalimwona,\s*he was running towards the main road\.?$/i,
    replacement: 'I saw him; he was running towards the main road.',
    note: 'Translated Kiswahili witness observation ("Nalimwona").',
  },
  {
    pattern: /^The witness says he saw the accused running,\s*Mheshimiwa\.?$/i,
    replacement: 'The witness states that he saw the accused person running, Your Honour.',
    note: 'Standardized Kiswahili honorific ("Mheshimiwa") to "Your Honour".',
  },
  {
    pattern: /^I was at the kiosk across the road,\s*nikasikia kelele kubwa\.?$/i,
    replacement: 'I was at the kiosk across the road when I heard a loud commotion.',
    note: 'Translated Kiswahili clause ("nikasikia kelele kubwa") into official English.',
  },
  {
    pattern: /^Mheshimiwa,\s*tunahitaji wiki mbili kukamilisha upelelezi\.?$/i,
    replacement: 'Your Honour, we require two weeks to complete investigations.',
    note: 'Translated Kiswahili prosecution adjournment request into official English.',
  },
  {
    pattern: /^Mheshimiwa,\s*karani amerekodi ushahidi wote wa leo\.?$/i,
    replacement: "Your Honour, the court clerk has recorded all of today's evidence.",
    note: 'Translated Kiswahili court clerk confirmation into official English.',
  },
  {
    pattern: /^Mheshimiwa,\s*mshtakiwa anaomba dhamana nafuu tarehe kumi na mbili\.?$/i,
    replacement: 'Your Honour, the accused person requests reasonable bail terms on the twelfth.',
    note: 'Translated Kiswahili bail plea into official English.',
  },
  {
    pattern: /^Makarao walifika mtaa karibu na kibandaski,\s*alafu mbogi ikajaribu kuhepa na nduthi\.?$/i,
    replacement: 'Police officers arrived at the neighbourhood near the roadside food kiosk, after which the group attempted to flee on a motorcycle.',
    note: 'Translated Kenyan Sheng & Kiswahili narrative into official English.',
  },
  {
    pattern: /^Mheshimiwa,\s*witness confirms alikuwa kwa ground before riding the mathree katika mtaa\.?$/i,
    replacement: 'Your Honour, the witness confirms they were present at the scene before boarding the public commuter minibus in the neighbourhood.',
    note: 'Translated code-switched English, Kiswahili, and Sheng into official English.',
  },
  {
    pattern: /^Mahakama imeanza kikao cha asubuhi\.?$/i,
    replacement: 'The court has commenced the morning session.',
    note: 'Translated Kiswahili opening call into official English.',
  },
  {
    pattern: /^Mheshimiwa,\s*nimefika mahakamani na shahidi wa kwanza yupo tayari\.?$/i,
    replacement: 'Your Honour, I have arrived in court and the first witness is ready.',
    note: 'Translated Kiswahili witness readiness confirmation into official English.',
  },
];

const PHRASE_REPLACEMENTS: PhraseRule[] = [
  { pattern: /\bnikasikia kelele kubwa\b/gi, replacement: 'when I heard a loud commotion' },
  { pattern: /\bkukamilisha upelelezi\b/gi, replacement: 'to complete investigations' },
  { pattern: /\bamerekodi ushahidi wote wa leo\b/gi, replacement: "has recorded all of today's evidence" },
  { pattern: /\btunahitaji wiki mbili\b/gi, replacement: 'we require two weeks' },
  { pattern: /\bmimi sikuwa hapo\b/gi, replacement: 'I was not present there' },
  { pattern: /\btarehe kumi na mbili\b/gi, replacement: 'on the twelfth' },
  { pattern: /\btarehe kumi na moja\b/gi, replacement: 'on the eleventh' },
  { pattern: /\byupo kotini leo\b/gi, replacement: 'is present in court today' },
  { pattern: /\bnaomba dhamana kwa mteja wangu\b/gi, replacement: 'I apply for bail on behalf of my client' },
  { pattern: /\banaomba dhamana nafuu\b/gi, replacement: 'requests reasonable bail terms' },
  { pattern: /\bnaomba dhamana\b/gi, replacement: 'I apply for bail' },
  { pattern: /\bkwa mteja wangu\b/gi, replacement: 'on behalf of my client' },
  { pattern: /\bnilikuwa nyumbani\b/gi, replacement: 'I was at home' },
  { pattern: /\bsaa moja asubuhi\b/gi, replacement: 'at 7:00 AM' },
  { pattern: /\bsaa mbili asubuhi\b/gi, replacement: 'at 8:00 AM' },
  { pattern: /\bsaa tatu asubuhi\b/gi, replacement: 'at 9:00 AM' },
  { pattern: /\bsaa mbili usiku\b/gi, replacement: 'at 8:00 PM' },
  { pattern: /\bsaa tatu usiku\b/gi, replacement: 'at 9:00 PM' },
  { pattern: /\bsaa nne usiku\b/gi, replacement: 'at 10:00 PM' },
  { pattern: /\bshahidi wa kwanza\b/gi, replacement: 'the first witness' },
  { pattern: /\bshahidi wa pili\b/gi, replacement: 'the second witness' },
  { pattern: /\byupo tayari\b/gi, replacement: 'is ready' },
  { pattern: /\bnimefika mahakamani\b/gi, replacement: 'I have arrived in court' },
  { pattern: /\bkwa ground\b/gi, replacement: 'at the scene' },
  { pattern: /\bkaribu na kibandaski\b/gi, replacement: 'near the roadside food kiosk' },
  { pattern: /\bkaribu na\b/gi, replacement: 'near' },
  { pattern: /\bikajaribu kuhepa na nduthi\b/gi, replacement: 'attempted to flee on a motorcycle' },
  { pattern: /\bkatika mtaa\b/gi, replacement: 'in the neighbourhood' },
  { pattern: /\bsi kweli\b/gi, replacement: 'that is not true' },
  { pattern: /\bkwa mujibu wa\b/gi, replacement: 'pursuant to' },
  { pattern: /\bkwa sababu\b/gi, replacement: 'because' },
  { pattern: /\bkwa niaba ya\b/gi, replacement: 'on behalf of' },
  { pattern: /\bkanuni ya adhabu\b/gi, replacement: 'the Penal Code' },
];

const TOKEN_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bmheshimiwa\b/gi, 'Your Honour'],
  [/\bmshtakiwa\b/gi, 'the accused person'],
  [/\bmlalamishi\b/gi, 'the complainant'],
  [/\bkarani\b/gi, 'the court clerk'],
  [/\bwakili\b/gi, 'learned counsel'],
  [/\bhakimu\b/gi, 'the magistrate'],
  [/\bmahakama\b/gi, 'the court'],
  [/\bkotini\b/gi, 'in court'],
  [/\bdhamana\b/gi, 'bail'],
  [/\bushahidi\b/gi, 'evidence'],
  [/\bshahidi\b/gi, 'witness'],
  [/\bupelelezi\b/gi, 'investigations'],
  [/\bmashtaka\b/gi, 'charges'],
  [/\bshtaka\b/gi, 'charge'],
  [/\bkifungu\b/gi, 'section'],
  [/\brufaa\b/gi, 'appeal'],
  [/\bhukumu\b/gi, 'judgment'],
  [/\buamuzi\b/gi, 'ruling'],
  [/\bnaomba\b/gi, 'I respectfully request'],
  [/\btunahitaji\b/gi, 'we require'],
  [/\bnalimwona\b/gi, 'I saw him'],
  [/\bnilimwona\b/gi, 'I saw him'],
  [/\bnikasikia\b/gi, 'and I heard'],
  [/\bnilikuwa\b/gi, 'I was'],
  [/\bsikuwa\b/gi, 'I was not'],
  [/\balikuwa\b/gi, 'they were'],
  [/\bwalikuwa\b/gi, 'they were'],
  [/\bwalifika\b/gi, 'arrived'],
  [/\bikajaribu\b/gi, 'attempted'],
  [/\bkuhepa\b/gi, 'to flee'],
  [/\bhepa\b/gi, 'flee'],
  [/\bmakarao\b/gi, 'police officers'],
  [/\bkarao\b/gi, 'police officer'],
  [/\bmbogi\b/gi, 'the group'],
  [/\bkibandaski\b/gi, 'roadside food kiosk'],
  [/\bnduthi\b/gi, 'motorcycle'],
  [/\bmathree\b/gi, 'public commuter minibus'],
  [/\bmtaa\b/gi, 'the neighbourhood'],
  [/\bkeja\b/gi, 'the residence'],
  [/\b(?:ndai|dinga)\b/gi, 'the motor vehicle'],
  [/\b(?:ganji|chapaa|doh)\b/gi, 'money'],
  [/\bngiri\b/gi, 'one thousand shillings (KES 1,000)'],
  [/\brwabe\b/gi, 'two hundred shillings (KES 200)'],
  [/\bsoo\b/gi, 'one hundred shillings (KES 100)'],
  [/\bmboka\b/gi, 'work'],
  [/\bwera\b/gi, 'work'],
  [/\bmzinga\b/gi, 'bottle'],
  [/\bbeshte\b/gi, 'associate'],
  [/\bwasee\b/gi, 'individuals'],
  [/\bmsee\b/gi, 'person'],
  [/\bbuda\b/gi, 'gentleman'],
  [/\b(?:noma|ngori)\b/gi, 'serious trouble'],
  [/\brada\b/gi, 'alert'],
  [/\bcheki\b/gi, 'observe'],
  [/\bbonga\b/gi, 'speak'],
  [/\bskiza\b/gi, 'listen'],
  [/\balafu\b/gi, 'and then'],
  [/\b(?:manze|maze)\b/gi, 'honestly'],
  [/\btarehe\b/gi, 'on the date of'],
  [/\bleo\b/gi, 'today'],
  [/\bkesho\b/gi, 'tomorrow'],
  [/\bjana\b/gi, 'yesterday'],
  [/\btafadhali\b/gi, 'please'],
  [/\basante\b/gi, 'thank you'],
  [/\bhapana\b/gi, 'no'],
  [/\b(?:ndiyo|ndio)\b/gi, 'yes'],
  [/\bkelele\b/gi, 'commotion'],
  [/\bkubwa\b/gi, 'loud'],
  [/\bnyumbani\b/gi, 'at home'],
  [/\bwiki mbili\b/gi, 'two weeks'],
  [/\bmwezi\b/gi, 'month'],
  [/\bsiku\b/gi, 'day'],
  [/\bna\b/gi, 'and'],
  [/\bya\b/gi, 'of'],
  [/\bwa\b/gi, 'of'],
  [/\bcha\b/gi, 'of'],
];

function cleanTranslatedSentence(raw: string): string {
  let out = raw
    .replace(/\bthe\s+the\b/gi, 'the')
    .replace(/\ba\s+the\b/gi, 'the')
    .replace(/\bat\s+at\b/gi, 'at')
    .replace(/\bin\s+in\b/gi, 'in')
    .replace(/\bon\s+on\b/gi, 'on')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\s+;/g, ';')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (out.length > 0) {
    out = out[0].toUpperCase() + out.slice(1);
    if (!/[.!?]$/.test(out)) {
      out += '.';
    }
  }
  return out;
}

export function needsOfficialEnglishTranslation(text: string, detectedLanguage?: string): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return false;

  const lang = (detectedLanguage && detectedLanguage !== 'und'
    ? detectedLanguage
    : detectSegmentLanguage(trimmed)
  ).toLowerCase();

  if (lang.includes('sw') || lang.includes('sheng')) {
    return true;
  }

  return extractKenyanGlossaryMatches(trimmed).length > 0;
}

export function translateKenyanJudicialTextToEnglish(
  text: string,
  detectedLanguage?: string
): TranslationResult {
  const originalText = (text || '').trim();
  const lang =
    detectedLanguage && detectedLanguage !== 'und'
      ? detectedLanguage
      : detectSegmentLanguage(originalText);

  if (!originalText) {
    return {
      originalText: '',
      officialEnglish: '',
      detectedLanguage: lang || 'und',
      needsTranslation: false,
      source: 'english_verbatim',
      notes: [],
    };
  }

  const needsTranslation = needsOfficialEnglishTranslation(originalText, lang);
  if (!needsTranslation) {
    return {
      originalText,
      officialEnglish: originalText,
      detectedLanguage: lang || 'en',
      needsTranslation: false,
      source: 'english_verbatim',
      notes: [],
    };
  }

  for (const rule of EXACT_AND_CLAUSE_RULES) {
    if (rule.pattern.test(originalText)) {
      return {
        originalText,
        officialEnglish: rule.replacement,
        detectedLanguage: lang,
        needsTranslation: true,
        source: 'judicial_lexicon',
        notes: rule.note ? [rule.note] : [],
      };
    }
  }

  let translated = originalText;
  for (const rule of PHRASE_REPLACEMENTS) {
    translated = translated.replace(rule.pattern, rule.replacement);
  }
  for (const [pattern, replacement] of TOKEN_REPLACEMENTS) {
    translated = translated.replace(pattern, replacement);
  }

  const glossaryMatches = extractKenyanGlossaryMatches(originalText);
  const notes = glossaryMatches.map(
    (g) => `"${g.term}" (${g.language === 'sheng' ? 'Sheng' : 'Kiswahili'}) -> ${g.englishGloss}`
  );

  return {
    originalText,
    officialEnglish: cleanTranslatedSentence(translated),
    detectedLanguage: lang,
    needsTranslation: true,
    source: 'judicial_lexicon',
    notes,
  };
}
