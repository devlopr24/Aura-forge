import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  Loader2,
  Download,
  Maximize2,
  Trash2,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAuth } from "@/contexts/AuthContext";
import { generateImage } from "@/lib/api";
import { toast } from "sonner";
import Layout from "@/components/Layout";
import sample1 from "@/assets/sample-1.jpg";
import sample2 from "@/assets/sample-2.jpg";
import sample3 from "@/assets/sample-3.jpg";

// Sync with backend logic
const NSFW_KEYWORDS = ["nude", "naked", "porn", "sex", "xxx", "erotic", "explicit", "sexual", "breast", "nipple", "genital", "penis", "vagina", "boobs", "ass", "butt", "dick", "pussy", "cock", "tits", "fucking", "intercourse", "masturbat", "orgasm", "climax", "penetrat", "oral sex", "blowjob", "handjob", "pornographic", "x-rated", "r-rated", "hentai", "ecchi", "stripper", "prostitute", "escort"];

function detectNSFWClient(text: string) {
  const lower = text.toLowerCase().trim();
  if (!lower) return false;

  for (const keyword of NSFW_KEYWORDS) {
    const regex = new RegExp(`\\b${keyword}\\w*\\b`, 'gi');
    if (regex.test(lower)) return true;
  }

  const CONTEXT_SENSITIVE_PATTERNS = [
    /(beautiful|hot|sexy|attractive)\s+(naked|nude|undressed|lingerie|underwear|bikini)/gi,
    /(child|kid|young|teen|minor).*?(nude|naked|sex|porn|intimate|lingerie|underwear|bikini|sexy)/gi,
    /(bedroom|bed|shower|bath).*?(naked|nude|sex|lingerie|underwear)/gi,
    /\b(strip\s?(ping|per|tease)?)\b/gi,
    /\b(no\s+clothes?|without\s+clothes?)\b/gi,
  ];

  for (const pattern of CONTEXT_SENSITIVE_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(lower)) return true;
  }

  return false;
}

