import { Fragment } from "react";

import { ArrowLeft, Sparkles } from "lucide-react";

import { motion, useReducedMotion, type Variants } from "framer-motion";

import type { NavigateFn } from "../../../types";

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

const TEXTURE_LIGHT =
  "[background-image:repeating-radial-gradient(circle_at_15%_130%,rgba(255,255,255,.1)_0_2px,transparent_2px_22px)]";
const TEXTURE_DARK =
  "[background-image:repeating-radial-gradient(circle_at_85%_130%,rgba(10,51,33,.07)_0_2px,transparent_2px_22px)]";
const TEXTURE_MINT =
  "[background-image:repeating-radial-gradient(circle_at_15%_130%,rgba(123,224,164,.14)_0_2px,transparent_2px_22px)]";

// ألوان الهوية فقط: أخضر غامق · أخضر أساسي · نعناعي فاتح · أصفر
const TONES = {
  deep: {
    thumb: "bg-nuwa-deep",
    texture: TEXTURE_MINT,
    glyph: "text-[#7be0a4]",
  },
  mint: {
    thumb: "bg-[#d6efe0]",
    texture: TEXTURE_DARK,
    glyph: "text-nuwa-deep",
  },
  base: { thumb: "bg-nuwa-base", texture: TEXTURE_LIGHT, glyph: "text-white" },
  amber: {
    thumb: "bg-[#f5c04a]",
    texture: TEXTURE_DARK,
    glyph: "text-nuwa-deep",
  },
} as const;

type Category = {
  name: string;
  detail: string;
  glyph: string;
  glyphSize: string;
  tone: keyof typeof TONES;
  ltr?: boolean;
};

const CATEGORIES: readonly Category[] = [
  {
    name: "الرياضيات",
    detail: "فهم المسائل خطوة بخطوة",
    glyph: "∑",
    glyphSize: "text-[68px]",
    tone: "deep",
  },
  {
    name: "العلوم",
    detail: "اكتشف كيف يعمل العالم",
    glyph: "H₂O",
    glyphSize: "text-[42px]",
    tone: "mint",
  },
  {
    name: "اللغة العربية",
    detail: "قراءة وتعبير ومهارات",
    glyph: "ع",
    glyphSize: "text-[72px]",
    tone: "base",
  },
  {
    name: "اللغة الإنجليزية",
    detail: "تعلّم بثقة وممارسة",
    glyph: "Aa",
    glyphSize: "text-[56px]",
    tone: "amber",
  },
  {
    name: "الفيزياء والكيمياء",
    detail: "من الفكرة إلى التجربة",
    glyph: "E=mc²",
    glyphSize: "text-[32px]",
    tone: "deep",
    ltr: true,
  },
  {
    name: "البرمجة",
    detail: "اصنع أول مشروع لك",
    glyph: "</>",
    glyphSize: "text-[44px]",
    tone: "mint",
    ltr: true,
  },
];

const HEADLINE = ["اكتشف", "مجالات"];

type CategoriesSectionProps = {
  navigate: NavigateFn;
};

