import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Sparkles, Shuffle, ChevronDown, ChevronUp, Download, Maximize2, Copy, RefreshCw, ImageIcon, Loader2, Square, Smartphone, Monitor, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { generateImage } from "@/lib/api";
import { toast } from "sonner";
import Layout from "@/components/Layout";
import sample1 from "@/assets/sample-1.jpg";
import sample2 from "@/assets/sample-2.jpg";
import sample3 from "@/assets/sample-3.jpg";
import sample4 from "@/assets/sample-4.jpg";
import sample5 from "@/assets/sample-5.jpg";
import sample6 from "@/assets/sample-6.jpg";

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

const aspectRatios = [
  { label: "Square", ratio: "1:1", w: 1024, h: 1024, icon: Square },
  { label: "Portrait", ratio: "3:4", w: 768, h: 1024, icon: Smartphone },
  { label: "Landscape", ratio: "16:9", w: 1280, h: 720, icon: Monitor },
  { label: "Ultrawide", ratio: "21:9", w: 1344, h: 576, icon: Film },
];

const quickPrompts = ["Photorealistic portrait", "Abstract art", "Product photography", "Landscape scenery"];
const qualityLabels = (v: number) => v <= 4 ? "Draft" : v <= 8 ? "Balanced" : "Premium";

function calcCredits(steps: number, ratioIndex: number, imageCount: number, enhance: boolean) {
  let credits = 1;
  if (steps >= 6) credits += 1;
  if (ratioIndex === 3) credits += 1;
  if (imageCount > 2) credits += (imageCount - 2) * 0.5;
  if (enhance) credits += 0.5;
  return Math.ceil(credits);
}

function creditBreakdown(steps: number, ratioIndex: number, imageCount: number, enhance: boolean) {
  const parts: string[] = ["Base: 1"];
  if (steps >= 6) parts.push("Quality: +1");
  if (ratioIndex === 3) parts.push("Ultrawide: +1");
  if (imageCount > 2) parts.push(`Extra images: +${(imageCount - 2) * 0.5}`);
  if (enhance) parts.push("Enhance: +0.5");
  return parts.join(" • ");
}

