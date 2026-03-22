// @ts-nocheck
import { createClient } from "npm:@supabase/supabase-js@2";
import { detectNSFWCombined } from "./nsfw.ts";
import * as fal from "npm:@fal-ai/serverless-client";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function calculateCredits(params: {
  quality_steps: number;
  aspect_ratio: string;
  num_images: number;
  prompt_enhancement: boolean;
}) {
  let credits = 1;
  if (params.quality_steps >= 6) credits += 1;
  if (params.aspect_ratio === "21:9") credits += 1;
  if (params.num_images > 2) credits += (params.num_images - 2) * 0.5;
  if (params.prompt_enhancement) credits += 0.5;
  return Math.ceil(credits);
}

function aspectToFalImageSize(ratio: string): string | { width: number; height: number } {
  const r = ratio.replace(/\s/g, "");
  const map: Record<string, string> = {
    "1:1": "square_hd",
    "3:4": "portrait_4_3",
    "4:3": "landscape_4_3",
    "16:9": "landscape_16_9",
    "21:9": "landscape_16_9",
  };

  const userMap: Record<string, { width: number; height: number }> = {
    'square': { width: 1024, height: 1024 },
    'portrait': { width: 768, height: 1024 },
    'landscape': { width: 1024, height: 768 },
    'ultrawide': { width: 1344, height: 768 }
  };

  if (userMap[r]) return userMap[r];
  return map[r] ?? "square_hd";
}

function parseSeed(seed: unknown): number | undefined {
  if (seed === null || seed === undefined || seed === "") return undefined;
  const n = typeof seed === "number" ? seed : Number(String(seed));
  return Number.isFinite(n) ? Math.floor(n) : undefined;
}

function normalizeAcceleration(v: unknown): "none" | "regular" | "high" {
  if (v === "regular" || v === "high") return v;
  return "none";
}

