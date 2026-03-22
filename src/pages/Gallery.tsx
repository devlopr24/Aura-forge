import { useState } from "react";
import { motion } from "framer-motion";
import { Search, Grid3X3, List, Heart, Download, Trash2, Copy, X, ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import Layout from "@/components/Layout";
import sample1 from "@/assets/sample-1.jpg";
import sample2 from "@/assets/sample-2.jpg";
import sample3 from "@/assets/sample-3.jpg";
import sample4 from "@/assets/sample-4.jpg";
import sample5 from "@/assets/sample-5.jpg";
import sample6 from "@/assets/sample-6.jpg";

const fallbackImages = [sample1, sample2, sample3, sample4, sample5, sample6];

const tabs = ["All", "Text-to-Image", "Image-to-Image", "Favorites"];
const sorts = ["Recent", "Popular", "High Quality"];

interface GenerationImage {
  url: string;
  width: number;
  height: number;
}

const Gallery = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("All");
  const [sort, setSort] = useState("Recent");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [lightbox, setLightbox] = useState<number | null>(null);

  const { data: generations = [] } = useQuery({
    queryKey: ["gallery-generations"],
    queryFn: async () => {
      const { data } = await supabase
        .from("generations")
        .select("*")
        .eq("status", "completed")
        .order("created_at", { ascending: false });
      return data || [];
    },
  });

  const toggleFavMutation = useMutation({
    mutationFn: async ({ id, isFavorite }: { id: string; isFavorite: boolean }) => {
      await supabase.from("generations").update({ is_favorite: !isFavorite }).eq("id", id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["gallery-generations"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("generations").delete().eq("id", id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["gallery-generations"] });
      toast.success("Generation deleted");
    },
  });

  // Build display items from generations
  const items = generations.map((gen, idx) => {
    const images = gen.generated_images as unknown as GenerationImage[] | null;
    const firstImage = images && Array.isArray(images) && images.length > 0 ? images[0].url : fallbackImages[idx % fallbackImages.length];
    const timeDiff = Date.now() - new Date(gen.created_at).getTime();
    const hours = Math.floor(timeDiff / 3600000);
    const dateStr = hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
    return {
      id: gen.id,
      src: firstImage,
      prompt: gen.prompt,
      type: gen.type,
      date: dateStr,
      fav: gen.is_favorite,
    };
  });

  const filtered = items
    .filter((img) => {
      if (activeTab === "Favorites") return img.fav;
      if (activeTab === "Text-to-Image") return img.type === "text-to-image";
      if (activeTab === "Image-to-Image") return img.type === "image-to-image";
      return true;
    })
    .filter((img) => !search || img.prompt.toLowerCase().includes(search.toLowerCase()));

  return (
    <Layout>
      <div className="container mx-auto px-4 lg:px-8 py-8">
        <motion.h1 initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl lg:text-3xl text-heading gradient-text mb-6">Gallery</motion.h1>

        {/* Filter Bar */}
        <div className="glass rounded-xl p-4 mb-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sticky top-[72px] z-40">
          <div className="flex gap-1 flex-wrap">
            {tabs.map((t) => (
              <button key={t} onClick={() => setActiveTab(t)} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === t ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"}`}>{t}</button>
            ))}
          </div>
          <div className="flex-1" />
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="w-full sm:w-48 pl-9 pr-3 py-2 rounded-lg bg-surface-light/40 text-sm text-foreground placeholder:text-muted-foreground border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="px-3 py-2 rounded-lg bg-surface-light/40 text-sm text-foreground border border-white/5 focus:outline-none">
              {sorts.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="flex gap-1">
              <button onClick={() => setViewMode("grid")} className={`p-2 rounded-lg ${viewMode === "grid" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"}`}><Grid3X3 className="w-4 h-4" /></button>
              <button onClick={() => setViewMode("list")} className={`p-2 rounded-lg ${viewMode === "list" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground"}`}><List className="w-4 h-4" /></button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="glass rounded-xl p-12 text-center">
            <ImageIcon className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No images yet</h3>
            <p className="text-sm text-muted-foreground">Generate some images to see them here!</p>
          </div>
        ) : (
          <div className={viewMode === "grid" ? "columns-2 md:columns-3 lg:columns-4 gap-4 space-y-4" : "space-y-3"}>
            {filtered.map((img, i) => (
              <motion.div key={img.id} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className={`break-inside-avoid ${viewMode === "list" ? "flex items-center gap-4 glass rounded-lg p-3 glass-hover" : ""}`}>
                <div className={`relative group rounded-xl overflow-hidden cursor-pointer ${viewMode === "list" ? "w-20 h-20 flex-shrink-0" : ""}`} onClick={() => setLightbox(i)}>
                  <img src={img.src} alt={img.prompt} className={`w-full object-cover ${viewMode === "list" ? "h-full rounded-lg" : ""}`} loading="lazy" />
                  {viewMode === "grid" && (
                    <div className="absolute inset-0 bg-background/70 opacity-0 group-hover:opacity-100 transition-all duration-300 flex flex-col justify-end p-3">
                      <p className="text-xs text-foreground line-clamp-2 mb-2">{img.prompt}</p>
                      <div className="flex gap-1">
                        <button className="p-1.5 rounded glass hover:bg-surface-light/50"><Download className="w-3.5 h-3.5 text-foreground" /></button>
                        <button onClick={(e) => { e.stopPropagation(); toggleFavMutation.mutate({ id: img.id, isFavorite: img.fav }); }} className="p-1.5 rounded glass hover:bg-surface-light/50">
                          <Heart className={`w-3.5 h-3.5 ${img.fav ? "text-destructive fill-destructive" : "text-foreground"}`} />
                        </button>
                        <button className="p-1.5 rounded glass hover:bg-surface-light/50"><Copy className="w-3.5 h-3.5 text-foreground" /></button>
                        <button onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(img.id); }} className="p-1.5 rounded glass hover:bg-surface-light/50">
                          <Trash2 className="w-3.5 h-3.5 text-foreground" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {viewMode === "list" && (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground truncate">{img.prompt}</p>
                    <p className="text-xs text-muted-foreground">{img.type} • {img.date}</p>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}

        {/* Lightbox */}
        {lightbox !== null && filtered[lightbox] && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 bg-background/90 backdrop-blur-xl flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
            <div className="relative max-w-4xl w-full flex flex-col lg:flex-row gap-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex-1 relative">
                <img src={filtered[lightbox]?.src} alt="" className="w-full rounded-xl" />
                <button onClick={() => setLightbox(lightbox > 0 ? lightbox - 1 : filtered.length - 1)} className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full glass"><ChevronLeft className="w-5 h-5 text-foreground" /></button>
                <button onClick={() => setLightbox(lightbox < filtered.length - 1 ? lightbox + 1 : 0)} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full glass"><ChevronRight className="w-5 h-5 text-foreground" /></button>
              </div>
              <div className="w-full lg:w-72 glass rounded-xl p-5 space-y-4">
                <p className="text-sm text-foreground">{filtered[lightbox]?.prompt}</p>
                <div className="space-y-2 text-xs text-muted-foreground">
                  <p>Type: <span className="text-foreground capitalize">{filtered[lightbox]?.type}</span></p>
                  <p>Created: <span className="text-foreground">{filtered[lightbox]?.date}</span></p>
                </div>
                <div className="flex gap-2">
                  <button className="flex-1 px-3 py-2 rounded-lg glass text-sm text-foreground hover:bg-surface-light/30">Download</button>
                  <button className="flex-1 px-3 py-2 rounded-lg glass text-sm text-foreground hover:bg-surface-light/30">Share</button>
                </div>
              </div>
              <button onClick={() => setLightbox(null)} className="absolute -top-2 -right-2 p-2 rounded-full glass"><X className="w-4 h-4 text-foreground" /></button>
            </div>
          </motion.div>
        )}
      </div>
    </Layout>
  );
};

export default Gallery;
