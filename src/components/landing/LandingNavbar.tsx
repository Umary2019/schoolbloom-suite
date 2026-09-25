import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { GraduationCap, LayoutDashboard, LogIn, Menu, Sparkles, X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";

interface LandingNavbarProps {
  onRequestDemo: () => void;
  onSignIn: () => void;
}

export function LandingNavbar({ onRequestDemo, onSignIn }: LandingNavbarProps) {
  const { user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function scrollToSection(id: string) {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/85 backdrop-blur-md transition-all">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 transition-transform hover:scale-[1.02]"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-sm shadow-emerald-500/20">
              <GraduationCap className="size-6" />
            </span>
            <div className="flex flex-col">
              <span className="font-extrabold tracking-tight text-foreground text-lg leading-tight">
                SchoolBloom<span className="text-emerald-600 dark:text-emerald-400">.</span>
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground -mt-0.5">
                School Suite
              </span>
            </div>
          </Link>
        </div>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
          <button
            onClick={() => scrollToSection("features")}
            className="transition-colors hover:text-foreground hover:cursor-pointer"
          >
            Features
          </button>
          <button
            onClick={() => scrollToSection("showcase")}
            className="transition-colors hover:text-foreground hover:cursor-pointer"
          >
            Showcase
          </button>
          <button
            onClick={() => scrollToSection("problem-solution")}
            className="transition-colors hover:text-foreground hover:cursor-pointer"
          >
            Why SchoolBloom
          </button>
          <button
            onClick={() => scrollToSection("faq")}
            className="transition-colors hover:text-foreground hover:cursor-pointer"
          >
            FAQ
          </button>
        </nav>

        {/* Action CTAs */}
        <div className="hidden sm:flex items-center gap-3">
          {user ? (
            <Link to="/dashboard">
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 font-medium"
              >
                <LayoutDashboard className="size-4" />
                Go to Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={onSignIn}
                className="gap-2 font-medium text-foreground hover:text-emerald-600"
              >
                <LogIn className="size-4" />
                Sign In
              </Button>
              <Button
                size="sm"
                onClick={onRequestDemo}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm shadow-emerald-600/20 gap-1.5"
              >
                <Sparkles className="size-3.5" />
                Request Demo
              </Button>
            </>
          )}
        </div>

        {/* Mobile Hamburger Toggle */}
        <div className="flex sm:hidden items-center gap-2">
          {user && (
            <Link to="/dashboard">
              <Button size="sm" variant="outline" className="h-8 text-xs px-2.5">
                Dashboard
              </Button>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-9"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-b border-border/60 bg-background/95 backdrop-blur-lg px-4 py-5 space-y-4">
          <nav className="flex flex-col space-y-3 text-sm font-medium">
            <button
              onClick={() => scrollToSection("features")}
              className="text-left py-1 text-muted-foreground hover:text-foreground"
            >
              Core Features
            </button>
            <button
              onClick={() => scrollToSection("showcase")}
              className="text-left py-1 text-muted-foreground hover:text-foreground"
            >
              Platform Showcase
            </button>
            <button
              onClick={() => scrollToSection("problem-solution")}
              className="text-left py-1 text-muted-foreground hover:text-foreground"
            >
              Why SchoolBloom
            </button>
            <button
              onClick={() => scrollToSection("faq")}
              className="text-left py-1 text-muted-foreground hover:text-foreground"
            >
              Frequently Asked Questions
            </button>
          </nav>
          <div className="pt-2 border-t flex flex-col gap-2">
            {!user && (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignIn();
                  }}
                  className="w-full justify-center gap-2"
                >
                  <LogIn className="size-4" />
                  Sign In to Portal
                </Button>
                <Button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onRequestDemo();
                  }}
                  className="w-full justify-center bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  Request a Demo
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
