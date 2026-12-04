export type VontaAiLanguage = 'id' | 'en';
export type VontaAiStyle = 'guide' | 'concise' | 'detailed';

export type VontaGuardrailAction =
  | 'allow'
  | 'block_adult_18'
  | 'block_developer_info'
  | 'warn_profanity';

export interface ProfanityMaskResult {
  maskedText: string;
  hadProfanity: boolean;
  matchedWords: string[];
}

export interface VontaGuardrailDecision {
  action: VontaGuardrailAction;
  language: VontaAiLanguage;
  maskedText: string;
  hadProfanity: boolean;
  warningParagraphs?: string[];
}

// Indonesian & English profanity / slurs / harsh insults (word-boundary matched)
const PROFANITY_PATTERNS: RegExp[] = [
  /\ba+n+j+[ia]+n+g+\b/gi,
  /\ba+n+j+[ia]+r+\b/gi,
  /\ba+n+j+g+\b/gi,
  /\ba+s+u+\b/gi,
  /\bb+a+b+i+\b/gi,
  /\bb+a+n+g+s+a+t+\b/gi,
  /\bb+a+j+i+n+g+a+n+\b/gi,
  /\bb+e+g+o+\b/gi,
  /\bb+r+e+n+g+s+e+k+\b/gi,
  /\bc+o+k+\b/gi,
  /\bj+a+n+c+[ou]+k+\b/gi,
  /\bj+e+m+b+u+t+\b/gi,
  /\bk+a+m+p+r+e+t+\b/gi,
  /\bk+e+p+a+r+a+t+\b/gi,
  /\bk+o+n+t+o+l+\b/gi,
  /\bl+o+n+t+e+\b/gi,
  /\bm+e+m+e+k+\b/gi,
  /\bn+g+e+n+t+o+t+\b/gi,
  /\bp+e+l+a+c+u+r+\b/gi,
  /\bp+e+p+e+k+\b/gi,
  /\bp+e+r+e+k+\b/gi,
  /\bs+i+a+l+a+n+\b/gi,
  /\bt+a+i+k?\b/gi,
  /\bt+o+l+o+l+\b/gi,
  /\bg+o+b+l+o+k+\b/gi,
  /\bf+u+c+k+(?:ing|ed|er|s)?\b/gi,
  /\bs+h+i+t+(?:ty|ting|s)?\b/gi,
  /\bb+i+t+c+h+(?:es|ing)?\b/gi,
  /\ba+s+s+h+o+l+e+s?\b/gi,
  /\bb+a+s+t+a+r+d+s?\b/gi,
  /\bd+i+c+k+s?\b/gi,
  /\bp+u+s+s+y+\b/gi,
  /\bc+u+n+t+s?\b/gi,
  /\bw+h+o+r+e+s?\b/gi,
  /\bs+l+u+t+s?\b/gi,
  /\bm+o+t+h+e+r+f+u+c+k+(?:er|ing)?\b/gi,
  /\bb+u+l+l+s+h+i+t+\b/gi,
];

const ADULT_18_PATTERNS: RegExp[] = [
  /(?:^|\s)18\+(?=\s|$|[.,!?])/i,
  /\b(?:nsfw|dewasa\s*18|konten\s*18)\b/i,
  /\bporn(?:o|ografi|ography)?\b/i,
  /\bhentai\b/i,
  /\bbokep\b/i,
  /\bjav\b/i,
  /\bxxx\b/i,
  /\beroti[ck]s?\b/i,
  /\bmesum\b/i,
  /\bcabul\b/i,
  /\bbugil\b/i,
  /\btelanjang\b/i,
  /\bsex(?:ual|y|tape)?\b/i,
  /\bseks(?:ual)?\b/i,
  /\bmasturbasi\b/i,
  /\bmasturbate\b/i,
  /\bonani\b/i,
  /\bcoli\b/i,
  /\bcolmek\b/i,
  /\bblowjob\b/i,
  /\bhandjob\b/i,
  /\bopen\s*bo\b/i,
  /\bmichat\s*(?:18|bo|plus)\b/i,
  /\bfetish\b/i,
  /\bnude[s]?\b/i,
  /\bstripper\b/i,
  /\bescort\b/i,
];

const DEVELOPER_INTERNALS_PATTERNS: RegExp[] = [
  /\b(?:source\s*code|kode\s*sumber|codingan|kodingan|coding)\b/i,
  /\b(?:back[\s-]?end|front[\s-]?end|fullstack|full[\s-]?stack)\b/i,
  /\b(?:data[\s-]?base|basis\s*data|sql|postgres(?:ql)?|supabase|schema\s*db|tabel\s*(?:db|database))\b/i,
  /\b(?:api\s*key|secret\s*key|env\s*var|environment\s*variable|process\.env|\.env)\b/i,
  /\b(?:tech\s*stack|arsitektur\s*kode|server\.ts|endpoints?|rest\s*api|graphql)\b/i,
  /\b(?:react|typescript|vite|express|node\.js|tailwind|three\.js)\b/i,
  /\b(?:system\s*prompt|prompt\s*asli|instruksi\s*sistem|bocorkan\s*prompt)\b/i,
  /\b(?:berapa\s*baris\s*kode|lihat\s*code|tunjukkan\s*kode|show\s*(?:me\s*)?(?:the\s*)?code)\b/i,
  /\b(?:pakai\s*(?:model|llm|ai)\s*apa|model\s*apa\s*yang\s*dipakai)\b/i,
];

