import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Shield } from "lucide-react";
import "./_group.css";

const logoImage = "/__mockup/images/deedozeeyo-logo.jpg";

function ResponsiveLanguageToggle({
  language,
  onChange,
}: {
  language: "en" | "my";
  onChange: (language: "en" | "my") => void;
}) {
  return (
    <div className="flex shrink-0 rounded-lg bg-white/80 p-1 shadow-sm">
      <Button
        variant={language === "en" ? "default" : "ghost"}
        size="sm"
        className={`h-8 rounded-md px-2.5 text-xs font-semibold sm:px-3 sm:text-sm ${
          language === "en"
            ? "bg-primary text-primary-foreground"
            : "text-gray-600 hover:text-primary"
        }`}
        onClick={() => onChange("en")}
      >
        Eng
      </Button>
      <Button
        variant={language === "my" ? "default" : "ghost"}
        size="sm"
        className={`h-8 rounded-md px-2.5 text-xs font-semibold sm:px-3 sm:text-sm ${
          language === "my"
            ? "bg-primary text-primary-foreground"
            : "text-gray-600 hover:text-primary"
        }`}
        onClick={() => onChange("my")}
      >
        Myanmar
      </Button>
    </div>
  );
}

function ResponsiveHeader() {
  const [language, setLanguage] = useState<"en" | "my">("en");
  const [activeSection, setActiveSection] = useState("products");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { rootMargin: "-100px 0px -66%", threshold: 0 },
    );

    ["products", "about", "how-to-order", "faq"].forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#e4e1c7] bg-[#F5F5DC]/95 shadow-sm backdrop-blur">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex min-h-[72px] items-center justify-between gap-2 sm:min-h-[88px] sm:gap-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <img
              src={logoImage}
              alt="DeeDo ZeeYo"
              className="h-11 w-11 shrink-0 object-contain sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold leading-tight text-primary sm:text-xl">
                DeeDo ZeeYo
              </div>
              <div className="mt-1 hidden truncate text-xs text-muted-foreground sm:block sm:text-sm">
                Enjoy The Natural Gifts Of The World
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
            <ResponsiveLanguageToggle
              language={language}
              onChange={setLanguage}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label="Admin login"
              className="h-9 w-9 px-0 text-primary hover:text-secondary sm:h-10 sm:w-auto sm:px-3"
            >
              <Shield className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">Login</span>
            </Button>
          </div>
        </div>

        <nav
          aria-label="Main navigation"
          className="scrollbar-hide -mx-1 flex gap-5 overflow-x-auto px-1 pb-3 sm:gap-7 sm:pb-4"
        >
          {[
            ["products", "Products"],
            ["about", "About Us"],
            ["how-to-order", "How to Order"],
            ["faq", "FAQ"],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => scrollToSection(id)}
              className={`whitespace-nowrap border-b-2 pb-2 text-xs transition-colors sm:text-sm ${
                activeSection === id
                  ? "border-primary font-semibold text-primary"
                  : "border-transparent text-muted-foreground hover:text-primary"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function ResponsiveLogo() {
  return (
    <main className="min-h-screen bg-[#F5F5DC]">
      <ResponsiveHeader />
      <section className="relative flex min-h-[390px] items-center overflow-hidden bg-[#fff8bf] py-12 text-white sm:min-h-[460px] sm:py-16">
        <img
          src={logoImage}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
        <div className="pointer-events-none absolute inset-0 bg-black/55" />
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <h1 className="mb-4 text-3xl font-bold md:text-6xl">
            DeeDo ZeeYo
          </h1>
          <p className="mb-6 text-lg opacity-90 sm:mb-8 sm:text-2xl">
            Premium Quality Cannabis Products
          </p>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed opacity-85 sm:text-lg">
            (အဖူးအပွင့်များ ဝေဝေဆာ "DeeDo ZeeYo"မှာ လိုအပ်ရာကို ရှာဖွေပါ
            လွယ်ကူရိုးရှင်းစွာ)
          </p>
        </div>
      </section>
      <div id="products" className="h-48 bg-[#F5F5DC]" />
    </main>
  );
}