const DEFAULT_FAL_T2I = "fal-ai/z-image-turbo";
const DEFAULT_FAL_I2I = "fal-ai/z-image-turbo/image-to-image";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const falKey = Deno.env.get("FAL_KEY");
    const supabase = createClient(supabaseUrl, supabaseKey);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const {
      prompt,
      negative_prompt = '',
      aspect_ratio = '1:1',
      num_images = 1,
      quality_steps = 8,
      prompt_enhancement = false,
      seed,
      output_format = 'png',
      type = 'text-to-image',
      strength = 0.6,
      source_image_url,
      acceleration: accelerationRaw,
    } = body;

    if (!prompt) {
      return new Response(JSON.stringify({ error: "Prompt is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!falKey) {
      return new Response(
        JSON.stringify({
          error: "FAL_KEY is not configured",
          message: "Set the FAL_KEY secret for Edge Functions in the Supabase dashboard.",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // STEP 1: NSFW Detection (BEFORE API call)
    console.log(`🔍 Checking prompt: "${prompt.substring(0, 50)}..."`);
    const nsfwCheck = detectNSFWCombined(String(prompt), negative_prompt ? String(negative_prompt) : undefined);

    if (nsfwCheck.isNSFW) {
      console.log('🚫 NSFW content detected in pre-flight check!', nsfwCheck);
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

      await supabase.from('nsfw_attempts').insert({
        user_id: user.id,
        prompt: String(prompt).slice(0, 2000),
        reason: nsfwCheck.reason,
        confidence: nsfwCheck.confidence,
        ip_address: ip
      });

      return new Response(
        JSON.stringify({
          error: 'Content Policy Violation',
          message: nsfwCheck.reason || 'Your prompt contains inappropriate content that violates our usage policy.',
          code: 'NSFW_DETECTED',
          confidence: nsfwCheck.confidence
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    console.log('✅ Prompt passed NSFW check');

    // STEP 2: Calculate credits
    const ar = aspect_ratio || "1:1";
    const nImg = Math.min(4, Math.max(1, Number(num_images) || 1));
    const steps = Math.min(12, Math.max(1, Number(quality_steps) || 8));
    const enhance = !!prompt_enhancement;
    const acceleration = normalizeAcceleration(accelerationRaw);
    const fmt = (output_format || "png").toLowerCase();
    const outFmt = fmt === "jpeg" || fmt === "jpg" ? "jpeg" : fmt === "webp" ? "webp" : "png";

    const creditsRequired = calculateCredits({
      quality_steps: steps,
      aspect_ratio: ar,
      num_images: nImg,
      prompt_enhancement: enhance,
    });

    // STEP 3: Check user credits
    const { data: profile } = await supabase
      .from("profiles")
      .select("credits_balance")
      .eq("id", user.id)
      .single();

    if (!profile || profile.credits_balance < creditsRequired) {
      return new Response(
        JSON.stringify({
          error: "Insufficient credits",
          required: creditsRequired,
          available: profile?.credits_balance || 0,
        }),
        { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const genType = type === "image-to-image" ? "image-to-image" : "text-to-image";
    const safeSourceUrl =
      typeof source_image_url === "string" &&
      source_image_url.length > 0 &&
      source_image_url.length < 6_000_000 &&
      !source_image_url.startsWith("data:text/")
        ? source_image_url
        : null;

    if (genType === "image-to-image" && !safeSourceUrl) {
      return new Response(
        JSON.stringify({
          error: "Source image required",
          message: "Image-to-image requires a valid source image.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const dbSourcePersist =
      typeof source_image_url === "string" &&
      source_image_url.length > 0 &&
      source_image_url.length < 2048 &&
      !source_image_url.startsWith("data:")
        ? source_image_url
        : null;

    // Pre-insert generation record
    const { data: generation, error: genError } = await supabase
      .from("generations")
      .insert({
        user_id: user.id,
        type: genType,
        prompt,
        negative_prompt: negative_prompt || null,
        source_image_url: dbSourcePersist,
        settings: {
          aspect_ratio: ar,
          quality_steps: steps,
          num_images: nImg,
          prompt_enhancement: enhance,
          seed: seed ?? null,
          output_format: outFmt,
          strength: strength ?? null,
          acceleration,
        },
        credits_used: creditsRequired,
        status: "processing",
        generated_images: [],
      })
      .select()
      .single();

    if (genError || !generation) {
      console.error("Generation insert error:", genError);
      return new Response(JSON.stringify({ error: "Failed to create generation" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // STEP 5: Call fal.ai Z-Image Turbo API
    console.log('🎨 Calling fal.ai API...');
    const startTime = Date.now();
    const t2iEndpoint = Deno.env.get("FAL_T2I_ENDPOINT") ?? DEFAULT_FAL_T2I;
    const i2iEndpoint = Deno.env.get("FAL_I2I_ENDPOINT") ?? DEFAULT_FAL_I2I;

    let falInput: Record<string, unknown>;
    const imageSize = aspectToFalImageSize(ar);

    if (genType === "image-to-image") {
      falInput = {
        prompt: enhance ? `${prompt}, highly detailed, professional quality` : prompt,
        image_url: safeSourceUrl!,
        strength: typeof strength === "number" ? strength : 0.6,
        image_size: "auto",
        num_inference_steps: steps,
        num_images: nImg,
        enable_safety_checker: true,
        enable_prompt_expansion: enhance,
        output_format: outFmt,
        sync_mode: false,
        acceleration,
      };
      const sd = parseSeed(seed);
      if (sd !== undefined) falInput.seed = sd;
    } else {
      falInput = {
        prompt: enhance ? `${prompt}, highly detailed, professional quality` : prompt,
        image_size: imageSize,
        num_inference_steps: steps,
        num_images: nImg,
        enable_safety_checker: true,
        enable_prompt_expansion: enhance,
        output_format: outFmt,
        sync_mode: false,
        acceleration,
      };
      const sd = parseSeed(seed);
      if (sd !== undefined) falInput.seed = sd;
    }

    const endpoint = genType === "image-to-image" ? i2iEndpoint : t2iEndpoint;
    fal.config({ credentials: falKey });

    let falResult: any;
    try {
      falResult = await fal.subscribe(endpoint, {
        input: falInput,
        logs: true,
        onQueueUpdate: (update: any) => {
          console.log("Queue update:", update);
        }
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error('Fal.ai error:', msg);
      await supabase
        .from("generations")
        .update({ status: "failed", error_message: msg.slice(0, 500) })
        .eq("id", generation.id);
      return new Response(
        JSON.stringify({ error: "Generation failed", message: msg }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const generationTime = Date.now() - startTime;
    console.log(`✅ Generation completed in ${generationTime}ms`);

    const falPayload = falResult.data ? falResult.data : falResult;
    const rawImages = falPayload.images || [];
    
    // Improved NSFW concepts check
    const nsfwFlag = falPayload.has_nsfw_concepts;
    const hasImageLevelNsfw = Array.isArray(rawImages) && rawImages.some((img: any) =>
      img.has_nsfw_concept === true || img.has_nsfw_concepts === true
    );
    const nsfwDetected = Array.isArray(nsfwFlag) ? nsfwFlag.some(Boolean) : (!!nsfwFlag);

    if (nsfwDetected || hasImageLevelNsfw) {
      console.log('🚫 NSFW output detected by fal.ai safety checker');
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
      await supabase.from("nsfw_attempts").insert({
        user_id: user.id,
        prompt: String(prompt).slice(0, 2000),
        reason: "Provider safety checker flagged output as NSFW",
        confidence: 95,
        ip_address: ip,
      });
      await supabase
        .from("generations")
        .update({ status: "failed", error_message: "Output blocked by content safety policy" })
        .eq("id", generation.id);

      return new Response(
        JSON.stringify({
          error: "Content Policy Violation",
          message: "The generated content was flagged as inappropriate and blocked by our safety policy.",
          code: "NSFW_OUTPUT",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!rawImages || rawImages.length === 0) {
      await supabase
        .from("generations")
        .update({ status: "failed", error_message: "No images returned from provider" })
        .eq("id", generation.id);
      return new Response(JSON.stringify({ error: "No images generated" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // STEP 7: Upload images to Supabase Storage
    const uploaded = [];
    const ext = outFmt === "jpeg" ? "jpg" : outFmt;

    for (let i = 0; i < rawImages.length; i++) {
      const item = rawImages[i];
      if (!item?.url) continue;

      const imgRes = await fetch(item.url);
      if (!imgRes.ok) continue;

      const blob = await imgRes.blob();
      const fileName = `${generation.id}_${i}.${ext}`;
      const filePath = `${user.id}/${generation.id}/${fileName}`;
      const contentType = outFmt === "jpeg" ? "image/jpeg" : outFmt === "webp" ? "image/webp" : "image/png";

      const { error: upErr } = await supabase.storage.from("generated-images").upload(filePath, blob, {
        contentType,
        upsert: true,
      });

      if (upErr) {
        console.error("Storage upload error:", upErr);
        continue;
      }

      const { data: urlData } = supabase.storage.from('generated-images').getPublicUrl(filePath);

      uploaded.push({
        url: urlData.publicUrl,
        width: item.width ?? 1024,
        height: item.height ?? 1024,
      });
    }

    if (uploaded.length === 0) {
      await supabase
        .from("generations")
        .update({ status: "failed", error_message: "Failed to persist images" })
        .eq("id", generation.id);
      return new Response(JSON.stringify({ error: "Failed to store generated images" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // STEP 8: Save to database
    await supabase
      .from("generations")
      .update({
        generated_images: uploaded,
        generation_time_ms: generationTime,
        status: "completed",
      })
      .eq("id", generation.id);

    // STEP 9: Deduct credits via RPC
    const { data: creditData, error: creditError } = await supabase.rpc('deduct_credits', {
      p_user_id: user.id,
      p_amount: creditsRequired,
      p_generation_id: generation.id,
      p_description: `Image generation: ${String(prompt).slice(0, 50)}...`
    });

    if (creditError) {
      console.error('Credit deduction error:', creditError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        id: generation.id,
        images: uploaded,
        credits_used: creditsRequired,
        credits_remaining: creditData?.new_balance ?? (profile.credits_balance - creditsRequired),
        generation_time_ms: generationTime,
        message: `Successfully generated ${uploaded.length} image(s)`
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Internal generation error:", error);

    // Determine appropriate status code
    let status = 500;
    const msg = error.message || 'An unexpected error occurred';

    if (msg.includes("Insufficient credits")) status = 402;
    if (msg.includes("NSFW") || msg.includes("Content Policy")) status = 400;

    return new Response(JSON.stringify({
      error: "Generation failed",
      message: msg
    }), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
