import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageToggle } from "@/components/LanguageToggle";
import { trackEvent } from "@/lib/analytics";
import type { Language } from "@/types";

interface MarketplaceNavProps {
  currentLanguage: Language;
  onLanguageChange: (language: Language) => void;
  onAdminLogin: () => void;
}

const NAV_ITEMS = [
  { id: "products", label: "Products" },
  { id: "about", label: "About Us" },
  { id: "how-to-order", label: "How To Order" },
  { id: "faq", label: "FAQ" },
] as const;

export function MarketplaceNav({
  currentLanguage,
  onLanguageChange,
  onAdminLogin,
}: MarketplaceNavProps) {
  const [activeSection, setActiveSection] = useState("products");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const navbarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const navbarHeight = navbarRef.current?.getBoundingClientRect().height ?? 48;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      {
        root: null,
        rootMargin: `-${Math.round(navbarHeight)}px 0px -66%`,
        threshold: 0,
      },
    );

    NAV_ITEMS.forEach(({ id }) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const updateScrolledState = () => setIsScrolled(window.scrollY > 2);
    updateScrolledState();
    window.addEventListener("scroll", updateScrolledState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrolledState);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (
        menuRef.current?.contains(target) ||
        menuButtonRef.current?.contains(target)
      ) {
        return;
      }
      setMobileMenuOpen(false);
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [mobileMenuOpen]);

  const navigateToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    setMobileMenuOpen(false);
    const section = document.getElementById(sectionId);
    if (!section) return;

    trackEvent("section_navigated", {
      section: sectionId,
      language: currentLanguage,
    });

    window.requestAnimationFrame(() => {
      const navbarHeight =
        navbarRef.current?.getBoundingClientRect().height ?? 48;
      const targetTop =
        section.getBoundingClientRect().top +
        window.pageYOffset -
        navbarHeight -
        8;
      window.scrollTo({
        top: targetTop,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    });
  };

  return (
    <header
      ref={navbarRef}
      aria-label="Marketplace navigation"
      className={`sticky top-0 z-50 h-12 w-full border-b border-[#365314]/[0.08] bg-[#F4F2E8]/95 backdrop-blur-md transition-shadow duration-200 motion-reduce:transition-none ${
        isScrolled ? "shadow-[0_3px_12px_rgba(54,83,20,0.09)]" : "shadow-none"
      }`}
    >
      <div className="relative mx-auto flex h-full max-w-7xl items-center justify-end gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          aria-label="DeeDoZeeYo — scroll to top"
          title="Scroll to top"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="mr-auto flex shrink-0 items-center gap-2 rounded-sm transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365314] focus-visible:ring-offset-2"
        >
          <img
            src="/deedozeeyo-logo.png"
            alt=""
            width={36}
            height={36}
            decoding="async"
            data-testid="sticky-bar-logo"
            className="h-8 w-8 object-contain sm:h-9 sm:w-9 md:h-10 md:w-10"
          />
          <span className="whitespace-nowrap text-xs font-semibold tracking-[-0.02em] text-[#365314] sm:text-[13px] md:text-sm">
            DeeDoZeeYo
          </span>
        </button>
        <nav
          aria-label="Main navigation"
          className="hidden h-full items-center gap-4 md:flex lg:gap-6"
        >
          {NAV_ITEMS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigateToSection(id)}
              aria-current={activeSection === id ? "location" : undefined}
              className={`h-full whitespace-nowrap border-b-2 px-0.5 pt-0.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#365314] ${
                activeSection === id
                  ? "border-[#365314] text-[#365314]"
                  : "border-transparent text-[#1F2937]/65 hover:text-[#365314]"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <LanguageToggle
          currentLanguage={currentLanguage}
          onLanguageChange={onLanguageChange}
        />

        <Button
          type="button"
          variant="ghost"
          onClick={onAdminLogin}
          data-testid="button-admin-login"
          className="hidden h-9 rounded-md px-2 text-[13px] font-medium text-[#365314] hover:bg-[#365314]/[0.06] hover:text-[#365314] md:inline-flex"
        >
          Login
        </Button>

        <div className="relative md:hidden">
          <Button
            ref={menuButtonRef}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={
              mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="marketplace-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
            data-testid="button-mobile-menu"
            className="h-10 w-10 rounded-lg text-[#365314] hover:bg-[#365314]/[0.06]"
          >
            {mobileMenuOpen ? (
              <X aria-hidden="true" />
            ) : (
              <Menu aria-hidden="true" />
            )}
          </Button>

          <AnimatePresence initial={false}>
            {mobileMenuOpen && (
              <motion.nav
                ref={menuRef}
                id="marketplace-mobile-menu"
                aria-label="Mobile navigation"
                initial={reduceMotion ? false : { opacity: 0, y: -5, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -5, scale: 0.98 }}
                transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
                className="absolute right-0 top-[calc(100%+0.5rem)] z-[60] w-64 max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-[#365314]/10 bg-[#F4F2E8] p-2 shadow-[0_10px_24px_rgba(54,83,20,0.16)] md:hidden"
              >
                {NAV_ITEMS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateToSection(id)}
                    aria-current={activeSection === id ? "location" : undefined}
                    className={`flex min-h-11 w-full items-center rounded-xl border-b border-[#365314]/[0.07] px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#365314] ${
                      activeSection === id
                        ? "text-[#365314]"
                        : "text-[#1F2937]/70 hover:bg-[#365314]/[0.05] hover:text-[#365314]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onAdminLogin();
                  }}
                  data-testid="button-admin-login-mobile"
                  className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium text-[#365314] transition-colors hover:bg-[#365314]/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#365314]"
                >
                  Login
                </button>
              </motion.nav>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
