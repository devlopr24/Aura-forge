import { useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import Layout from "@/components/Layout";

const plans = [
  {
    name: "Starter",
    subtitle: "Pay As You Go",
    packages: ["100 Credits – ₹99", "500 Credits – ₹449 (Save 10%)", "1000 Credits – ₹799 (Save 20%)"],
    features: ["Text-to-Image", "Image-to-Image", "Basic resolution", "Community support", "5 concurrent generations"],
    cta: "Start Free",
    popular: false,
  },
  {
    name: "Pro",
    subtitle: "Best Value",
    price: "₹999",
    unit: "/month",
    credits: "500 Credits/month",
    bonus: "+50 bonus credits",
    features: ["Everything in Starter", "500 credits included", "Extra credits at discounted rate", "Up to 4MP resolution", "Priority queue", "Batch generation", "API access"],
    cta: "Get Started",
    popular: true,
  },
  {
    name: "Enterprise",
    subtitle: "Custom",
    credits: "Custom Credit Packages",
    features: ["Everything in Pro", "Unlimited generations", "Dedicated infrastructure", "Priority support", "Custom models", "SLA guarantee"],
    cta: "Contact Sales",
    popular: false,
  },
];

const faqs = [
  { q: "How are credits calculated?", a: "Credits are based on generation complexity. A basic image costs 1 credit. High quality adds +1, ultrawide adds +1, and extra images cost +0.5 each beyond the first two." },
  { q: "Can I cancel anytime?", a: "Yes, you can cancel your subscription at any time. Your credits remain valid until the end of the billing period." },
  { q: "What payment methods do you accept?", a: "We accept all major credit/debit cards through our secure payment processor." },
  { q: "Is there a free trial?", a: "Yes! New users get 10 free credits to try the platform. No credit card required." },
];

const Pricing = () => {
  const [imagesPerMonth, setImagesPerMonth] = useState([500]);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // Approximate credits: avg 1.5 credits per image
  const creditsNeeded = Math.ceil(imagesPerMonth[0] * 1.5);
  const recommendedPlan = creditsNeeded <= 100 ? "Starter (100 Credits)" : creditsNeeded <= 500 ? "Pro (500 Credits/month)" : "Enterprise";

  return (
    <Layout>
      <div className="container mx-auto px-4 lg:px-8 py-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
          <h1 className="text-3xl lg:text-5xl text-heading gradient-text mb-4">Simple, Transparent Pricing</h1>
          <p className="text-lg text-muted-foreground">Credit-based pricing. Pay only for what you use.</p>
        </motion.div>

        {/* Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
          {plans.map((plan, i) => (
            <motion.div key={plan.name} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
              className={`glass rounded-2xl p-6 glass-hover relative ${plan.popular ? "gradient-border ring-1 ring-primary/20" : ""}`}
            >
              {plan.popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-semibold">Popular</span>}
              <h3 className="text-lg font-semibold text-foreground">{plan.name}</h3>
              <p className="text-sm text-muted-foreground mb-4">{plan.subtitle}</p>
              <div className="mb-4">
                {plan.price ? (
                  <div>
                    <span className="text-3xl font-bold text-foreground">{plan.price}</span>
                    <span className="text-sm text-muted-foreground ml-1">{plan.unit}</span>
                  </div>
                ) : plan.packages ? (
                  <div className="space-y-1.5">
                    {plan.packages.map((pkg) => (
                      <p key={pkg} className="text-sm text-foreground font-medium">{pkg}</p>
                    ))}
                  </div>
                ) : null}
                {plan.credits && <p className="text-sm text-secondary font-medium mt-1">{plan.credits}</p>}
                {plan.bonus && <p className="text-xs text-accent mt-0.5">{plan.bonus}</p>}
              </div>
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Check className="w-4 h-4 text-secondary flex-shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              <Button className={`w-full ${plan.popular ? "gradient-btn text-primary-foreground" : "glass text-foreground hover:bg-surface-light/30"}`}>{plan.cta}</Button>
            </motion.div>
          ))}
        </div>

        {/* Calculator */}
        <div className="max-w-2xl mx-auto mb-16">
          <h2 className="text-xl font-semibold text-foreground text-center mb-6">Credit Calculator</h2>
          <div className="glass rounded-2xl p-6 glass-hover">
            <div className="flex justify-between mb-2">
              <span className="text-sm text-muted-foreground">Images per month</span>
              <span className="text-sm text-foreground font-semibold">{imagesPerMonth[0].toLocaleString()}</span>
            </div>
            <Slider value={imagesPerMonth} onValueChange={setImagesPerMonth} min={10} max={5000} step={10} className="mb-6" />
            <div className="glass rounded-lg p-4 text-center gradient-border">
              <p className="text-xs text-muted-foreground mb-1">You need approximately</p>
              <p className="text-2xl font-bold text-foreground">{creditsNeeded.toLocaleString()} Credits/month</p>
              <p className="text-sm text-secondary mt-2 font-medium">Recommended: {recommendedPlan}</p>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="max-w-2xl mx-auto">
          <h2 className="text-xl font-semibold text-foreground text-center mb-6">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div key={i} className="glass rounded-xl glass-hover overflow-hidden">
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between p-4 text-left">
                  <span className="text-sm font-medium text-foreground">{faq.q}</span>
                  {openFaq === i ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                </button>
                {openFaq === i && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="px-4 pb-4">
                    <p className="text-sm text-muted-foreground">{faq.a}</p>
                  </motion.div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Pricing;
