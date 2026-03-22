import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { User, CreditCard, Settings2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import Layout from "@/components/Layout";

const Settings = () => {
  const { profile, refreshProfile } = useAuth();
  const [name, setName] = useState("");
  const [defaultQuality, setDefaultQuality] = useState("balanced");
  const [defaultRatio, setDefaultRatio] = useState("1:1");
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.full_name || "");
    }
  }, [profile]);

  const handleUpdateProfile = async () => {
    if (!profile) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name })
      .eq("id", profile.id);
    setSaving(false);
    if (error) {
      toast.error("Failed to update profile");
    } else {
      toast.success("Profile updated!");
      refreshProfile();
    }
  };

  const creditsUsed = profile ? (profile.total_credits_purchased > 0 ? profile.total_credits_used : 0) : 0;
  const creditsTotal = profile?.total_credits_purchased || 100;
  const usagePercent = creditsTotal > 0 ? Math.round((creditsUsed / creditsTotal) * 100) : 0;

  return (
    <Layout>
      <div className="container mx-auto px-4 lg:px-8 py-8 max-w-2xl">
        <motion.h1 initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl lg:text-3xl text-heading gradient-text mb-6">Settings</motion.h1>

        <div className="space-y-6">
          {/* Profile */}
          <div className="glass rounded-xl p-5 glass-hover">
            <div className="flex items-center gap-2 mb-4">
              <User className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-foreground">Profile</h2>
            </div>
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xl font-bold">
                {name.charAt(0)?.toUpperCase() || "U"}
              </div>
              <button className="text-xs text-primary hover:underline">Change avatar</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Display Name</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-light/40 text-sm text-foreground border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Email</label>
                <input type="email" value={profile?.email || ""} disabled className="w-full px-3 py-2 rounded-lg bg-surface-light/20 text-sm text-muted-foreground border border-white/5 cursor-not-allowed" />
              </div>
            </div>
            <Button onClick={handleUpdateProfile} disabled={saving} className="mt-4 gradient-btn text-primary-foreground gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Update Profile
            </Button>
          </div>

          {/* Subscription Plan */}
          <div className="glass rounded-xl p-5 glass-hover">
            <div className="flex items-center gap-2 mb-4">
              <CreditCard className="w-5 h-5 text-secondary" />
              <h2 className="text-lg font-semibold text-foreground">Subscription Plan</h2>
            </div>
            <div className="glass rounded-lg p-4 gradient-border mb-4">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <span className="text-lg font-bold text-foreground capitalize">{profile?.subscription_tier || "Free"} Plan</span>
                  <span className={`ml-2 text-xs px-2 py-0.5 rounded-full font-medium ${
                    profile?.subscription_status === "active" ? "bg-secondary/10 text-secondary" : "bg-destructive/10 text-destructive"
                  }`}>
                    {profile?.subscription_status === "active" ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                {profile?.credits_balance ?? 0} Credits remaining
              </p>
              <div className="mb-2">
                <div className="flex justify-between text-xs text-muted-foreground mb-1">
                  <span>{creditsUsed} / {creditsTotal} credits used</span>
                  <span>{usagePercent}%</span>
                </div>
                <div className="w-full h-2 bg-surface-light rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-primary to-secondary rounded-full transition-all" style={{ width: `${usagePercent}%` }} />
                </div>
              </div>
              {profile?.subscription_renews_at && (
                <p className="text-xs text-muted-foreground">
                  Renews on {new Date(profile.subscription_renews_at).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="border-border text-foreground hover:bg-surface-light/30">Upgrade Plan</Button>
              <Button variant="outline" className="border-border text-muted-foreground hover:bg-surface-light/30">Manage Subscription</Button>
            </div>
          </div>

          {/* Preferences */}
          <div className="glass rounded-xl p-5 glass-hover">
            <div className="flex items-center gap-2 mb-4">
              <Settings2 className="w-5 h-5 text-accent" />
              <h2 className="text-lg font-semibold text-foreground">Preferences</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Default Quality Preset</label>
                <select value={defaultQuality} onChange={(e) => setDefaultQuality(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-light/40 text-sm text-foreground border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary">
                  <option value="draft">Draft</option>
                  <option value="balanced">Balanced</option>
                  <option value="premium">Premium</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Default Aspect Ratio</label>
                <select value={defaultRatio} onChange={(e) => setDefaultRatio(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-surface-light/40 text-sm text-foreground border border-white/5 focus:outline-none focus:ring-1 focus:ring-primary">
                  <option value="1:1">Square (1:1)</option>
                  <option value="3:4">Portrait (3:4)</option>
                  <option value="16:9">Landscape (16:9)</option>
                  <option value="21:9">Ultrawide (21:9)</option>
                </select>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground">Email notifications</span>
                <Switch checked={emailNotifs} onCheckedChange={setEmailNotifs} />
              </div>
            </div>
            <Button className="mt-4 gradient-btn text-primary-foreground">Save Preferences</Button>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Settings;