export default function CategoriesSection({
  navigate,
}: CategoriesSectionProps) {
  const reduce = !!useReducedMotion();

  const handleExploreAll = () => {
    navigate("public:courses", {
      search: "",
    });
  };

  const handleCategorySelect = (category: string) => {
    navigate("public:courses", {
      search: category,
    });
  };

  /* Variants — نفس لغة الهيرو: blur + opacity */

  const root: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduce ? 0 : 0.06,
        delayChildren: reduce ? 0 : 0.05,
      },
    },
  };

  const fade: Variants = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, filter: "blur(8px)" },
    show: {
      opacity: 1,
      filter: "blur(0px)",
      transition: { duration: reduce ? 0 : 0.45, ease: EASE },
    },
  };

  const headline: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.07 } },
  };

  const word: Variants = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, filter: "blur(10px)" },
    show: {
      opacity: 1,
      filter: "blur(0px)",
      transition: { duration: reduce ? 0 : 0.5, ease: EASE },
    },
  };

  const mark: Variants = {
    hidden: { backgroundSize: reduce ? "100% 100%" : "0% 100%" },
    show: {
      backgroundSize: "100% 100%",
      transition: {
        duration: reduce ? 0 : 0.7,
        delay: reduce ? 0 : 0.35,
        ease: EASE,
      },
    },
  };

  const grid: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduce ? 0 : 0.07,
        delayChildren: reduce ? 0 : 0.1,
      },
    },
  };

  return (
    <section
      dir="rtl"
      aria-labelledby="categories-heading"
      className="relative isolate overflow-hidden bg-[#f3faf6] py-14 sm:py-20"
    >
      {/* خلفية: شبكة تتلاشى + توهجان هادئان */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(10,51,33,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(10,51,33,.05)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_30%,#000_20%,transparent_75%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[200px] left-1/2 -ml-[450px] h-[520px] w-[900px] bg-[radial-gradient(closest-side,rgba(123,224,164,.3),rgba(123,224,164,0))]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[180px] -left-[120px] size-[420px] bg-[radial-gradient(closest-side,rgba(245,192,74,.14),rgba(245,192,74,0))]"
      />

      <motion.div
        variants={root}
        initial={reduce ? false : "hidden"}
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        {/* الترويسة */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:mb-10 sm:flex-row sm:items-end">
          <div>
            <motion.div variants={fade}>
              <span className="relative inline-flex rounded-full bg-[linear-gradient(120deg,rgba(123,224,164,.95),rgba(20,104,63,.22)_48%,rgba(245,192,74,.85))] p-px shadow-[0_14px_30px_-14px_rgba(20,104,63,.55)]">
                <span className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-full bg-white py-1.5 pe-5 ps-1.5 text-sm font-bold text-nuwa-deep">
                  <span className="grid size-8 place-items-center rounded-full bg-nuwa-deep text-[#7be0a4] shadow-[inset_0_1px_0_rgba(255,255,255,.18)]">
                    <Sparkles size={16} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  تعلّم حسب اهتمامك
                  {!reduce && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#7be0a4]/35 to-transparent"
                      style={{ skewX: -20 }}
                      initial={{ x: "-150%" }}
                      animate={{ x: ["-150%", "420%"] }}
                      transition={{
                        duration: 1.6,
                        ease: "easeInOut",
                        repeat: Infinity,
                        repeatDelay: 4.5,
                        delay: 1.5,
                      }}
                    />
                  )}
                </span>
              </span>
            </motion.div>

            <motion.h2
              id="categories-heading"
              variants={headline}
              className="mt-5 text-3xl font-extrabold leading-[1.25] tracking-[-0.01em] text-nuwa-deep sm:text-4xl lg:text-5xl"
            >
              {HEADLINE.map((w) => (
                <Fragment key={w}>
                  <motion.span variants={word} className="inline-block">
                    {w}
                  </motion.span>{" "}
                </Fragment>
              ))}
              <motion.span variants={word} className="inline-block">
                <motion.span
                  variants={mark}
                  className="inline-block rounded-lg px-2.5 text-nuwa-base [background-image:linear-gradient(transparent_62%,rgba(245,192,74,.8)_62%,rgba(245,192,74,.8)_90%,transparent_90%)] [background-position:right] [background-repeat:no-repeat]"
                >
                  التعلّم
                </motion.span>
              </motion.span>
            </motion.h2>
          </div>

          {/* زر الاستكشاف العام (سطح المكتب) */}
          <motion.button
            variants={fade}
            type="button"
            onClick={handleExploreAll}
            className="group hidden h-11 shrink-0 items-center gap-2 rounded-2xl border border-nuwa-deep/10 bg-white px-5 text-sm font-bold text-nuwa-deep shadow-[0_10px_24px_-14px_rgba(10,51,33,.3)] transition-[border-color,box-shadow] duration-200 hover:border-nuwa-base hover:shadow-[0_14px_28px_-14px_rgba(10,51,33,.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nuwa-base sm:inline-flex"
          >
            استكشف كل الدورات
            <ArrowLeft
              size={16}
              strokeWidth={2.4}
              aria-hidden="true"
              className="text-nuwa-base transition-transform duration-200 group-hover:-translate-x-1"
            />
          </motion.button>
        </div>

        {/* شبكة المجالات */}
        <motion.div
          variants={grid}
          className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-6"
        >
          {CATEGORIES.map((category) => {
            const tone = TONES[category.tone];

            return (
              <motion.div key={category.name} variants={fade} className="flex">
                <button
                  type="button"
                  onClick={() => handleCategorySelect(category.name)}
                  aria-label={`استكشف دورات ${category.name}`}
                  className="group flex w-full flex-col rounded-[22px] border border-nuwa-deep/5 bg-white p-2 text-start shadow-[0_18px_36px_-18px_rgba(10,51,33,.28)] transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_48px_-18px_rgba(10,51,33,.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nuwa-base active:scale-[.98]"
                >
                  <div
                    className={`relative h-[104px] overflow-hidden rounded-2xl sm:h-[116px] ${tone.thumb}`}
                  >
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 ${tone.texture}`}
                    />
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 grid place-items-center font-extrabold leading-none transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-110 ${tone.glyph} ${category.glyphSize} ${
                        category.ltr ? "[direction:ltr]" : ""
                      }`}
                    >
                      {category.glyph}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col px-1.5 pb-1.5 pt-3">
                    <span className="block text-[15px] font-extrabold leading-6 text-nuwa-deep sm:text-base">
                      {category.name}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-ink-muted">
                      {category.detail}
                    </span>
                    <span
                      aria-hidden="true"
                      className="mt-3 inline-flex items-center gap-1.5 pt-0.5 text-xs font-bold text-nuwa-base"
                    >
                      استكشف
                      <ArrowLeft
                        size={13}
                        strokeWidth={2.6}
                        className="transition-transform duration-200 group-hover:-translate-x-1"
                      />
                    </span>
                  </div>
                </button>
              </motion.div>
            );
          })}
        </motion.div>

        {/* زر الاستكشاف العام (للموبايل) */}
        <motion.button
          variants={fade}
          type="button"
          onClick={handleExploreAll}
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-nuwa-deep/10 bg-white px-4 text-sm font-bold text-nuwa-deep shadow-[0_10px_24px_-14px_rgba(10,51,33,.3)] transition-colors duration-200 hover:border-nuwa-base sm:hidden"
        >
          استكشف كل الدورات
          <ArrowLeft size={16} strokeWidth={2.4} aria-hidden="true" />
        </motion.button>
      </motion.div>
    </section>
  );
}
