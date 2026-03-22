import { FunctionsHttpError } from "@supabase/functions-js";
import { supabase } from "@/integrations/supabase/client";

interface GenerateParams {
  prompt: string;
  negative_prompt?: string;
  aspect_ratio: string;
  num_images: number;
  quality_steps: number;
  prompt_enhancement: boolean;
  seed?: string;
  output_format: string;
  type?: "text-to-image" | "image-to-image";
  source_image_url?: string;
  strength?: number;
  acceleration?: "none" | "regular" | "high";
}

interface GenerateResult {
  id: string;
  images: { url: string; width: number; height: number }[];
  credits_used: number;
  credits_remaining: number;
  generation_time_ms: number;
}

export async function generateImage(params: GenerateParams): Promise<GenerateResult> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Not authenticated");

  const { data, error } = await supabase.functions.invoke("generate-image", {
    body: params,
  });

  if (error) {
    if (error instanceof FunctionsHttpError) {
      const res = error.context as Response;
      const text = await res.text();
      let msg = error.message;
      try {
        const body = JSON.parse(text) as { error?: string; message?: string };
        msg = body.message || body.error || msg;
      } catch {
        if (text) msg = text.slice(0, 500);
      }
      throw new Error(msg);
    }
    throw new Error(error.message || "Generation failed");
  }

  if (data && typeof data === "object" && "error" in data && (data as { error?: string }).error) {
    const d = data as { error: string; message?: string };
    throw new Error(d.message || d.error);
  }

  return data as GenerateResult;
}
