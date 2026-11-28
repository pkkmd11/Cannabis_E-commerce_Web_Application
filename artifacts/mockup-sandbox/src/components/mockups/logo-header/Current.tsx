import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Shield } from "lucide-react";
import "./_group.css";

const logoImage = "/__mockup/images/deedozeeyo-logo.jpg";

function CurrentLanguageToggle({
  language,
  onChange,
}: {
  language: "en" | "my";
  onChange: (language: "en" | "my") => void;
}) {
  return (
    <div className="flex rounded-lg bg-gray-100 p-1">
      <Button
        variant={language === "en" ? "default" : "ghost"}
        size="sm"
        className={`rounded-md px-3 py-1 text-sm font-medium ${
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
        className={`rounded-md px-3 py-1 text-sm font-medium ${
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

function CurrentHeader() {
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
    <header className="sticky top-0 z-40 border-b border-border bg-[#F5F5DC] shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src={logoImage}
              alt="DeeDo ZeeYo logo"
              className="h-8 object-contain sm:h-12"
            />
            <span className="ml-2 hidden text-xs text-muted-foreground sm:inline sm:text-sm">
              Enjoy The Natural Gifts Of The World
            </span>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4">
            <CurrentLanguageToggle language={language} onChange={setLanguage} />
            <Button
              variant="ghost"
              size="sm"
              className="ml-0 mr-0 text-xs font-medium text-primary hover:text-secondary sm:text-sm"
            >
              <Shield className="mr-1 h-3 w-3 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Login</span>
              <span className="sm:hidden">Admin</span>
            </Button>
          </div>
        </div>

        <nav className="scrollbar-hide flex space-x-4 overflow-x-auto pb-3 sm:space-x-6 sm:pb-4 md:space-x-8">
          {[
            ["products", "Products"],
            ["about", "About Us"],
            ["how-to-order", "How to Order"],
            ["faq", "FAQ"],
          ].map(([id, label]) => (
            <button
              key={id}
              onClick={() => scrollToSection(id)}
              className={`whitespace-nowrap pb-2 text-xs transition-colors sm:text-sm ${
                activeSection === id
                  ? "font-medium text-primary"
                  : "text-muted-foreground hover:text-primary"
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

export function Current() {
  return (
    <main className="min-h-screen bg-[#F5F5DC]">
      <CurrentHeader />
      <section className="relative overflow-hidden bg-gradient-to-r from-primary to-secondary py-16 text-white">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-10">
          <img
            src={logoImage}
            alt=""
            aria-hidden="true"
            className="max-h-96 max-w-md object-contain"
          />
        </div>
        <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <h1 className="mb-4 text-[24px] font-bold md:text-6xl">
            DeeDo ZeeYo
          </h1>
          <p className="mb-8 text-xl opacity-90 md:text-2xl">
            Premium Quality Cannabis Products
          </p>
          <p className="mx-auto max-w-2xl text-base opacity-80 sm:text-lg">
            (အဖူးအပွင့်များ ဝေဝေဆာ "DeeDo ZeeYo"မှာ လိုအပ်ရာကို ရှာဖွေပါ
            လွယ်ကူရိုးရှင်းစွာ)
          </p>
        </div>
      </section>
      <div id="products" className="h-48 bg-[#F5F5DC]" />
    </main>
  );
}
