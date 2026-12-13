import { Fragment, useRef } from "react";

import {
  ArrowLeft,
  BookOpen,
  CirclePlay,
  GraduationCap,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from "framer-motion";

import { Skeleton } from "../../../components/Skeleton";

import type { NavigateFn } from "../../../types";

import type { LandingCatalogSummary } from "../types";

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

const HEADLINE_LINE_1 = ["معرفة", "اليوم،"];
const HEADLINE_LINE_2 = ["تصنع", "فرص", "الغد."];

type Stat = {
  value: string | null;
  label: string;
  icon: LucideIcon;
};

/* ───────── بطاقة إحصائية داخل الشريط ───────── */

function StatCard({ stat, accent }: { stat: Stat; accent: boolean }) {
  const Icon = stat.icon;

  return (
    <div className="flex min-w-[252px] shrink-0 items-center gap-3.5 rounded-[22px] border border-white/10 bg-white/[.06] px-4 py-3.5 text-start shadow-[inset_0_1px_0_rgba(255,255,255,.08)] backdrop-blur-sm">
      <span
        className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
          accent
            ? "bg-[#f5c04a]/15 text-[#f5c04a]"
            : "bg-[#7be0a4]/15 text-[#7be0a4]"
        }`}
      >
        <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        {stat.value === null ? (
          <Skeleton className="h-6 w-16 rounded-full bg-white/20" />
        ) : (
          <strong className="block truncate text-lg font-extrabold leading-7 tabular-nums text-white">
            {stat.value}
          </strong>
        )}
        <span className="block text-xs leading-5 text-white/65">
          {stat.label}
        </span>
      </span>
    </div>
  );
}

/* ───────── صف أفقي يتحرك مع السكرول ───────── */

const REPEATS = 4;

function StatsStrip({
  items,
  x,
  reduce,
}: {
  items: Stat[];
  x: MotionValue<string>;
  reduce: boolean;
}) {
  return (
    <div className="flex justify-center">
      <motion.div
        style={reduce ? undefined : { x }}
        className="flex w-max shrink-0 gap-4 will-change-transform"
      >
        {Array.from({ length: REPEATS }, (_, set) =>
          items.map((stat, i) => (
            <div
              key={`${set}-${stat.label}`}
              aria-hidden={set === 0 ? undefined : true}
            >
              <StatCard stat={stat} accent={(i + set) % 2 === 1} />
            </div>
          )),
        )}
      </motion.div>
    </div>
  );
}

/* ───────── القسم ───────── */

export default function CallToActionSection({
  navigate,

  data,

  loading,
}: {
  navigate: NavigateFn;

  data?: LandingCatalogSummary;

  loading: boolean;
}) {
  const reduce = !!useReducedMotion();

  const sectionRef = useRef<HTMLElement>(null);

  // تقدّم السكرول عبر القسم، مع spring ليبقى الشريط سلسًا
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const smooth = useSpring(scrollYProgress, {
    stiffness: 80,
    damping: 22,
    mass: 0.5,
  });

  const xForward = useTransform(smooth, [0, 1], ["9%", "-9%"]);
  const xBackward = useTransform(smooth, [0, 1], ["-9%", "9%"]);

  const stats: Stat[] = [
    {
      value: loading
        ? null
        : data
          ? data.courseCount.toLocaleString("ar-EG")
          : "متنوعة",

      label: "دورات تعليمية",

      icon: BookOpen,
    },

    {
      value: loading
        ? null
        : data
          ? data.teacherCount.toLocaleString("ar-EG")
          : "خبرات",

      label: "معلمون متخصصون",

      icon: GraduationCap,
    },

    { value: "خطوة بخطوة", label: "دروس مرتبة", icon: CirclePlay },

    { value: "في أي وقت", label: "تعلّم بوتيرتك", icon: TrendingUp },
  ];

  const statsReversed = [...stats.slice(2), ...stats.slice(0, 2)];

  /* Variants — نفس لغة الهيرو: blur + opacity */

  const root: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduce ? 0 : 0.07,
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

  const underline: Variants = {
    hidden: { backgroundSize: reduce ? "100% 6px" : "0% 6px" },
    show: {
      backgroundSize: "100% 6px",
      transition: {
        duration: reduce ? 0 : 0.7,
        delay: reduce ? 0 : 0.3,
        ease: EASE,
      },
    },
  };

  return (
    <section
      ref={sectionRef}
      className="relative isolate overflow-hidden bg-nuwa-deep py-16 text-white sm:py-24"
    >
      {/* خلفية: شبكة تتلاشى + توهجان */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_40%,#000_20%,transparent_75%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[260px] left-1/2 -ml-[500px] h-[600px] w-[1000px] bg-[radial-gradient(closest-side,rgba(52,199,120,.28),rgba(52,199,120,0))]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[220px] -right-[120px] size-[480px] bg-[radial-gradient(closest-side,rgba(245,192,74,.14),rgba(245,192,74,0))]"
      />

      <motion.div
        variants={root}
        initial={reduce ? false : "hidden"}
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        className="relative"
      >
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <motion.div variants={fade}>
            <span className="relative inline-flex rounded-full bg-[linear-gradient(120deg,rgba(123,224,164,.9),rgba(255,255,255,.12)_50%,rgba(245,192,74,.8))] p-px">
              <span className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-full bg-[#0f4a2f] py-1.5 pe-5 ps-1.5 text-sm font-bold text-white">
                <span className="grid size-8 place-items-center rounded-full bg-[#7be0a4] text-nuwa-deep">
                  <Sparkles size={16} strokeWidth={2.2} aria-hidden="true" />
                </span>
                ابدأ من هنا
                {!reduce && (
                  <motion.span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/20 to-transparent"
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
            variants={headline}
            className="mt-6 break-words text-4xl font-extrabold leading-[1.25] tracking-[-0.01em] sm:text-5xl lg:text-6xl"
          >
            <span className="block">
              {HEADLINE_LINE_1.map((w) => (
                <Fragment key={w}>
                  <motion.span variants={word} className="inline-block">
                    {w}
                  </motion.span>{" "}
                </Fragment>
              ))}
            </span>
            <span className="block text-[#7be0a4]">
              {HEADLINE_LINE_2.slice(0, 2).map((w) => (
                <Fragment key={w}>
                  <motion.span variants={word} className="inline-block">
                    {w}
                  </motion.span>{" "}
                </Fragment>
              ))}
              <motion.span variants={word} className="inline-block">
                <motion.span
                  variants={underline}
                  className="inline-block pb-1.5 [background-image:linear-gradient(#f5c04a,#f5c04a)] [background-position:right_bottom] [background-repeat:no-repeat]"
                >
                  {HEADLINE_LINE_2[2]}
                </motion.span>
              </motion.span>
            </span>
          </motion.h2>

          <motion.p
            variants={fade}
            className="mx-auto mt-5 max-w-xl text-balance text-base leading-8 text-white/75 sm:text-lg"
          >
            اختر دورتك، تعلّم من خبرات معلمينا، واحتفل بكل خطوة تتقدمها.
          </motion.p>

          <motion.div variants={fade} className="mt-8">
            <button
              type="button"
              onClick={() => navigate("register")}
              className="group inline-flex h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-white px-7 text-base font-bold text-nuwa-deep shadow-[0_18px_40px_-14px_rgba(0,0,0,.55)] transition duration-200 hover:bg-[#f1f9f4] active:scale-[.98]"
            >
              ابدأ رحلتك
              <ArrowLeft
                size={18}
                strokeWidth={2.4}
                className="transition-transform duration-200 group-hover:-translate-x-1"
                aria-hidden="true"
              />
            </button>
          </motion.div>
        </div>

        {/* شريطان يتحركان أفقيًا باتجاهين متعاكسين مع السكرول */}
        <motion.div
          variants={fade}
          className="mt-12 flex flex-col gap-4 [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)] sm:mt-16"
        >
          <StatsStrip items={stats} x={xForward} reduce={reduce} />
          <StatsStrip items={statsReversed} x={xBackward} reduce={reduce} />
        </motion.div>
      </motion.div>
    </section>
  );
}