const TextToImage = () => {
  const { refreshProfile } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [enhance, setEnhance] = useState(false);
  const [selectedRatio, setSelectedRatio] = useState(0);
  const [imageCount, setImageCount] = useState([2]);
  const [steps, setSteps] = useState([8]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [seed, setSeed] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [format, setFormat] = useState("PNG");
  const [generating, setGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<{ url: string; width: number; height: number }[]>([]);

  const credits = useMemo(() => calcCredits(steps[0], selectedRatio, imageCount[0], enhance), [steps, selectedRatio, imageCount, enhance]);
  const breakdown = useMemo(() => creditBreakdown(steps[0], selectedRatio, imageCount[0], enhance), [steps, selectedRatio, imageCount, enhance]);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    // Client-side pre-flight check
    if (detectNSFWClient(prompt) || (negativePrompt && detectNSFWClient(negativePrompt))) {
      toast.error("Your prompt contains potentially inappropriate content. Please review our content policy.");
      return;
    }

    setGenerating(true);
    try {
      const result = await generateImage({
        prompt,
        negative_prompt: negativePrompt || undefined,
        aspect_ratio: aspectRatios[selectedRatio].ratio,
        num_images: imageCount[0],
        quality_steps: steps[0],
        prompt_enhancement: enhance,
        seed: seed || undefined,
        output_format: format.toLowerCase(),
        type: "text-to-image",
      });
      setGeneratedImages(result.images);
      toast.success(`Generated ${result.images.length} image(s)! Used ${result.credits_used} credit(s).`);
      refreshProfile();
    } catch (err: any) {
      toast.error(err.message || "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const ratio = aspectRatios[selectedRatio];
  const hasResults = generatedImages.length > 0;

  return (
    <Layout>
      <div className="container mx-auto px-4 lg:px-8 py-8">
        <motion.h1 initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl lg:text-3xl text-heading gradient-text mb-6">Text to Image</motion.h1>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left Panel */}
          <div className="w-full lg:w-[40%] lg:sticky lg:top-24 lg:self-start space-y-4">
            {/* Prompt */}
            <div className="glass rounded-xl p-5 glass-hover">
              <label className="text-sm font-semibold text-foreground mb-2 block">Prompt</label>
              <div className="relative">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the image you want to create..."
                  className="w-full min-h-[180px] bg-surface-light/40 rounded-lg p-4 text-foreground placeholder:text-muted-foreground text-sm resize-none focus:outline-none focus:ring-1 focus:ring-primary border border-white/5"
                />
                <span className="absolute bottom-3 right-3 text-xs text-muted-foreground">{prompt.length}</span>
              </div>
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-2">
                  <Switch checked={enhance} onCheckedChange={setEnhance} />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="text-sm text-muted-foreground cursor-help flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Enhance Prompt
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>AI-powered prompt enhancement (+0.5 credit)</TooltipContent>
                  </Tooltip>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {quickPrompts.map((qp) => (
                  <button key={qp} onClick={() => setPrompt(prompt ? prompt + ", " + qp.toLowerCase() : qp)} className="px-3 py-1.5 rounded-full glass text-xs text-muted-foreground hover:text-foreground hover:border-primary/30 transition-all">
                    {qp}
                  </button>
                ))}
              </div>
            </div>

            {/* Settings */}
            <div className="glass rounded-xl p-5 glass-hover space-y-5">
              <h3 className="text-sm font-semibold text-foreground">Generation Settings</h3>
              <div>
                <label className="text-xs text-muted-foreground mb-2 block">Aspect Ratio</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {aspectRatios.map((ar, i) => {
                    const Icon = ar.icon;
                    return (
                      <Tooltip key={ar.ratio}>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => setSelectedRatio(i)}
                            className={`flex flex-col items-center gap-1.5 p-3 rounded-lg min-w-[100px] transition-all ${
                              selectedRatio === i ? "gradient-border bg-primary/10 text-foreground" : "glass text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            <Icon className="w-6 h-6" />
                            <span className="text-sm font-medium">{ar.label}</span>
                            <span className="text-xs opacity-70">{ar.ratio}</span>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{ar.w} × {ar.h}px</TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-xs text-muted-foreground">Image Count</label>
                  <span className="text-xs text-foreground font-medium">Generate {imageCount[0]} variations</span>
                </div>
                <Slider value={imageCount} onValueChange={setImageCount} min={1} max={4} step={1} className="w-full" />
              </div>
              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-xs text-muted-foreground">Quality Steps</label>
                  <span className={`text-xs font-medium ${steps[0] <= 4 ? "text-accent" : steps[0] <= 8 ? "text-secondary" : "text-primary"}`}>{qualityLabels(steps[0])}</span>
                </div>
                <Slider value={steps} onValueChange={setSteps} min={1} max={16} step={1} className="w-full" />
              </div>
              <button onClick={() => setShowAdvanced(!showAdvanced)} className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground w-full">
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                Advanced Options
              </button>
              {showAdvanced && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3 overflow-hidden">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Seed</label>
                    <div className="flex gap-2">
                      <input type="number" value={seed} onChange={(e) => setSeed(e.target.value)} placeholder="Random" className="flex-1 px-3 py-2 rounded-lg bg-surface-light/40 text-sm text-foreground border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary" />
                      <button onClick={() => setSeed(String(Math.floor(Math.random() * 999999)))} className="p-2 rounded-lg glass hover:bg-surface-light/30"><Shuffle className="w-4 h-4 text-muted-foreground" /></button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Negative Prompt</label>
                    <textarea value={negativePrompt} onChange={(e) => setNegativePrompt(e.target.value)} placeholder="What to exclude..." className="w-full h-20 bg-surface-light/40 rounded-lg p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Output Format</label>
                    <div className="flex gap-2">
                      {["JPEG", "PNG", "WebP"].map((f) => (
                        <button key={f} onClick={() => setFormat(f)} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${format === f ? "bg-primary/20 text-primary" : "glass text-muted-foreground hover:text-foreground"}`}>{f}</button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </div>

            {/* Cost */}
            <div className="glass rounded-xl p-5 gradient-border">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs text-muted-foreground">This generation</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-secondary/10 text-secondary font-medium">Credit-based pricing</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{credits} {credits === 1 ? "Credit" : "Credits"}</p>
              <p className="text-xs text-muted-foreground mt-1">{breakdown}</p>
            </div>

            {/* Generate Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button onClick={handleGenerate} disabled={!prompt.trim() || generating} size="lg" className="w-full gradient-btn text-primary-foreground py-6 text-lg font-semibold gap-2">
                  {generating ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> Generating... • <span className="text-secondary font-bold">{credits}</span> {credits === 1 ? "Credit" : "Credits"}</>
                  ) : (
                    <>Generate Images • Cost: <span className="text-secondary font-bold">{credits}</span> {credits === 1 ? "Credit" : "Credits"}</>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <p className="text-xs">{breakdown} • Total: {credits} {credits === 1 ? "Credit" : "Credits"}</p>
              </TooltipContent>
            </Tooltip>
          </div>

          {/* Right Panel */}
          <div className="w-full lg:w-[60%]">
            {generating ? (
              <div className="glass rounded-xl p-8 space-y-6">
                <div className="space-y-4">
                  {[...Array(imageCount[0])].map((_, i) => (
                    <div key={i} className="h-64 rounded-lg animate-shimmer" />
                  ))}
                </div>
                <div className="flex flex-col items-center gap-2">
                  <div className="w-full bg-surface-light rounded-full h-2 overflow-hidden">
                    <motion.div className="h-full bg-gradient-to-r from-primary to-secondary" initial={{ width: "0%" }} animate={{ width: "90%" }} transition={{ duration: 2.5 }} />
                  </div>
                  <p className="text-sm text-muted-foreground">Generating your images...</p>
                </div>
              </div>
            ) : hasResults ? (
              <div className="space-y-4">
                <div className={`grid gap-4 ${generatedImages.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
                  {generatedImages.map((img, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }} className="relative group rounded-xl overflow-hidden glass glass-hover">
                      <img src={img.url} alt={`Generated ${i + 1}`} className="w-full h-auto" />
                      <div className="absolute inset-0 bg-background/60 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center gap-3">
                        {[Download, Maximize2, RefreshCw, Copy].map((Icon, j) => (
                          <button key={j} className="p-2.5 rounded-lg glass hover:bg-surface-light/50 transition-colors">
                            <Icon className="w-4 h-4 text-foreground" />
                          </button>
                        ))}
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-background/80 to-transparent flex items-center gap-2">
                        <span className="text-[10px] px-2 py-0.5 rounded-full glass text-muted-foreground">{img.width}×{img.height}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full glass text-secondary">1 Credit</span>
                      </div>
                    </motion.div>
                  ))}
                </div>
                <Button onClick={handleGenerate} variant="outline" size="lg" className="w-full border-border text-foreground hover:bg-surface-light/30 gap-2">
                  <RefreshCw className="w-4 h-4" /> Generate More
                </Button>
              </div>
            ) : (
              <div className="glass rounded-xl p-12 flex flex-col items-center justify-center min-h-[500px] text-center">
                <ImageIcon className="w-16 h-16 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">Your generated images will appear here</h3>
                <p className="text-sm text-muted-foreground mb-8">Enter a prompt and click Generate to get started</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 w-full max-w-lg">
                  {[sample1, sample2, sample3, sample4, sample5, sample6].map((s, i) => (
                    <div key={i} className="rounded-lg overflow-hidden aspect-square">
                      <img src={s} alt={`Example ${i + 1}`} className="w-full h-full object-cover opacity-40 hover:opacity-70 transition-opacity" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default TextToImage;
