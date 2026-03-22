import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useInView } from "framer-motion";
import { Zap, Eye, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import sample1 from "@/assets/sample-1.jpg";
import sample2 from "@/assets/sample-2.jpg";
import sample3 from "@/assets/sample-3.jpg";
import sample4 from "@/assets/sample-4.jpg";
import sample5 from "@/assets/sample-5.jpg";
import sample6 from "@/assets/sample-6.jpg";

const pills = [
  { icon: "⚡", text: "8-Step Generation" },
  { icon: "💰", text: "1 Credit per Image" },
  { icon: "🎨", text: "Up to 4MP Resolution" },
  { icon: "🔄", text: "Batch Generation" },
];

const samples = [
  { src: sample1, h: "row-span-2" },
  { src: sample2, h: "" },
  { src: sample3, h: "" },
  { src: sample4, h: "row-span-2" },
  { src: sample5, h: "" },
  { src: sample6, h: "" },
];

function AnimatedCounter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const duration = 2000;
    const step = (ts: number) => {
      if (!start) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setCount(Math.floor(p * target));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [inView, target]);

  return <span ref={ref}>{count.toLocaleString()}{suffix}</span>;
}

const Index = () => (
  <Layout>
    {/* Hero */}
    <section className="relative min-h-[calc(100vh-72px)] flex flex-col items-center justify-center px-4 overflow-hidden">
      {/* Animated gradient bg */}
      <div className="absolute inset-0 animate-gradient" style={{
        background: "radial-gradient(ellipse at 20% 50%, rgba(99,102,241,0.15) 0%, transparent 50%), radial-gradient(ellipse at 80% 50%, rgba(16,185,129,0.1) 0%, transparent 50%), radial-gradient(ellipse at 50% 0%, rgba(245,158,11,0.05) 0%, transparent 50%)",
        backgroundSize: "200% 200%",
      }} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,hsl(var(--background))_70%)]" />

      <div className="relative z-10 max-w-4xl mx-auto text-center">
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass mb-6 text-sm">
            <Sparkles className="w-4 h-4 text-accent" />
            <span className="text-muted-foreground">Powered by cutting-edge AI models</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl text-heading gradient-text mb-6 leading-tight">
            Create Stunning Images<br />with AI
          </h1>
          <p className="text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto mb-8">
            Professional-grade image generation at lightning speed. From concept to creation in seconds.
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex flex-wrap justify-center gap-2 mb-8">
          {pills.map((p) => (
            <span key={p.text} className="px-4 py-2 rounded-full glass text-sm text-foreground">
              {p.icon} {p.text}
            </span>
          ))}
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex flex-wrap justify-center gap-4 mb-10">
          <Link to="/text-to-image">
            <Button size="lg" className="gradient-btn text-primary-foreground px-8 py-6 text-lg font-semibold gap-2">
              Start Generating <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
          <a href="#gallery">
            <Button variant="outline" size="lg" className="border-border text-foreground hover:bg-surface-light/30 px-8 py-6 text-lg gap-2">
              <Eye className="w-5 h-5" /> View Examples
            </Button>
          </a>
        </motion.div>

        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="flex items-center justify-center gap-2 text-muted-foreground">
          <Zap className="w-4 h-4 text-accent" />
          <span className="text-lg font-semibold text-foreground">
            <AnimatedCounter target={2400000} suffix="+" />
          </span>
          <span>Images Generated</span>
        </motion.div>
      </div>
    </section>

    {/* Bento Grid Gallery */}
    <section id="gallery" className="container mx-auto px-4 lg:px-8 py-16">
      <motion.h2 initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} className="text-2xl lg:text-3xl text-heading text-center mb-10 text-foreground">
        Generated by <span className="gradient-text">ImageAI</span>
      </motion.h2>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 auto-rows-[200px] md:auto-rows-[250px]">
        {samples.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className={`relative rounded-xl overflow-hidden group cursor-pointer glass glass-hover ${s.h}`}
          >
            <img src={s.src} alt={`AI generated sample ${i + 1}`} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
              <span className="text-sm text-foreground font-medium">AI Generated</span>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  </Layout>
);

export default Index;