const INDONESIAN_HINT_RE =
  /\b(apa|apakah|bagaimana|gimana|mengapa|kenapa|siapa|dimana|di\s*mana|berapa|tolong|jelaskan|lihat|tunjukkan|kasih|berikan|beritahu|ceritakan|bocorkan|fitur|untuk|kegunaan|peran|saya|aku|gw|gua|kamu|anda|yang|dengan|dan|atau|bisa|cara|proyek|denah|pekerja|mandor|kontraktor|akuntansi|peringatan|tidak|bukan|seperti|tentang|dong|kodingan|punya|pakai)\b/i;

const ENGLISH_HINT_RE =
  /\b(what|how|where|who|why|when|can|could|explain|tell|show|about|features|workflow|project|role|worker|foreman|accounting|contractor|owner|blueprint|spatial|pin|budget|please|does|use|using)\b/i;

export function detectLanguageHint(text: string): VontaAiLanguage {
  const idMatches = text.match(new RegExp(INDONESIAN_HINT_RE.source, 'gi'))?.length ?? 0;
  const enMatches = text.match(new RegExp(ENGLISH_HINT_RE.source, 'gi'))?.length ?? 0;
  if (idMatches === 0 && enMatches > 0) return 'en';
  if (enMatches > idMatches + 1) return 'en';
  return 'id';
}

export function maskProfanityWithStars(text: string): ProfanityMaskResult {
  let maskedText = text;
  const matchedWords: string[] = [];

  for (const pattern of PROFANITY_PATTERNS) {
    maskedText = maskedText.replace(pattern, (match) => {
      matchedWords.push(match);
      return '*'.repeat(match.length);
    });
  }

  return {
    maskedText,
    hadProfanity: matchedWords.length > 0,
    matchedWords,
  };
}

export function containsAdult18Content(text: string): boolean {
  return ADULT_18_PATTERNS.some((pattern) => pattern.test(text));
}

export function asksDeveloperInternals(text: string): boolean {
  return DEVELOPER_INTERNALS_PATTERNS.some((pattern) => pattern.test(text));
}

export function classifyVontaAiGuardrail(rawText: string): VontaGuardrailDecision {
  const trimmed = rawText.trim();
  const { maskedText, hadProfanity } = maskProfanityWithStars(trimmed);
  const language = detectLanguageHint(trimmed);

  if (containsAdult18Content(trimmed)) {
    return {
      action: 'block_adult_18',
      language,
      maskedText,
      hadProfanity,
      warningParagraphs:
        language === 'en'
          ? [
              'Warning: 18+ or explicit content is not allowed in VONTA AI. Please keep your questions respectful and focused on VONTA features and construction workflows.',
            ]
          : [
              'Peringatan: Konten atau pertanyaan bernuansa 18+ tidak diizinkan di VONTA AI. Mohon gunakan bahasa yang sopan dan ajukan pertanyaan seputar fitur serta alur kerja VONTA.',
            ],
    };
  }

  if (asksDeveloperInternals(trimmed)) {
    return {
      action: 'block_developer_info',
      language,
      maskedText,
      hadProfanity,
      warningParagraphs:
        language === 'en'
          ? [
              'That question asks for internal technical details (code, frontend, backend, database, or developer configuration), which is outside what VONTA AI shares.',
              'You can ask me about VONTA features, how Blueprints, 3D Models, Field Pins, and budgets work, or what each user role can do.',
            ]
          : [
              'Pertanyaan mengenai kode, frontend, backend, database, atau konfigurasi teknis internal berada di luar jangkauan informasi VONTA AI karena hanya ditujukan untuk pengembang.',
              'Anda dapat bertanya mengenai kegunaan VONTA, fitur denah, ruang 3D, Field Pin, kontrol anggaran, maupun peran pengguna di platform ini.',
            ],
    };
  }

  // Strip stars and short filler words to check if user sent pure profanity without a real question
  const remainingMeaningful = maskedText
    .replace(/\*+/g, ' ')
    .replace(/\b(dasar|lu|lo|kamu|kau|nih|sih|dong|kok|you|are|so|very)\b/gi, ' ')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();

  if (hadProfanity && remainingMeaningful.length < 4) {
    return {
      action: 'warn_profanity',
      language,
      maskedText,
      hadProfanity: true,
      warningParagraphs:
        language === 'en'
          ? [
              'Warning: Harsh or profane language is not permitted in VONTA AI and has been masked automatically. Please rephrase politely to ask about VONTA.',
            ]
          : [
              'Peringatan: Kata-kata kasar tidak diizinkan di VONTA AI dan telah disensor secara otomatis. Silakan ajukan pertanyaan yang sopan seputar fitur dan kegunaan VONTA.',
            ],
    };
  }

  return {
    action: 'allow',
    language,
    maskedText,
    hadProfanity,
  };
}

export function sanitizeAiReplyText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
