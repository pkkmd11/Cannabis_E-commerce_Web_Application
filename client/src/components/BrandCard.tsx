import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LanguageToggle } from "@/components/LanguageToggle";
import logoImage from "../assets/deedozeeyo-brand.png";
import type { Language } from "../types";
import type { Category } from "../../../shared/schema";

interface BrandCardProps {
  categories: Category[];
  selectedCategory: string;
  currentLanguage: Language;
  onCategorySelect: (slug: string) => void;
  onLanguageChange: (language: Language) => void;
  onAdminLogin: () => void;
}

export function BrandCard({
  categories,
  selectedCategory,
  currentLanguage,
  onCategorySelect,
  onLanguageChange,
  onAdminLogin,
}: BrandCardProps) {
  const reduceMotion = useReducedMotion();
  const allLabel = currentLanguage === "my" ? "အားလုံး" : "All";
  const categoryHeading =
    currentLanguage === "my" ? "အမျိုးအစားများ" : "Explore categories";
  const loginLabel = currentLanguage === "my" ? "အကောင့်ဝင်ရန်" : "Admin login";

  const chipClass =
    "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border px-4 py-2 text-[12px] font-medium leading-tight tracking-[0.01em] transition-[background-color,border-color,color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365314] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F2E8] motion-reduce:transition-none";

  return (
    <header aria-label="DeeDo ZeeYo marketplace" className="w-full min-w-0 px-4 pb-3 pt-3 sm:px-6 sm:pt-4">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-6xl"
      >
        <Card className="relative isolate overflow-hidden rounded-[32px] border border-[#365314]/[0.08] bg-white/[0.65] px-4 py-4 text-[#1F2937] shadow-[0_8px_26px_rgba(54,83,20,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-xl sm:px-6 sm:py-5 lg:px-7">
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 -top-14 -z-10 h-48 w-48 rounded-full bg-[#22C55E]/[0.11] blur-3xl"
          />

          <div className="flex min-w-0 flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-7">
            <div className="flex min-w-0 flex-col items-center text-center md:flex-row md:items-center md:gap-4 md:text-left">
              <motion.div
                className="relative flex h-[88px] w-[116px] shrink-0 items-center justify-center sm:h-[96px] sm:w-[128px]"
                animate={reduceMotion ? undefined : { y: [0, -4, 0] }}
                transition={
                  reduceMotion
                    ? undefined
                    : { duration: 6, ease: "easeInOut", repeat: Infinity }
                }
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-[16%] rounded-full bg-[#22C55E]/20 blur-xl"
                />
                <img
                  src={logoImage}
                  alt="DeeDo ZeeYo"
                  width={128}
                  height={96}
                  className="relative h-[88px] w-[116px] object-contain drop-shadow-[0_3px_9px_rgba(54,83,20,0.14)] sm:h-[96px] sm:w-[128px]"
                />
              </motion.div>
              <div className="min-w-0">
                <h1 className="font-myanmar text-[22px] font-semibold leading-tight tracking-[-0.025em] text-[#365314] sm:text-[23px]">
                  DeeDo ZeeYo
                </h1>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.13em] text-[#1F2937]/65 sm:text-[11px]">
                  {currentLanguage === "my"
                    ? "ပရီမီယံ Cannabis ထုတ်ကုန်များ"
                    : "Premium Cannabis Products"}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[#1F2937]/55 sm:text-xs">
                  {currentLanguage === "my"
                    ? "ကျွန်ုပ်တို့၏ ထုတ်ကုန်များကို ကြည့်ရှုပါ"
                    : "Browse our collection"}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-col gap-3 md:flex-1 md:items-end">
              <div className="flex min-w-0 flex-wrap items-center justify-center gap-2 md:justify-end">
                <LanguageToggle
                  currentLanguage={currentLanguage}
                  onLanguageChange={onLanguageChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={onAdminLogin}
                  className="h-9 rounded-full border-[#365314]/20 bg-white/60 px-4 text-xs font-semibold text-[#365314] shadow-none transition-colors hover:border-[#365314]/40 hover:bg-[#F4F2E8]"
                >
                  {loginLabel}
                </Button>
              </div>

              <nav aria-label={categoryHeading} className="min-w-0 w-full">
                <div className="mb-2 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[#1F2937]/50 md:text-right">
                  {categoryHeading}
                </div>
                <div
                  className="flex min-w-0 flex-nowrap gap-2 overflow-x-auto overscroll-x-contain scroll-smooth pb-1 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden motion-reduce:scroll-auto md:flex-wrap md:justify-end md:overflow-visible md:pb-0"
                  style={{ scrollbarWidth: "none" }}
                >
                  <motion.button
                  type="button"
                  aria-pressed={selectedCategory === "" || selectedCategory === "all"}
                  aria-label={allLabel}
                  onClick={() => onCategorySelect("all")}
                  whileHover={reduceMotion ? undefined : { y: -2 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                  className={`${chipClass} whitespace-nowrap ${
                    selectedCategory === "" || selectedCategory === "all"
                      ? "border-[#365314] bg-[#365314] text-[#F4F2E8] shadow-[0_3px_8px_rgba(54,83,20,0.16)]"
                      : "border-[#365314]/15 bg-white text-[#365314]/85 hover:border-[#22C55E]/50 hover:bg-white"
                  }`}
                >
                  {allLabel}
                  </motion.button>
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
                      <motion.button
                        key={category.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onCategorySelect(category.slug)}
                        whileHover={reduceMotion ? undefined : { y: -2 }}
                        whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                        className={`${chipClass} whitespace-nowrap md:max-w-[190px] md:whitespace-normal md:text-center md:[overflow-wrap:anywhere] ${
                          isSelected
                            ? "border-[#365314] bg-[#365314] text-[#F4F2E8] shadow-[0_3px_8px_rgba(54,83,20,0.16)]"
                            : "border-[#365314]/15 bg-white text-[#365314]/85 hover:border-[#22C55E]/50 hover:bg-white"
                        }`}
                      >
                        {name}
                      </motion.button>
                    );
                  })}
                </div>
              </nav>
            </div>
          </div>
        </Card>
      </motion.div>
    </header>
  );
}
