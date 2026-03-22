import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Zap, User, LayoutDashboard, LogOut, LogIn, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const navItems = [
  { label: "Text-to-Image", path: "/text-to-image" },
  { label: "Image-to-Image", path: "/image-to-image" },
  { label: "Gallery", path: "/gallery" },
  { label: "Pricing", path: "/pricing" },
  { label: "Settings", path: "/settings" },
];

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { session, profile, signOut } = useAuth();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className={`fixed top-0 left-0 right-0 z-50 h-[72px] flex items-center transition-all duration-500 ${
        scrolled ? "glass-strong shadow-lg shadow-primary/5" : "bg-transparent"
      }`}
      style={{
        borderBottom: scrolled ? "1px solid rgba(99,102,241,0.15)" : "1px solid transparent",
      }}
    >
      <div className="container mx-auto flex items-center justify-between px-4 lg:px-8">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg gradient-btn flex items-center justify-center">
            <Zap className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold gradient-text">ImageAI</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                location.pathname === item.path
                  ? "text-foreground bg-surface-light/50"
                  : "text-muted-foreground hover:text-foreground hover:bg-surface-light/30"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          {session ? (
            <>
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full glass text-sm">
                <Zap className="w-3.5 h-3.5 text-accent" />
                <span className="text-muted-foreground">Credits:</span>
                <span className="font-semibold text-foreground">{profile?.credits_balance ?? 0}</span>
              </div>
              <Link to="/dashboard">
                <Button variant="ghost" size="sm" className="hidden sm:flex gap-2 text-muted-foreground hover:text-foreground hover:bg-surface-light/30">
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </Button>
              </Link>
              <button
                onClick={handleSignOut}
                className="hidden sm:flex p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-light/30 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center cursor-pointer hover:scale-105 transition-transform">
                <span className="text-xs font-bold text-primary-foreground">
                  {profile?.full_name?.charAt(0)?.toUpperCase() || profile?.email?.charAt(0)?.toUpperCase() || "U"}
                </span>
              </div>
            </>
          ) : (
            <>
              <Link to="/login">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground gap-2">
                  <LogIn className="w-4 h-4" /> Sign In
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="sm" className="gradient-btn text-primary-foreground">Sign Up</Button>
              </Link>
            </>
          )}
          <button className="md:hidden p-2 text-foreground" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute top-[72px] left-0 right-0 glass-strong border-t border-border p-4 md:hidden"
        >
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`px-4 py-3 rounded-lg text-sm font-medium ${
                  location.pathname === item.path
                    ? "text-foreground bg-surface-light/50"
                    : "text-muted-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
            {session && (
              <>
                <Link to="/dashboard" className="px-4 py-3 rounded-lg text-sm font-medium text-muted-foreground">Dashboard</Link>
                <button onClick={handleSignOut} className="px-4 py-3 rounded-lg text-sm font-medium text-destructive text-left">Sign Out</button>
              </>
            )}
          </nav>
        </motion.div>
      )}
    </motion.header>
  );
};

export default Navbar;
