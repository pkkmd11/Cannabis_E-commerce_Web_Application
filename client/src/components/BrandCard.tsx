import { motion, useReducedMotion } from "framer-motion";
import { Card } from "@/components/ui/card";
import logoImage from "../assets/deedozeeyo-brand.png";
import type { Language } from "../types";
import type { Category } from "../../../shared/schema";

interface BrandCardProps {
  categories: Category[];
  selectedCategory: string;
  currentLanguage: Language;
  onCategorySelect: (slug: string) => void;
}

export function BrandCard({
  categories,
  selectedCategory,
  currentLanguage,
  onCategorySelect,
}: BrandCardProps) {
  const reduceMotion = useReducedMotion();
  const allLabel = currentLanguage === "my" ? "အားလုံး" : "All";
  const categoryHeading =
    currentLanguage === "my" ? "အမျိုးအစားများ" : "Explore categories";

  const chipClass =
    "inline-flex min-h-9 items-center justify-center rounded-full border px-4 py-2 text-[12px] font-semibold leading-tight tracking-[0.01em] transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365314] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F2E8]";

  return (
    <section aria-label="DeeDo ZeeYo marketplace" className="w-full px-4 pb-3 pt-4 sm:px-6 sm:pt-5">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.48, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-6xl"
      >
        <Card className="relative isolate overflow-hidden rounded-[32px] border border-white/75 bg-[#F4F2E8]/90 px-5 py-4 shadow-[0_10px_30px_rgba(54,83,20,0.09),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl sm:px-7 sm:py-5">
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -left-8 -top-10 -z-10 h-44 w-44 rounded-full bg-[#8BA35A]/20 blur-3xl"
            initial={reduceMotion ? false : { opacity: 0.42, scale: 0.88 }}
            animate={
              reduceMotion
                ? { opacity: 0.42 }
                : { opacity: [0.32, 0.56, 0.32], scale: [0.92, 1.04, 0.92] }
            }
            transition={
              reduceMotion
                ? { duration: 0 }
                : { duration: 5.5, ease: "easeInOut", repeat: Infinity }
            }
          />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_50%,rgba(139,163,90,0.11),transparent_35%)]" />

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
            <div className="flex min-w-0 items-center gap-3 sm:gap-4">
              <div className="relative flex h-[68px] w-[86px] shrink-0 items-center justify-center sm:h-[76px] sm:w-[98px]">
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-[12%] rounded-full bg-[#8BA35A]/20 blur-xl"
                  animate={reduceMotion ? undefined : { opacity: [0.55, 0.9, 0.55] }}
                  transition={
                    reduceMotion
                      ? undefined
                      : { duration: 4.2, ease: "easeInOut", repeat: Infinity }
                  }
                />
                <img
                  src={logoImage}
                  alt="DeeDo ZeeYo"
                  className="relative h-full w-full object-contain drop-shadow-[0_3px_8px_rgba(54,83,20,0.13)]"
                />
              </div>
              <div className="min-w-0">
                <h1 className="font-myanmar text-[20px] font-semibold leading-tight tracking-[-0.025em] text-[#365314] sm:text-[23px]">
                  DeeDo ZeeYo
                </h1>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#365314]/65 sm:text-[11px]">
                {currentLanguage === "my"
                  ? "ပရီမီယံ ဆေးခြောက်ထုတ်ကုန်များ"
                  : "Premium Cannabis Products"}
                </p>
              <p className="mt-1 text-[11px] leading-snug text-[#365314]/55 sm:text-xs">
                {currentLanguage === "my"
                  ? "ကျွန်ုပ်တို့၏ ထုတ်ကုန်များကို ကြည့်ရှုပါ"
                  : "Browse our collection"}
              </p>
              </div>
            </div>

            <nav
              aria-label={categoryHeading}
              className="min-w-0 md:max-w-[680px] md:flex-1"
            >
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#365314]/55">
                {categoryHeading}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={selectedCategory === "" || selectedCategory === "all"}
                  aria-label={allLabel}
                  onClick={() => onCategorySelect("all")}
                  className={`${chipClass} ${
                    selectedCategory === "" || selectedCategory === "all"
                      ? "border-[#365314] bg-[#365314] text-[#F4F2E8] shadow-[0_3px_8px_rgba(54,83,20,0.16)]"
                      : "border-[#365314]/15 bg-white/45 text-[#365314]/80 hover:border-[#365314]/40 hover:bg-white/75"
                  }`}
                >
                  {allLabel}
                </button>
                {categories.map((category) => {
                  const isSelected = selectedCategory === category.slug;
                  const translatedName = category.name as {
                    en?: string;
                    my?: string;
                  };
                  const name =
                    translatedName?.[currentLanguage] ||
                    translatedName?.en ||
                    category.slug;

                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onCategorySelect(category.slug)}
                      className={`${chipClass} ${
                        isSelected
                          ? "border-[#365314] bg-[#365314] text-[#F4F2E8] shadow-[0_3px_8px_rgba(54,83,20,0.16)]"
                          : "border-[#365314]/15 bg-white/45 text-[#365314]/80 hover:border-[#365314]/40 hover:bg-white/75"
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        </Card>
      </motion.div>
    </section>
  );
}
