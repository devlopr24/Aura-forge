export function calculateCredits(params: {
  type: "text-to-image" | "image-to-image";
  quality_steps: number;
  aspect_ratio: string;
  num_images: number;
  prompt_enhancement: boolean;
  strength?: number;
}): number {
  let credits = 1;

  if (params.quality_steps >= 6) credits += 1;
  if (params.aspect_ratio === "21:9") credits += 1;
  if (params.num_images > 2) credits += (params.num_images - 2) * 0.5;
  if (params.prompt_enhancement) credits += 0.5;
  if (params.type === "image-to-image" && params.strength && params.strength > 0.8) credits += 0.5;

  return Math.ceil(credits);
}
