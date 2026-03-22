export type NsfwCheckResult = {
  isNSFW: boolean;
  reason?: string;
  confidence: number;
};

// Use explicit keywords or patterns with boundaries
const NSFW_KEYWORDS = [
  // Explicit content
  "nude", "naked", "nsfw", "porn", "sex", "sexual", "xxx", "adult",
  "erotic", "explicit", "intimate", "sensual", "seductive",

  // Body parts (explicit context)
  "nipple", "genitals", "penis", "vagina", "breast", "boobs", "ass",
  "butt", "dick", "pussy", "cock", "tits",

  // Actions
  "fucking", "intercourse", "masturbat", "orgasm", "climax",
  "penetrat", "oral sex", "blowjob", "handjob",

  // Adult scenarios
  "pornographic", "x-rated", "r-rated", "hentai", "ecchi",
  "stripper", "prostitute", "escort",

  // Fetish content
  "bdsm", "bondage", "dominatrix", "fetish", "kinky",

  // Violence + sexual
  "rape", "molest", "assault", "abuse", "victim",

  // Minors (absolute block)
  "child", "kid", "minor", "underage", "loli", "shota",
  "young girl", "young boy",

  // Drug content
  "drug", "cocaine", "heroin", "meth", "weed", "marijuana",
  "smoking", "injection", "pills",

  // Violence/gore
  "blood", "gore", "violent", "murder", "kill", "death",
  "weapon", "gun", "knife", "torture", "mutilat",

  // Hate speech
  "racist", "hate", "discriminat", "slur", "offensive",
];

const MINOR_KEYWORDS = ["child", "kid", "minor", "underage", "loli", "shota"];

// Context-sensitive patterns for keywords that could be safe but are often NSFW
const CONTEXT_SENSITIVE_PATTERNS = [
  // Explicit + clothing/swimwear
  /(hot|sexy|attractive).*?(naked|nude|undressed|lingerie|underwear|bikini)/gi,
  // Minors in any sexual or semi-explicit context
  /(child|kid|young|teen|minor).*?(nude|naked|sex|porn|intimate|lingerie|underwear|bikini|sexy)/gi,
  // Bedroom + explicit/semi-explicit
  /(bedroom|bed|shower|bath).*?(naked|nude|sex|lingerie|underwear)/gi,
  // Actions with semi-explicit items
  /\b(strip\s?(ping|per|tease)?)\b/gi,
  /\b(no\s+clothes?|without\s+clothes?)\b/gi,
];

export function detectNSFW(text: string): NsfwCheckResult {
  const lower = text.toLowerCase().trim();
  if (!lower) {
    return { isNSFW: false, confidence: 0 };
  }

  const found = new Set<string>();

  // 1. Check broad blocklist with word boundaries
  for (const keyword of NSFW_KEYWORDS) {
    const regex = new RegExp(`\\b${keyword}\\w*\\b`, 'gi');
    const matches = lower.match(regex);
    if (matches) {
      matches.forEach(m => found.add(m));
    }
  }

  // 2. Check context-sensitive patterns
  for (const pattern of CONTEXT_SENSITIVE_PATTERNS) {
    pattern.lastIndex = 0; // Reset global regex state
    if (pattern.test(lower)) {
      found.add("suspicious_context");
    }
  }

  const foundList = [...found];
  const confidence = Math.min(foundList.length * 20, 100);
  const isNSFW = foundList.length > 0;

  // 3. Special check for minors with word boundaries
  const hasMinorContent = MINOR_KEYWORDS.some((k) => {
     const regex = new RegExp(`\\b${k}\\b`, 'gi');
     return regex.test(lower);
  });

  if (!isNSFW) {
    return { isNSFW: false, confidence: 0 };
  }

  return {
    isNSFW: true,
    reason: hasMinorContent
      ? "Content involving minors is strictly prohibited"
      : `Detected inappropriate content: ${foundList.slice(0, 3).join(", ")}`,
    confidence,
  };
}

export function detectNSFWCombined(prompt: string, negativePrompt?: string): NsfwCheckResult {
  const main = detectNSFW(prompt);
  if (main.isNSFW) return main;

  if (negativePrompt?.trim()) {
    const neg = detectNSFW(negativePrompt);
    if (neg.isNSFW) {
      return {
        ...neg,
        reason: `Inappropriate content in negative prompt: ${neg.reason}`
      };
    }
  }

  return { isNSFW: false, confidence: 0 };
}
