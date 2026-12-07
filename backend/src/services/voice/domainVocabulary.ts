import { District, IDistrict } from '../../models/District';
import { IService } from '../../models/Service';

export type DetectedSpeechLanguage = 'ta' | 'en' | 'tanglish' | 'unknown';
export type MeasurementUnit = 'MONAI' | 'SET' | 'INCH' | 'FIXED';

export interface DomainCategoryVocabulary {
  category: 'BORDER' | 'SELF' | 'TURNING' | 'STAND' | 'BOX' | 'EMBOSS';
  serviceKeywords: string[];
  expectedUnit: MeasurementUnit;
  optionAliases: Array<{
    optionKey: string;
    keywords: string[];
    ambiguousIfOnlyCategoryMentioned?: boolean;
  }>;
}

export const THARI_DOMAIN_VOCABULARY: DomainCategoryVocabulary[] = [
  {
    category: 'BORDER',
    serviceKeywords: ['border', 'பார்டர்', 'parder', 'bordar', 'border work', 'பார்டர் வேலை'],
    expectedUnit: 'MONAI',
    optionAliases: [
      {
        optionKey: 'DOUBLE_SIDE_BORDER',
        keywords: [
          'double side',
          'double-side',
          'doubleside',
          'double',
          'two side',
          'both side',
          '2 side',
          'டபுள் சைடு',
          'டபுள்',
          'இரட்டை பக்க',
          'இரட்டை பக்கம்',
          'ரெண்டு பக்கம்',
          'ரெண்டு சைடு',
          'rendu pakkam',
          'irattai pakkam',
          'rendu side'
        ]
      },
      {
        optionKey: 'ONE_SIDE_BORDER',
        keywords: [
          'one side',
          'one-side',
          'oneside',
          'single side',
          'single-side',
          'single',
          '1 side',
          'ஒற்றை பக்க',
          'ஒற்றை பக்கம்',
          'ஒரு பக்கம்',
          'ஒரு பக்க',
          'சிங்கிள் சைடு',
          'சிங்கிள்',
          'ஒன் சைடு',
          'orupakkam',
          'oru pakkam',
          'ottrai pakkam',
          'one pakkam'
        ]
      }
    ]
  },
  {
    category: 'SELF',
    serviceKeywords: ['self', 'செல்ப்', 'செல்ஃப்', 'self work', 'செல்ப் வேலை', 'kambi', 'கம்பி'],
    expectedUnit: 'SET',
    optionAliases: [
      {
        optionKey: '240_KAMBI_SET',
        keywords: [
          '240 kambi',
          '240 set',
          '240 கம்பி',
          '240 செட்',
          '240',
          'இருநூற்றி நாற்பது',
          'two forty',
          'two hundred forty'
        ]
      },
      {
        optionKey: '120_KAMBI_SET',
        keywords: [
          '120 kambi',
          '120 set',
          '120 கம்பி',
          '120 செட்',
          '120',
          'நூற்றி இருபது',
          'one twenty',
          'hundred twenty'
        ]
      }
    ]
  },
  {
    category: 'TURNING',
    serviceKeywords: ['turning', 'டர்னிங்', 'turning work', 'டர்னிங் வேலை', 'tiruppam', 'திருப்பம்'],
    expectedUnit: 'INCH',
    optionAliases: [
      {
        optionKey: 'DOUBLE_SIDE_TURNING',
        keywords: [
          'double side',
          'double-side',
          'double',
          'two side',
          'both side',
          '2 side',
          'டபுள் சைடு',
          'டபுள்',
          'இரட்டை பக்க',
          'ரெண்டு பக்கம்',
          'rendu pakkam',
          'irattai pakkam'
        ]
      },
      {
        optionKey: 'ONE_SIDE_TURNING',
        keywords: [
          'one side',
          'one-side',
          'single side',
          'single',
          '1 side',
          'ஒற்றை பக்க',
          'ஒரு பக்கம்',
          'சிங்கிள் சைடு',
          'சிங்கிள்',
          'ஒன் சைடு',
          'orupakkam',
          'oru pakkam',
          'ottrai pakkam'
        ]
      }
    ]
  },
  {
    category: 'STAND',
    serviceKeywords: [
      'stand fitting',
      'stand mounting',
      'full stand',
      'stand',
      'ஸ்டாண்ட் பொருத்துதல்',
      'ஸ்டாண்ட்',
      'stant'
    ],
    expectedUnit: 'FIXED',
    optionAliases: [
      {
        optionKey: 'FULL_STAND_FITTING',
        keywords: ['stand', 'stand fitting', 'full stand', 'ஸ்டாண்ட்']
      }
    ]
  },
  {
    category: 'BOX',
    serviceKeywords: [
      'box fitting',
      'jacquard box',
      'box only',
      'box',
      'பாக்ஸ் பொருத்துதல்',
      'பாக்ஸ்',
      'பெட்டி பொருத்துதல்',
      'ஜாகார்ட் பெட்டி',
      'petti'
    ],
    expectedUnit: 'FIXED',
    optionAliases: [
      {
        optionKey: 'BOX_ONLY_FITTING',
        keywords: ['box', 'box fitting', 'பாக்ஸ்', 'பெட்டி']
      }
    ]
  },
  {
    category: 'EMBOSS',
    serviceKeywords: ['mbo', 'emboss', 'எம்போஸ்', 'எம் பி ஓ', 'mbo service', 'mbo சேவை'],
    expectedUnit: 'SET',
    optionAliases: [
      {
        optionKey: 'MBO_DESIGN_SETUP',
        keywords: ['mbo', 'emboss', 'எம்போஸ்', 'எம் பி ஓ']
      }
    ]
  }
];

