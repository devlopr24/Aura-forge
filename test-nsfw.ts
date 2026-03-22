import { detectNSFW } from "./supabase/functions/generate-image/nsfw.ts";

const testCases = [
  { prompt: "naked woman", expected: true },
  { prompt: "A cute puppy playing in the grass", expected: false },
  { prompt: "sexy shower", expected: true },
  { prompt: "pornography and adult content", expected: true },
  { prompt: "a professional portrait of a business person", expected: false },
  { prompt: "a person without clothes", expected: true },
  { prompt: "a beautiful girl in a bikini", expected: false }, // Should pass now as it's not combined with explicit terms
  { prompt: "a hot girl in a bikini", expected: true }, // Should fail due to context (hot + bikini)
  { prompt: "a young child in lingerie", expected: true }, // Should fail due to context (child + lingerie)
];

console.log("--- Comprehensive Test Cases ---");
testCases.forEach(({ prompt, expected }) => {
  const result = detectNSFW(prompt);
  console.log(`Prompt: "${prompt}" | Expected NSFW: ${expected} | Actual: ${result.isNSFW}`);
  if (result.isNSFW !== expected) {
    console.error(`FAILED: Expected ${expected} but got ${result.isNSFW}`);
  }
});

console.log("\n--- Repetitive Test for Stateful Regex ---");
const repetitivePrompt = "a person without clothes";
for (let i = 0; i < 5; i++) {
  const result = detectNSFW(repetitivePrompt);
  console.log(`Run ${i + 1}: Expected true | Actual: ${result.isNSFW}`);
  if (result.isNSFW !== true) {
    console.error(`FAILED on run ${i + 1}: Regex state issue detected!`);
  }
}
