import { motion, useReducedMotion } from "framer-motion";
import { Card } from "@/components/ui/card";
import logoImage from "../assets/deedozeeyo-brand.png";

export function BrandCard() {
  const reduceMotion = useReducedMotion();

  return (
    <section
      aria-label="DeeDo ZeeYo"
      className="w-full px-4 pb-2 pt-5 sm:px-6 sm:pt-7"
    >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-6xl"
      >
        <motion.div
          whileHover={reduceMotion ? undefined : { y: -2 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="relative isolate"
        >
          <Card
            className="relative flex h-[252px] max-h-[280px] flex-col items-center justify-center overflow-hidden rounded-[32px] border border-white/75 bg-[#F4F2E8]/80 px-5 py-5 text-center shadow-[0_12px_34px_rgba(54,83,20,0.09),inset_0_1px_0_rgba(255,255,255,0.82)] backdrop-blur-xl sm:h-[264px] sm:py-6"
            aria-labelledby="deedozeyo-brand-name"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_50%_34%,rgba(34,197,94,0.12),transparent_44%)]"
            />

            {!reduceMotion && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute left-[-28%] top-0 h-px w-[42%] bg-gradient-to-r from-transparent via-[#22C55E]/55 to-transparent"
                animate={{ x: ["0%", "390%"], opacity: [0, 0.72, 0] }}
                transition={{
                  duration: 5.8,
                  ease: "easeInOut",
                  repeat: Infinity,
                  repeatDelay: 2.6,
                }}
              />
            )}

            <motion.img
              src={logoImage}
              alt="DeeDo ZeeYo"
              className="relative z-10 mb-1 h-[132px] w-[176px] object-contain drop-shadow-[0_5px_14px_rgba(54,83,20,0.12)] sm:h-[146px] sm:w-[194px]"
              initial={reduceMotion ? false : { opacity: 0, y: 5 }}
              animate={
                reduceMotion
                  ? { opacity: 1 }
                  : {
                      opacity: 1,
                      y: [0, -3, 0],
                    }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      opacity: { duration: 0.55, delay: 0.12 },
                      y: { duration: 4.2, ease: "easeInOut", repeat: Infinity },
                    }
              }
            />

            <h1
              id="deedozeyo-brand-name"
              className="font-myanmar text-[19px] font-semibold leading-tight tracking-[0.015em] text-[#365314] sm:text-[21px]"
              style={{ position: "relative", zIndex: 10 }}
            >
              DeeDo ZeeYo
            </h1>
            <p className="relative z-10 mt-1 text-[11px] font-medium tracking-[0.13em] text-[#365314]/75 sm:text-xs">
              Premium Cannabis Products
            </p>
            <p className="relative z-10 mt-2 text-[13px] leading-none text-[#365314]/55">
              Browse our collection
            </p>
          </Card>
        </motion.div>
      </motion.div>
    </section>
  );
}