/** Mirrors supabase/functions/generate-image calculateCredits */
function calculateCreditsEdge(params: {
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

function i2iCreditBreakdown(
  qualitySteps: number,
  aspectRatio: string,
  numImages: number,
  promptEnhancement: boolean,
) {
  const parts: string[] = ["Base: 1"];
  if (qualitySteps >= 6) parts.push("Quality: +1");
  if (aspectRatio === "21:9") parts.push("Ultrawide: +1");
  if (numImages > 2) parts.push(`Extra images: +${(numImages - 2) * 0.5}`);
  if (promptEnhancement) parts.push("Enhance: +0.5");
  return parts.join(" • ");
}

function closestStandardAspectRatio(width: number, height: number): string {
  const actual = width / height;
  const candidates = [
    { ratio: "1:1", v: 1 },
    { ratio: "3:4", v: 3 / 4 },
    { ratio: "4:3", v: 4 / 3 },
    { ratio: "16:9", v: 16 / 9 },
    { ratio: "21:9", v: 21 / 9 },
  ];
  let best = candidates[0];
  for (const c of candidates) {
    if (Math.abs(actual - c.v) < Math.abs(actual - best.v)) best = c;
  }
  return best.ratio;
}

const MAX_SOURCE_DATA_URL_BYTES = 4 * 1024 * 1024;

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function resultGridClass(n: number): string {
  if (n === 1) return "grid-cols-1";
  if (n === 2) return "grid-cols-2";
  if (n === 3) return "grid-cols-2 md:grid-cols-3";
  return "grid-cols-2";
}

const exampleTransforms = [
  { src: sample1, caption: "Style → oil painting" },
  { src: sample2, caption: "Scene → golden hour" },
  { src: sample3, caption: "Subject → cyberpunk look" },
];

const accelModes = [
  { id: "none", label: "None", desc: "Best Quality", badge: "recommended" },
  { id: "regular", label: "Regular", desc: "Balanced", badge: "" },
  { id: "high", label: "High", desc: "Fastest", badge: "beta" },
];

const ImageToImage = () => {
  const { refreshProfile } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageResolution, setImageResolution] = useState<{ w: number; h: number } | null>(null);
  const [derivedAspectRatio, setDerivedAspectRatio] = useState("1:1");

  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [format, setFormat] = useState("PNG");

  const [strength, setStrength] = useState([0.5]);
  const [accelMode, setAccelMode] = useState("none");
  const [batchCount, setBatchCount] = useState([1]);
  const [steps, setSteps] = useState([4]);

  const [generating, setGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<{ url: string; width: number; height: number }[]>([]);
  const [lastGenerationMeta, setLastGenerationMeta] = useState<{
    credits_used: number;
    generation_time_ms: number;
    batch_size: number;
  } | null>(null);

  const [expandUrl, setExpandUrl] = useState<string | null>(null);

  const promptEnhancement = false;

  const credits = useMemo(
    () =>
      calculateCreditsEdge({
        quality_steps: steps[0],
        aspect_ratio: derivedAspectRatio,
        num_images: batchCount[0],
        prompt_enhancement: promptEnhancement,
      }),
    [steps, derivedAspectRatio, batchCount, promptEnhancement],
  );

  const breakdown = useMemo(
    () => i2iCreditBreakdown(steps[0], derivedAspectRatio, batchCount[0], promptEnhancement),
    [steps, derivedAspectRatio, batchCount, promptEnhancement],
  );

  useEffect(() => {
    if (!uploadedImage) {
      setImageResolution(null);
      setDerivedAspectRatio("1:1");
      return;
    }
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      setImageResolution({ w, h });
      setDerivedAspectRatio(closestStandardAspectRatio(w, h));
    };
    img.src = uploadedImage;
  }, [uploadedImage]);

  useEffect(() => {
    if (generatedImages.length === 0) setLastGenerationMeta(null);
  }, [generatedImages.length]);

  const revokeAndClearImage = useCallback(() => {
    if (uploadedImage) URL.revokeObjectURL(uploadedImage);
    setUploadedImage(null);
    setSourceFile(null);
    setImageResolution(null);
    setDerivedAspectRatio("1:1");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [uploadedImage]);

  const assignFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (uploadedImage) URL.revokeObjectURL(uploadedImage);
    setSourceFile(file);
    setUploadedImage(URL.createObjectURL(file));
  }, [uploadedImage]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file) assignFile(file);
    },
    [assignFile],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) assignFile(file);
  };

  const handleChangeImageClick = () => {
    revokeAndClearImage();
    fileInputRef.current?.click();
  };

  const handleTransform = async () => {
    const file = sourceFile;
    if (!file || !prompt.trim()) return;

    // Client-side pre-flight check
    if (detectNSFWClient(prompt) || (negativePrompt && detectNSFWClient(negativePrompt))) {
      toast.error("Your prompt contains potentially inappropriate content. Please review our content policy.");
      return;
    }

    setGenerating(true);
    try {
      let source_image_url: string | undefined;
      if (file.size <= MAX_SOURCE_DATA_URL_BYTES) {
        try {
          // Data URLs can be large; edge/DB skip persisting huge payloads — see generate-image function.
          source_image_url = await readFileAsDataURL(file);
        } catch {
          source_image_url = undefined;
        }
      }

      const result = await generateImage({
        prompt,
        negative_prompt: negativePrompt || undefined,
        aspect_ratio: derivedAspectRatio,
        num_images: batchCount[0],
        quality_steps: steps[0],
        prompt_enhancement: promptEnhancement,
        output_format: format.toLowerCase(),
        type: "image-to-image",
        strength: strength[0],
        acceleration: accelMode === "regular" || accelMode === "high" ? accelMode : "none",
        ...(source_image_url ? { source_image_url } : {}),
      });

      setGeneratedImages(result.images);
      setLastGenerationMeta({
        credits_used: result.credits_used,
        generation_time_ms: result.generation_time_ms,
        batch_size: result.images.length,
      });
      toast.success(`Generated ${result.images.length} image(s)! Used ${result.credits_used} credit(s).`);
      refreshProfile();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Generation failed";
      toast.error(message);
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (url: string, index: number) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `variation-${index + 1}.${format.toLowerCase() === "jpeg" ? "jpg" : format.toLowerCase()}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast.error("Download failed");
    }
  };

  const handleDownloadAll = async () => {
    for (let i = 0; i < generatedImages.length; i++) {
      await handleDownload(generatedImages[i].url, i);
      await new Promise((r) => setTimeout(r, 300));
    }
  };

  const handleDeleteVariation = (index: number) => {
    setGeneratedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDeleteAll = () => {
    setGeneratedImages([]);
    setLastGenerationMeta(null);
  };

  const strengthLabel = strength[0] < 0.3 ? "Subtle" : strength[0] < 0.7 ? "Moderate" : "Dramatic";
  const hasResults = generatedImages.length > 0;
  const n = generatedImages.length;
  const batchSize = lastGenerationMeta?.batch_size ?? n;
  const perCardCredits =
    lastGenerationMeta && batchSize > 0
      ? Math.round((lastGenerationMeta.credits_used / batchSize) * 10) / 10
      : 0;
  const perCardTimeMs =
    lastGenerationMeta && batchSize > 0
      ? Math.round(lastGenerationMeta.generation_time_ms / batchSize)
      : 0;

  return (
    <Layout>
      <div className="container mx-auto px-4 lg:px-8 py-8">
        <motion.h1
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-2xl lg:text-3xl text-heading gradient-text mb-6"
        >
          Image to Image
        </motion.h1>

        <div className="grid grid-cols-1 lg:grid-cols-[35%_65%] gap-6">
          {/* Left column */}
          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              className="glass rounded-xl p-5 glass-hover"
            >
              <label className="text-sm font-semibold text-foreground mb-3 block">Source Image</label>
              {uploadedImage ? (
                <div className="space-y-3">
                  <div className="relative rounded-lg overflow-hidden">
                    <img src={uploadedImage} alt="Uploaded" className="w-full h-48 object-cover" />
                  </div>
                  {imageResolution && (
                    <p className="text-xs text-muted-foreground">
                      Resolution: {imageResolution.w}×{imageResolution.h}
                    </p>
                  )}
                  <Button type="button" variant="outline" size="sm" className="w-full border-border" onClick={handleChangeImageClick}>
                    Change Image
                  </Button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center h-48 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/30 transition-colors">
                  <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">Drop image or click to upload</p>
                  <p className="text-xs text-muted-foreground mt-1">JPEG, PNG, WebP, GIF, AVIF • Max 10MB</p>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              )}
            </div>

            <div className="glass rounded-xl p-5 glass-hover space-y-4">
              <div>
                <label className="text-sm font-semibold text-foreground mb-2 block">Transformation Prompt</label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the transformation..."
                  className="w-full h-24 bg-surface-light/40 rounded-lg p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground w-full"
              >
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                Negative prompt
              </button>
              {showAdvanced && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="space-y-2 overflow-hidden"
                >
                  <label className="text-xs text-muted-foreground">What to exclude</label>
                  <textarea
                    value={negativePrompt}
                    onChange={(e) => setNegativePrompt(e.target.value)}
                    placeholder="What to exclude..."
                    className="w-full h-20 bg-surface-light/40 rounded-lg p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </motion.div>
              )}

              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-xs text-muted-foreground">Strength</label>
                  <span
                    className={`text-xs font-medium ${
                      strength[0] < 0.3 ? "text-secondary" : strength[0] < 0.7 ? "text-accent" : "text-destructive"
                    }`}
                  >
                    {strengthLabel} ({strength[0].toFixed(1)})
                  </span>
                </div>
                <Slider value={strength} onValueChange={setStrength} min={0} max={1} step={0.05} className="w-full" />
              </div>

              <div>
                <Label className="text-xs text-muted-foreground mb-2 block">Acceleration Mode</Label>
                <RadioGroup value={accelMode} onValueChange={setAccelMode} className="space-y-2">
                  {accelModes.map((m) => (
                    <label
                      key={m.id}
                      className={`flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-all ${
                        accelMode === m.id ? "gradient-border bg-primary/10" : "glass hover:bg-surface-light/30"
                      }`}
                    >
                      <RadioGroupItem value={m.id} id={`accel-${m.id}`} className="mt-1" />
                      <div className="flex-1 flex items-start justify-between gap-2">
                        <div>
                          <span className="text-sm font-medium text-foreground">{m.label}</span>
                          <p className="text-xs text-muted-foreground">{m.desc}</p>
                        </div>
                        {m.badge ? (
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                              m.badge === "recommended" ? "bg-secondary/10 text-secondary" : "bg-accent/10 text-accent"
                            }`}
                          >
                            {m.badge}
                          </span>
                        ) : null}
                      </div>
                    </label>
                  ))}
                </RadioGroup>
              </div>

              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-xs text-muted-foreground">Batch Count</label>
                  <span className="text-xs text-foreground font-medium">{batchCount[0]}</span>
                </div>
                <Slider value={batchCount} onValueChange={setBatchCount} min={1} max={4} step={1} />
              </div>

              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-xs text-muted-foreground">Quality Steps</label>
                  <span className="text-xs text-foreground font-medium">{steps[0]}</span>
                </div>
                <Slider value={steps} onValueChange={setSteps} min={1} max={8} step={1} />
              </div>

              <div>
                <label className="text-xs text-muted-foreground mb-2 block">Output Format</label>
                <div className="flex flex-wrap gap-2">
                  {["JPEG", "PNG", "WebP"].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormat(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                        format === f ? "bg-primary/20 text-primary" : "glass text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  onClick={handleTransform}
                  disabled={!uploadedImage || !sourceFile || !prompt.trim() || generating}
                  size="lg"
                  className="w-full gradient-btn text-primary-foreground py-6 text-lg font-semibold gap-2"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" /> Transforming... •{" "}
                      <span className="text-secondary font-bold">{credits}</span> {credits === 1 ? "Credit" : "Credits"}
                    </>
                  ) : (
                    <>
                      Transform • Cost: <span className="text-secondary font-bold">{credits}</span>{" "}
                      {credits === 1 ? "Credit" : "Credits"}
                    </>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="text-xs">
                  {breakdown} • Total: {credits} {credits === 1 ? "Credit" : "Credits"}
                </p>
              </TooltipContent>
            </Tooltip>
          </div>

          {/* Right column */}
          <div className="space-y-4 min-h-[320px]">
            {uploadedImage ? (
              <div className="glass rounded-xl p-4 glass-hover">
                <p className="text-xs font-semibold text-muted-foreground mb-2">Original Image</p>
                <div className="flex gap-3 items-center">
                  <img src={uploadedImage} alt="Original preview" className="h-20 w-auto max-w-[40%] rounded-lg object-cover border border-white/10" />
                  {imageResolution ? (
                    <span className="text-xs text-muted-foreground">
                      {imageResolution.w}×{imageResolution.h} · {derivedAspectRatio}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

            {generating ? (
              <div className="glass rounded-xl p-6 space-y-4">
                <div className={`grid gap-4 ${resultGridClass(batchCount[0])}`}>
                  {Array.from({ length: batchCount[0] }, (_, i) => (
                    <div key={i} className="space-y-2">
                      <div className="aspect-square rounded-lg animate-shimmer w-full" />
                      <p className="text-xs text-center text-muted-foreground">
                        Generating variation {i + 1}/{batchCount[0]}...
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col items-center gap-2 pt-2">
                  <div className="w-full bg-surface-light rounded-full h-2 overflow-hidden max-w-md">
                    <motion.div
                      className="h-full bg-gradient-to-r from-primary to-secondary"
                      initial={{ width: "0%" }}
                      animate={{ width: "90%" }}
                      transition={{ duration: 2.5, repeat: Infinity, repeatType: "reverse" }}
                    />
                  </div>
                </div>
              </div>
            ) : hasResults ? (
              <div className="space-y-4">
                {n > 1 ? (
                  <div className="flex flex-wrap gap-2 glass rounded-xl p-3 glass-hover">
                    <Button variant="outline" size="sm" className="border-border gap-1" onClick={() => void handleDownloadAll()}>
                      <Download className="w-4 h-4" /> Download All
                    </Button>
                    <Button variant="outline" size="sm" className="border-border gap-1" onClick={handleDeleteAll}>
                      <Trash2 className="w-4 h-4" /> Delete All
                    </Button>
                    <Button variant="outline" size="sm" className="border-border gap-1" onClick={() => void handleTransform()}>
                      <RefreshCw className="w-4 h-4" /> Regenerate
                    </Button>
                  </div>
                ) : null}

                <div className={`grid gap-4 ${resultGridClass(n)}`}>
                  {generatedImages.map((img, i) => (
                    <motion.div
                      key={`${img.url}-${i}`}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.08 }}
                      className="relative group rounded-xl overflow-hidden glass glass-hover"
                    >
                      <img src={img.url} alt={`Variation ${i + 1}`} className="w-full h-auto object-cover" />
                      <div className="absolute inset-0 bg-background/60 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          className="p-2.5 rounded-lg glass hover:bg-surface-light/50 transition-colors"
                          onClick={() => void handleDownload(img.url, i)}
                          aria-label="Download"
                        >
                          <Download className="w-4 h-4 text-foreground" />
                        </button>
                        <button
                          type="button"
                          className="p-2.5 rounded-lg glass hover:bg-surface-light/50 transition-colors"
                          onClick={() => setExpandUrl(img.url)}
                          aria-label="Expand"
                        >
                          <Maximize2 className="w-4 h-4 text-foreground" />
                        </button>
                        <button
                          type="button"
                          className="p-2.5 rounded-lg glass hover:bg-surface-light/50 transition-colors"
                          onClick={() => handleDeleteVariation(i)}
                          aria-label="Delete variation"
                        >
                          <Trash2 className="w-4 h-4 text-foreground" />
                        </button>
                      </div>
                      <div className="p-3 border-t border-white/5 bg-background/40 flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                        <span className="px-2 py-0.5 rounded-full glass">
                          Variation {i + 1}/{n}
                        </span>
                        {lastGenerationMeta ? (
                          <>
                            <span className="px-2 py-0.5 rounded-full glass">~{perCardTimeMs}ms</span>
                            <span className="px-2 py-0.5 rounded-full glass text-secondary">
                              {perCardCredits} {perCardCredits === 1 ? "credit" : "credits"}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </motion.div>
                  ))}
                </div>

                {n === 1 ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className="border-border gap-2" onClick={() => void handleTransform()}>
                      <RefreshCw className="w-4 h-4" /> Regenerate
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="glass rounded-xl p-10 flex flex-col items-center justify-center min-h-[480px] text-center glass-hover">
                <ImageIcon className="w-14 h-14 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">Your transformed images will appear here</h3>
                <p className="text-sm text-muted-foreground mb-8 max-w-md">
                  Upload a source image, describe the transformation, then run Transform.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl">
                  {exampleTransforms.map((ex, i) => (
                    <div key={i} className="text-left">
                      <div className="rounded-lg overflow-hidden aspect-[4/3] mb-2 border border-white/10">
                        <img src={ex.src} alt="" className="w-full h-full object-cover opacity-80" />
                      </div>
                      <p className="text-xs text-muted-foreground">{ex.caption}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={!!expandUrl} onOpenChange={(open) => !open && setExpandUrl(null)}>
        <DialogContent className="max-w-4xl w-[95vw] p-2 border-white/10 bg-background/95">
          {expandUrl ? (
            <img src={expandUrl} alt="Expanded" className="w-full h-auto max-h-[85vh] object-contain rounded-md" />
          ) : null}
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

export default ImageToImage;
