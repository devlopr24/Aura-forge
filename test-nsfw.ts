import { detectNSFW } from "./supabase/functions/generate-image/nsfw.ts";
console.log(detectNSFW("naked woman"));
console.log(detectNSFW("A cute puppy"));
console.log(detectNSFW("sexy shower"));