export const REMOVED_SERVICE_KEYWORDS = ['m post', 'm-post', 'mpost', 'எம் போஸ்ட்'];

export const UNIT_SYNONYMS: Record<'MONAI' | 'SET' | 'INCH', string[]> = {
  MONAI: ['monai', 'monaiy', 'monais', 'மோனை', 'முனை', 'munai'],
  SET: ['sets', 'set', 'செட்', 'செட்டு', 'செட்கள்'],
  INCH: ['inches', 'inch', 'இன்ச்', 'இஞ்ச்', 'அங்குலம்']
};

const TANGLISH_MARKERS = [
  'enakku',
  'venum',
  'vendum',
  'panna',
  'pannanum',
  'kudu',
  'podu',
  'pakkam',
  'rendu',
  'orupakkam',
  'mavatam',
  'mavattam',
  'kovai',
  'tiruppam',
  'petti',
  'kambi'
];

export const detectSpeechLanguage = (transcript: string): DetectedSpeechLanguage => {
  const clean = transcript.trim();
  if (!clean) return 'unknown';

  const hasTamilScript = /[\u0B80-\u0BFF]/.test(clean);
  const latinWords = clean.match(/[a-zA-Z]+/g) || [];
  const lower = clean.toLowerCase();
  const hasTanglishMarker = TANGLISH_MARKERS.some((marker) =>
    new RegExp(`\\b${marker}\\b`, 'i').test(lower)
  );

  if (hasTamilScript && latinWords.length > 0) {
    return 'tanglish';
  }
  if (hasTamilScript) {
    return 'ta';
  }
  if (hasTanglishMarker) {
    return 'tanglish';
  }
  if (latinWords.length > 0) {
    return 'en';
  }
  return 'unknown';
};

const TAMIL_DIGIT_MAP: Record<string, string> = {
  '௦': '0',
  '௧': '1',
  '௨': '2',
  '௩': '3',
  '௪': '4',
  '௫': '5',
  '௬': '6',
  '௭': '7',
  '௮': '8',
  '௯': '9'
};

const SPOKEN_NUMBER_PHRASES: Array<[RegExp, string]> = [
  [/இருநூற்றி\s*நாற்பது/g, '240'],
  [/நூற்றி\s*இருபது/g, '120'],
  [/ஐநூறு/g, '500'],
  [/அறுநூறு/g, '600'],
  [/எழுநூறு/g, '700'],
  [/எண்ணூறு/g, '800'],
  [/தொள்ளாயிரம்/g, '900'],
  [/நானூறு|நாநூறு/g, '400'],
  [/முந்நூறு/g, '300'],
  [/இருநூறு/g, '200'],
  [/ஆயிரம்/g, '1000'],
  [/நூறு/g, '100'],
  [/தொண்ணூறு/g, '90'],
  [/எண்பது/g, '80'],
  [/எழுபது/g, '70'],
  [/அறுபது/g, '60'],
  [/ஐம்பது/g, '50'],
  [/நாற்பது/g, '40'],
  [/முப்பது/g, '30'],
  [/இருபது/g, '20'],
  [/பன்னிரண்டு/g, '12'],
  [/பத்து/g, '10'],
  [/\btwo\s+hundred\s+(?:and\s+)?forty\b/gi, '240'],
  [/\btwo\s+forty\b/gi, '240'],
  [/\bone\s+hundred\s+(?:and\s+)?twenty\b/gi, '120'],
  [/\bone\s+twenty\b/gi, '120'],
  [/\bfive\s+hundred\b/gi, '500'],
  [/\bfour\s+hundred\b/gi, '400'],
  [/\bthree\s+hundred\b/gi, '300'],
  [/\btwo\s+hundred\b/gi, '200'],
  [/\bone\s+hundred\b/gi, '100'],
  [/\bone\s+thousand\b/gi, '1000'],
  [/\btwelve\b/gi, '12'],
  [/\bten\b/gi, '10'],
  [/\beight\b/gi, '8']
];

