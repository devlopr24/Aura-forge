import { Link } from "react-router-dom";
import { Zap, Github, Twitter, Linkedin } from "lucide-react";

const Footer = () => (
  <footer className="glass-strong border-t border-white/5 mt-20">
    <div className="container mx-auto px-4 lg:px-8 py-12">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg gradient-btn flex items-center justify-center">
              <Zap className="w-3.5 h-3.5 text-primary-foreground" />
            </div>
            <span className="text-lg font-bold gradient-text">ImageAI</span>
          </div>
          <p className="text-sm text-muted-foreground mb-4">Professional-grade AI image generation for creators and businesses.</p>
          <div className="flex gap-3">
            {[Twitter, Github, Linkedin].map((Icon, i) => (
              <a key={i} href="#" className="w-8 h-8 rounded-lg glass glass-hover flex items-center justify-center text-muted-foreground hover:text-foreground">
                <Icon className="w-4 h-4" />
              </a>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">Product</h4>
            {["Text-to-Image", "Image-to-Image", "Gallery", "Pricing"].map((l) => (
              <Link key={l} to={`/${l.toLowerCase().replace(/ /g, "-")}`} className="block text-sm text-muted-foreground hover:text-foreground transition-colors py-1">{l}</Link>
            ))}
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground mb-3">Company</h4>
            {["About", "Blog", "Careers", "Contact"].map((l) => (
              <a key={l} href="#" className="block text-sm text-muted-foreground hover:text-foreground transition-colors py-1">{l}</a>
            ))}
          </div>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-3">Stay Updated</h4>
          <div className="flex gap-2">
            <input type="email" placeholder="your@email.com" className="flex-1 px-3 py-2 rounded-lg glass text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary" />
            <button className="px-4 py-2 rounded-lg gradient-btn text-sm font-medium text-primary-foreground">Subscribe</button>
          </div>
        </div>
      </div>
      <div className="border-t border-white/5 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-muted-foreground">© 2026 ImageAI. All rights reserved.</p>
        <div className="flex gap-4">
          {["Privacy", "Terms", "Cookies"].map((l) => (
            <a key={l} href="#" className="text-xs text-muted-foreground hover:text-foreground transition-colors">{l}</a>
          ))}
        </div>
      </div>
    </div>
  </footer>
);

export default Footer;
