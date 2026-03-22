export type NsfwCheckResult = {
  isNSFW: boolean;
  reason?: string;
  confidence: number;
};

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
  "lingerie", "underwear", "bikini", "stripper", "prostitute", "escort",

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

const NSFW_PATTERNS = [
  /\b(sex|fuck|porn|nude|naked)\w*\b/gi,
  /\b(breast|nipple|genital|penis|vagina)\w*\b/gi,
  /\b(minor|child|kid|underage)\s+(naked|nude|sex|porn)/gi,
  /\b(no\s+clothes?|without\s+clothes?)\b/gi,
  /\b(strip\s?(ping|per|tease)?)\b/gi,
];

const SUSPICIOUS_CONTEXT = [
  // Explicit + body parts
  /(beautiful|hot|sexy|attractive)\s+(naked|nude|undressed)/gi,
  // Minors in any sexual context
  /(child|kid|young|teen|minor).*?(nude|naked|sex|porn|intimate)/gi,
  // Bedroom + explicit
  /(bedroom|bed|shower|bath).*?(naked|nude|sex)/gi,
];

const MINOR_KEYWORDS = ["child", "kid", "minor", "underage", "loli", "shota"];

export function detectNSFW(text: string): NsfwCheckResult {
  const lower = text.toLowerCase().trim();
  if (!lower) {
    return { isNSFW: false, confidence: 0 };
  }

  const found = new Set<string>();

  for (const keyword of NSFW_KEYWORDS) {
    if (lower.includes(keyword)) found.add(keyword);
  }

  for (const pattern of NSFW_PATTERNS) {
    const matches = lower.match(pattern);
    if (matches) matches.forEach((m) => found.add(m));
  }

  for (const context of SUSPICIOUS_CONTEXT) {
    if (new RegExp(context.source, context.flags).test(lower)) {
      found.add("suspicious_context");
    }
  }

  const foundList = [...found];
  const confidence = Math.min(foundList.length * 20, 100);
  const isNSFW = foundList.length > 0;

  // Special: Absolute block for minors
  const hasMinorContent = MINOR_KEYWORDS.some((k) => lower.includes(k));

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
    return detectNSFW(negativePrompt);
  }
  return { isNSFW: false, confidence: 0 };
}