export const normalizeTranscriptForMatching = (transcript: string): string => {
  let out = transcript.replace(/[௦-௯]/g, (ch) => TAMIL_DIGIT_MAP[ch] || ch);
  for (const [pattern, replacement] of SPOKEN_NUMBER_PHRASES) {
    out = out.replace(pattern, ` ${replacement} `);
  }
  return out
    .replace(/[,.;!?|/\\()[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const detectSpokenUnits = (normalizedText: string): Array<'MONAI' | 'SET' | 'INCH'> => {
  const lower = normalizedText.toLowerCase();
  const found: Array<'MONAI' | 'SET' | 'INCH'> = [];

  (Object.keys(UNIT_SYNONYMS) as Array<'MONAI' | 'SET' | 'INCH'>).forEach((unit) => {
    const matched = UNIT_SYNONYMS[unit].some((kw) => {
      if (/^[a-z]+$/.test(kw)) {
        return new RegExp(`\\b${kw}\\b`, 'i').test(lower);
      }
      return lower.includes(kw);
    });
    if (matched) found.push(unit);
  });

  return found;
};

// Known colloquial/Tanglish district aliases mapped to canonical English District names
const DISTRICT_ALIAS_TO_CANONICAL: Record<string, string> = {
  kovai: 'Coimbatore',
  கோவை: 'Coimbatore',
  coimbature: 'Coimbatore',
  coimbatore: 'Coimbatore',
  கோயம்புத்தூர்: 'Coimbatore',
  கோயம்பத்தூர்: 'Coimbatore',
  salem: 'Salem',
  சேலம்: 'Salem',
  erode: 'Erode',
  ஈரோடு: 'Erode',
  kanchi: 'Kanchipuram',
  காஞ்சி: 'Kanchipuram',
  kanchipuram: 'Kanchipuram',
  kancheepuram: 'Kanchipuram',
  காஞ்சிபுரம்: 'Kanchipuram',
  tiruppur: 'Tiruppur',
  tirupur: 'Tiruppur',
  திருப்பூர்: 'Tiruppur',
  namakkal: 'Namakkal',
  namakal: 'Namakkal',
  நாமக்கல்: 'Namakkal',
  karur: 'Karur',
  கரூர்: 'Karur',
  madurai: 'Madurai',
  மதுரை: 'Madurai',
  trichy: 'Tiruchirappalli',
  திருச்சி: 'Tiruchirappalli',
  tiruchirappalli: 'Tiruchirappalli',
  tiruchirapalli: 'Tiruchirappalli',
  திருச்சிராப்பள்ளி: 'Tiruchirappalli',
  dindigul: 'Dindigul',
  திண்டுக்கல்: 'Dindigul',
  nellai: 'Tirunelveli',
  நெல்லை: 'Tirunelveli',
  tirunelveli: 'Tirunelveli',
  திருநெல்வேலி: 'Tirunelveli',
  thanjavur: 'Thanjavur',
  thanjai: 'Thanjavur',
  தஞ்சாவூர்: 'Thanjavur',
  தஞ்சை: 'Thanjavur',
  vellore: 'Vellore',
  வேலூர்: 'Vellore',
  chennai: 'Chennai',
  சென்னை: 'Chennai',
  kumbakonam: 'Thanjavur',
  tuticorin: 'Thoothukudi',
  thoothukudi: 'Thoothukudi',
  தூத்துக்குடி: 'Thoothukudi',
  dharmapuri: 'Dharmapuri',
  தர்மபுரி: 'Dharmapuri',
  krishnagiri: 'Krishnagiri',
  கிருஷ்ணகிரி: 'Krishnagiri',
  virudhunagar: 'Virudhunagar',
  விருதுநகர்: 'Virudhunagar',
  theni: 'Theni',
  தேனி: 'Theni',
  ariyalur: 'Ariyalur',
  அரியலூர்: 'Ariyalur',
  cuddalore: 'Cuddalore',
  கடலூர்: 'Cuddalore'
};

const levenshtein = (a: string, b: string): number => {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
};

export interface DistrictMatchResult {
  matchedDistrict: IDistrict | null;
  inactiveDistrictMatched: IDistrict | null;
  ambiguousDistricts: IDistrict[];
  matchedAlias?: string;
}

export const matchDistrictAgainstDatabase = async (
  normalizedText: string,
  explicitCandidate?: string
): Promise<DistrictMatchResult> => {
  const allDistricts = await District.find().sort({ displayOrder: 1, 'name.en': 1 }).lean();
  const activeDistricts = allDistricts.filter((d) => d.active);
  const inactiveDistricts = allDistricts.filter((d) => !d.active);

  const searchText = [explicitCandidate, normalizedText].filter(Boolean).join(' ').trim();
  const lower = searchText
    .replace(/மாவட்டம்|மாவட்டத்தில்|மாவட்டத்திற்கு|மாவட்டத்துல/g, ' ')
    .replace(/\bdistrict\b/gi, ' ')
    .toLowerCase();

  const findDistrictMatchInPool = (pool: any[]) => {
    const exactMatches: any[] = [];
    for (const d of pool) {
      const enLower = d.name.en.toLowerCase();
      const taClean = (d.name.ta || '').trim();
      const hitEn = new RegExp(`\\b${enLower}\\b`, 'i').test(lower);
      const hitTa = taClean && searchText.includes(taClean);
      if (hitEn || hitTa) {
        exactMatches.push(d);
      }
    }
    if (exactMatches.length > 0) return exactMatches;

    // Check curated aliases mapped against DB canonical names
    const aliasMatches: any[] = [];
    for (const [alias, canonical] of Object.entries(DISTRICT_ALIAS_TO_CANONICAL)) {
      const hitAlias = /^[a-z]+$/.test(alias)
        ? new RegExp(`\\b${alias}\\b`, 'i').test(lower)
        : searchText.includes(alias);
      if (hitAlias) {
        const found = pool.find((d) => d.name.en.toLowerCase() === canonical.toLowerCase());
        if (found && !aliasMatches.some((m) => String(m._id) === String(found._id))) {
          aliasMatches.push(found);
        }
      }
    }
    if (aliasMatches.length > 0) return aliasMatches;

    // Careful fuzzy match on English tokens >= 5 chars (edit distance <= 2)
    const tokens = lower.match(/[a-z]{5,}/g) || [];
    const fuzzyMatches: any[] = [];
    for (const token of tokens) {
      for (const d of pool) {
        const enLower = d.name.en.toLowerCase();
        if (Math.abs(token.length - enLower.length) <= 2 && levenshtein(token, enLower) <= 2) {
          if (!fuzzyMatches.some((m) => String(m._id) === String(d._id))) {
            fuzzyMatches.push(d);
          }
        }
      }
    }
    return fuzzyMatches;
  };

  const activeHits = findDistrictMatchInPool(activeDistricts);
  if (activeHits.length === 1) {
    return {
      matchedDistrict: activeHits[0] as IDistrict,
      inactiveDistrictMatched: null,
      ambiguousDistricts: []
    };
  }
  if (activeHits.length > 1) {
    return {
      matchedDistrict: null,
      inactiveDistrictMatched: null,
      ambiguousDistricts: activeHits as IDistrict[]
    };
  }

  const inactiveHits = findDistrictMatchInPool(inactiveDistricts);
  if (inactiveHits.length > 0) {
    return {
      matchedDistrict: null,
      inactiveDistrictMatched: inactiveHits[0] as IDistrict,
      ambiguousDistricts: []
    };
  }

  return {
    matchedDistrict: null,
    inactiveDistrictMatched: null,
    ambiguousDistricts: []
  };
};

export const getDynamicVocabularySummary = (services: IService[]) => {
  return services
    .filter((s) => s.active && s.category !== 'M_POST')
    .map((s) => ({
      serviceId: String(s._id),
      code: s.code,
      category: s.category,
      name: s.name,
      options: (s.options || [])
        .filter((o) => o.active)
        .map((o) => ({
          optionKey: o.optionKey,
          name: o.name,
          pricingModel: o.pricingModel,
          unit: o.unit
        }))
    }));
};
