import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { ImageIcon, Zap, Clock, MoreHorizontal, CreditCard } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";

const Dashboard = () => {
  const { profile } = useAuth();

  const { data: generations = [] } = useQuery({
    queryKey: ["generations"],
    queryFn: async () => {
      const { data } = await supabase
        .from("generations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);
      return data || [];
    },
  });

  const { data: transactions = [] } = useQuery({
    queryKey: ["credit-transactions"],
    queryFn: async () => {
      const { data } = await supabase
        .from("credit_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30);
      return data || [];
    },
  });

  const totalImages = generations.length;
  const creditsUsed = profile?.total_credits_used ?? 0;
  const creditsAvailable = profile?.credits_balance ?? 0;
  const creditsTotal = profile?.total_credits_purchased ?? 100;
  const creditsPercent = creditsTotal > 0 ? Math.round((creditsAvailable / creditsTotal) * 100) : 0;

  const stats = [
    { label: "Total Images", value: String(totalImages), icon: ImageIcon, color: "text-primary" },
    { label: "Credits Used", value: String(creditsUsed), icon: CreditCard, color: "text-secondary" },
    { label: "Credits Available", value: String(creditsAvailable), icon: Zap, color: "text-accent", progress: creditsPercent },
    { label: "Avg Gen Time", value: "—", icon: Clock, color: "text-primary" },
  ];

  // Build chart data from transactions
  const chartData = useMemo(() => {
    const days: Record<number, number> = {};
    transactions.forEach((t) => {
      if (t.transaction_type === "usage") {
        const day = new Date(t.created_at).getDate();
        days[day] = (days[day] || 0) + Math.abs(t.amount);
      }
    });
    return Array.from({ length: 30 }, (_, i) => ({
      day: i + 1,
      credits: days[i + 1] || 0,
    }));
  }, [transactions]);

  const recentGens = generations.map((g) => {
    const settings = g.settings as Record<string, unknown> | null;
    return {
      prompt: g.prompt.length > 40 ? g.prompt.slice(0, 40) + "..." : g.prompt,
      type: g.type === "text-to-image" ? "Text-to-Image" : "Image-to-Image",
      resolution: settings?.aspect_ratio as string || "1024×1024",
      credits: g.credits_used,
      date: new Date(g.created_at).toLocaleDateString(),
    };
  });

  return (
    <Layout>
      <div className="container mx-auto px-4 lg:px-8 py-8">
        <motion.h1 initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl lg:text-3xl text-heading gradient-text mb-6">Dashboard</motion.h1>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map((s, i) => (
            <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass rounded-xl p-5 glass-hover">
              <div className="flex items-center justify-between mb-3">
                <s.icon className={`w-5 h-5 ${s.color}`} />
                <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
              </div>
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
              {s.progress !== undefined && (
                <div className="w-full h-1.5 bg-surface-light rounded-full mt-3 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full" style={{ width: `${s.progress}%` }} />
                </div>
              )}
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6">
          {/* Recent Generations */}
          <div className="glass rounded-xl p-5 glass-hover">
            <h2 className="text-lg font-semibold text-foreground mb-4">Recent Generations</h2>
            {recentGens.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No generations yet. Start creating!</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b border-white/5">
                      <th className="pb-3 font-medium">Prompt</th>
                      <th className="pb-3 font-medium">Type</th>
                      <th className="pb-3 font-medium">Resolution</th>
                      <th className="pb-3 font-medium">Credits</th>
                      <th className="pb-3 font-medium">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentGens.map((g, i) => (
                      <tr key={i} className="border-b border-white/5 hover:bg-surface-light/20 transition-colors">
                        <td className="py-3 text-foreground max-w-[200px] truncate">{g.prompt}</td>
                        <td className="py-3"><span className="px-2 py-0.5 rounded-full glass text-xs text-muted-foreground">{g.type}</span></td>
                        <td className="py-3 text-muted-foreground">{g.resolution}</td>
                        <td className="py-3 text-secondary font-medium">{g.credits}</td>
                        <td className="py-3 text-muted-foreground">{g.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Usage Chart */}
          <div className="glass rounded-xl p-5 glass-hover">
            <h2 className="text-lg font-semibold text-foreground mb-4">Credits Used (30 days)</h2>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={chartData}>
                <XAxis dataKey="day" stroke="hsl(215 20% 65%)" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(215 20% 65%)" fontSize={10} tickLine={false} axisLine={false} label={{ value: "Credits Used", angle: -90, position: "insideLeft", style: { fill: "hsl(215 20% 65%)", fontSize: 10 } }} />
                <Tooltip contentStyle={{ background: "hsl(217 33% 17%)", border: "1px solid rgba(148,163,184,0.1)", borderRadius: "8px", color: "hsl(210 40% 96%)", fontSize: "12px" }} formatter={(value: number) => [`${value} Credits`, "Credits Used"]} />
                <Line type="monotone" dataKey="credits" stroke="hsl(239 84% 67%)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
