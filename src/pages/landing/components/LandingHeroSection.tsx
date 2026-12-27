import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";

import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  Search,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import {
  motion,
  useReducedMotion,
  type TargetAndTransition,
  type Variants,
} from "framer-motion";
import { Skeleton } from "../../../components/Skeleton";

import { countLabel, nounForms, describedCount } from "../../../utils/format";
import { getAuthToken } from "../../../api/client";

import type { NavigateFn } from "../../../types";

import type { LandingCatalogSummary } from "../types";

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

const LEVELS = ["ابتدائي", "إعدادي", "ثانوي"];

const HEADLINE_LINE_1 = ["تعلّم.", "تطوّر."];
const HEADLINE_LINE_2 = ["وَعي", "يفتح", "لك"];

const QUICK_SUBJECTS = [
  {
    label: "رياضيات",
    glyph: "∑",
    cls: "bg-nuwa-deep text-[13px] text-[#7be0a4]",
  },
  {
    label: "علوم",
    glyph: "H₂O",
    cls: "bg-[#d6efe0] text-[10px] text-nuwa-deep",
  },
  { label: "لغة عربية", glyph: "ع", cls: "bg-nuwa-base text-sm text-white" },
  {
    label: "لغة إنجليزية",
    glyph: "Aa",
    cls: "bg-[#f5c04a] text-xs text-nuwa-deep",
  },
];

const AVATARS = [
  { l: "م", cls: "bg-[#7be0a4] text-nuwa-deep" },
  { l: "أ", cls: "bg-[#f5c04a] text-nuwa-deep" },
  { l: "س", cls: "bg-nuwa-base text-white" },
  { l: "ن", cls: "bg-[#d6efe0] text-nuwa-deep" },
];

/* ───────────────────────── بطاقات المميزات الجانبية ───────────────────────── */

type FeatureKind = "progress" | "steps" | "quiz" | "teachers";

const FEATURES: {
  kind: FeatureKind;
  icon: LucideIcon;
  title: string;
  sub: string;
  pos: string;
  dark?: boolean;
}[] = [
  {
    kind: "progress",
    icon: TrendingUp,
    title: "تابع تقدمك",
    sub: "اعرف أين وصلت",
    pos: "left-0 top-[176px] -rotate-3",
  },
  {
    kind: "steps",
    icon: BookOpen,
    title: "دروس مرتبة",
    sub: "تعلّم خطوة بخطوة",
    pos: "left-[28px] top-[380px] rotate-2",
  },
  {
    kind: "quiz",
    icon: ClipboardCheck,
    title: "اختبارات دورية",
    sub: "تأكد من فهمك",
    pos: "right-0 top-[176px] rotate-3",
  },
  {
    kind: "teachers",
    icon: GraduationCap,
    title: "معلمون متخصصون",
    sub: "خبرة تقرّب المعلومة",
    pos: "right-[28px] top-[380px] -rotate-2",
    dark: true,
  },
];

const BARS = [34, 48, 42, 62, 56, 80, 100];

function FeatureVisual({ kind }: { kind: FeatureKind }) {
  if (kind === "progress") {
    return (
      <div className="mt-3 flex h-10 items-end gap-1.5" aria-hidden="true">
        {BARS.map((h, i) => (
          <span
            key={i}
            className={`flex-1 rounded-md ${i === BARS.length - 1 ? "bg-nuwa-base" : "bg-[#cfe9d9]"}`}
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    );
  }

  if (kind === "steps") {
    return (
      <div className="mt-3.5 flex items-center" aria-hidden="true">
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-nuwa-base text-white">
          <Check size={13} strokeWidth={3} />
        </span>
        <span className="h-0.5 flex-1 bg-nuwa-base" />
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f5c04a] text-[11px] font-extrabold text-nuwa-deep ring-4 ring-[#f5c04a]/30">
          ٢
        </span>
        <span className="h-0.5 flex-1 bg-[#dcebe2]" />
        <span className="grid size-6 shrink-0 place-items-center rounded-full border-2 border-[#cfe3d6] text-[11px] font-extrabold text-ink-muted">
          ٣
        </span>
      </div>
    );
  }

  if (kind === "quiz") {
    return (
      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`h-2 flex-1 rounded-full ${i < 4 ? "bg-nuwa-base" : "bg-[#dcebe2]"}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-3 flex items-center" aria-hidden="true">
      {AVATARS.map((a, i) => (
        <span
          key={a.l}
          className={`grid size-7 place-items-center rounded-full border-[3px] border-nuwa-deep text-xs font-extrabold ${a.cls} ${i > 0 ? "-ms-2" : ""}`}
        >
          {a.l}
        </span>
      ))}
    </div>
  );
}

/* ───────────────────────── مروحة بطاقات الدورات ───────────────────────── */

type FanMode = "stack" | "fan3" | "fan5";

type CardCustom = { i: number; y: number; rotate: number };

type FanCard = {
  title: string;
  grade: string;
  glyph: string;
  teacher: string;
  initial: string;
  custom: CardCustom;
  modes: FanMode[];
  thumb: string;
  texture: string;
  glyphCls: string;
  pill: string;
  featured?: boolean;
};

const TEXTURE_LIGHT =
  "[background-image:repeating-radial-gradient(circle_at_15%_130%,rgba(255,255,255,.1)_0_2px,transparent_2px_22px)]";
const TEXTURE_DARK_START =
  "[background-image:repeating-radial-gradient(circle_at_15%_130%,rgba(10,51,33,.08)_0_2px,transparent_2px_22px)]";
const TEXTURE_DARK_END =
  "[background-image:repeating-radial-gradient(circle_at_85%_130%,rgba(10,51,33,.07)_0_2px,transparent_2px_22px)]";
const TEXTURE_MINT =
  "[background-image:repeating-radial-gradient(circle_at_15%_130%,rgba(123,224,164,.14)_0_2px,transparent_2px_22px)]";

// بطاقات تزيينية (aria-hidden) — بدّل النصوص بأي بيانات تحب.
const FAN_CARDS: FanCard[] = [
  {
    title: "اللغة الإنجليزية",
    grade: "أولى إعدادي",
    glyph: "Aa",
    teacher: "معلم متخصص",
    initial: "أ",
    custom: { i: 0, y: 46, rotate: 8 },
    modes: ["fan5"],
    thumb: "bg-[#f5c04a]",
    texture: TEXTURE_DARK_START,
    glyphCls: "text-[82px] leading-none text-nuwa-deep",
    pill: "bg-nuwa-deep/10 text-nuwa-deep",
  },
  {
    title: "اللغة العربية",
    grade: "ثانية ثانوي",
    glyph: "ع",
    teacher: "معلم متخصص",
    initial: "س",
    custom: { i: 1, y: 16, rotate: 4 },
    modes: ["stack", "fan3", "fan5"],
    thumb: "bg-nuwa-base",
    texture: TEXTURE_LIGHT,
    glyphCls: "text-[96px] leading-[1.2] text-white",
    pill: "bg-white/20 text-white",
  },
  {
    title: "الرياضيات",
    grade: "أولى ثانوي",
    glyph: "∑",
    teacher: "محمد حسن",
    initial: "م",
    custom: { i: 2, y: 0, rotate: 0 },
    modes: ["stack", "fan3", "fan5"],
    thumb: "bg-nuwa-deep",
    texture: TEXTURE_MINT,
    glyphCls: "text-[100px] leading-none text-[#7be0a4]",
    pill: "bg-white/15 text-white",
    featured: true,
  },
  {
    title: "العلوم",
    grade: "أولى إعدادي",
    glyph: "H₂O",
    teacher: "معلم متخصص",
    initial: "ن",
    custom: { i: 3, y: 16, rotate: -4 },
    modes: ["stack", "fan3", "fan5"],
    thumb: "bg-[#d6efe0]",
    texture: TEXTURE_DARK_END,
    glyphCls: "text-[60px] leading-none text-nuwa-deep",
    pill: "bg-nuwa-deep/10 text-nuwa-deep",
  },
  {
    title: "الفيزياء",
    grade: "ثالثة ثانوي",
    glyph: "F=ma",
    teacher: "معلم متخصص",
    initial: "أ",
    custom: { i: 4, y: 46, rotate: -8 },
    modes: ["fan5"],
    thumb: "bg-[#fbefc9]",
    texture: TEXTURE_DARK_END,
    glyphCls: "text-[48px] leading-none text-nuwa-deep [direction:ltr]",
    pill: "bg-nuwa-deep/10 text-nuwa-deep",
  },
];

// المروحة تُرسم بمقاس ثابت ثم تُكبَّر/تُصغَّر لتملأ عرض الشاشة
const FAN_BASE_H = 290;
const FAN_DESIGN_W: Record<FanMode, number> = {
  stack: 440,
  fan3: 730,
  fan5: 1220,
};
const FAN_OVERLAP: Record<FanMode, number> = {
  stack: -130,
  fan3: 12,
  fan5: 12,
};

function modeFor(width: number): FanMode {
  if (width < 640) return "stack";
  if (width < 1024) return "fan3";
  return "fan5";
}

function useFanLayout() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() =>
    typeof window === "undefined" ? 1280 : window.innerWidth,
  );

  useLayoutEffect(() => {
    const el = ref.current;

    if (!el) return;

    const update = () => setWidth(el.clientWidth);

    update();

    const observer = new ResizeObserver(update);

    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  const mode = modeFor(width);
  // الشاشات الكبيرة (5 بطاقات) بحجمها الأصلي بدون تكبير، والصغيرة تملأ العرض
  const maxScale = mode === "fan5" ? 1 : 1.3;
  const scale = Math.min(
    maxScale,
    Math.max(0.6, (width * 0.98) / FAN_DESIGN_W[mode]),
  );

  return { ref, mode, scale };
}

/* ───────────────────────── زرارين الانضمام ───────────────────────── */

const JOIN_OPTIONS = [
  {
    role: "student",
    title: "انضم كطالب",
    sub: "ابدأ رحلة التعلّم",
    icon: BookOpen,
    cls: "bg-nuwa-deep text-white ring-1 ring-white/10 shadow-[0_22px_40px_-18px_rgba(10,51,33,.7)] hover:shadow-[0_28px_46px_-18px_rgba(10,51,33,.8)]",
    iconCls: "bg-[#7be0a4] text-nuwa-deep",
    subCls: "text-[#bfe3cd]",
  },
  {
    role: "teacher",
    title: "انضم كمعلم",
    sub: "شارك خبرتك مع الطلاب",
    icon: GraduationCap,
    cls: "bg-white text-nuwa-deep ring-1 ring-[#f5c04a]/70 shadow-[0_22px_40px_-20px_rgba(10,51,33,.4)] hover:ring-2 hover:ring-[#f5c04a]",
    iconCls: "bg-[#f5c04a] text-nuwa-deep",
    subCls: "text-ink-muted",
  },
] as const;

/* ───────────────────────── القسم ───────────────────────── */

export default function LandingHeroSection({
  navigate,

  data,
  loading,
}: {
  navigate: NavigateFn;
  data?: LandingCatalogSummary;
  loading: boolean;
}) {
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");

  const reduce = !!useReducedMotion();

  const { ref: fanRef, mode, scale } = useFanLayout();

  const fanCards = FAN_CARDS.filter((c) => c.modes.includes(mode));
  const isStack = mode === "stack";

  // ترتيب الكروت في الموبيل من الشمال لليمين — اللي في النص هو اللي قدّام
  const [order, setOrder] = useState(["العلوم", "الرياضيات", "اللغة العربية"]);
  const [tapped, setTapped] = useState(false);

  function bringToFront(title: string) {
    if (order[1] === title) return;

    const next = [...order];
    next[next.indexOf(title)] = next[1];
    next[1] = title;

    setOrder(next);
    setTapped(true);
  }

  /* Variants */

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

  const rowStagger: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduce ? 0 : 0.05,
        delayChildren: reduce ? 0 : 0.04,
      },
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

  const cardVariants: Variants = {
    hidden: ({ i, y }: CardCustom): TargetAndTransition => ({
      opacity: 0,
      x: (i - 2) * 170,
      y: y + 70,
      rotate: 0,
      scale: 0.92,
      filter: "blur(10px)",
    }),
    show: ({ i, y, rotate }: CardCustom): TargetAndTransition => ({
      opacity: 1,
      x: 0,
      y,
      rotate,
      scale: 1,
      filter: "blur(0px)",
      transition: {
        type: "spring",
        stiffness: 105,
        damping: 17,
        mass: 0.9,
        delay: 0.1 + Math.abs(i - 2) * 0.09,
        opacity: { duration: 0.4 },
        filter: { duration: 0.5 },
      },
    }),
  };

  /* Actions */

  function goSearch(term: string) {
    navigate("public:courses", {
      search: term.trim(),
      ...(level ? { level } : {}),
    });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    goSearch(search);
  }

  return (
    <section className="relative isolate overflow-hidden bg-[#f3faf6]">
      {/* خلفية: شبكة تتلاشى + توهجان بحركة بطيئة */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(10,51,33,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(10,51,33,.05)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_70%_62%_at_50%_34%,#000_25%,transparent_75%)]"
      />
      <motion.div
        aria-hidden="true"
        animate={
          reduce ? undefined : { x: [0, 40, 0], opacity: [0.85, 1, 0.85] }
        }
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-[220px] left-1/2 -ml-[550px] h-[640px] w-[1100px] bg-[radial-gradient(closest-side,rgba(123,224,164,.38),rgba(123,224,164,0))]"
      />
      <motion.div
        aria-hidden="true"
        animate={reduce ? undefined : { x: [0, -36, 0], y: [0, 24, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -right-[120px] top-[200px] size-[520px] bg-[radial-gradient(closest-side,rgba(245,192,74,.2),rgba(245,192,74,0))]"
      />

      <motion.div
        variants={root}
        initial={reduce ? false : "hidden"}
        animate="show"
        className="relative"
      >
        <div className="relative mx-auto w-full min-w-0 max-w-[1240px] px-5 pt-32 text-center sm:px-8 sm:pt-36">
          {/* شارة أعلى العنوان */}
          <motion.div variants={fade}>
            <span className="relative inline-flex rounded-full bg-[linear-gradient(120deg,rgba(123,224,164,.95),rgba(20,104,63,.22)_48%,rgba(245,192,74,.85))] p-px shadow-[0_14px_30px_-14px_rgba(20,104,63,.55)]">
              <span className="relative inline-flex items-center gap-2.5 overflow-hidden rounded-full bg-white py-1.5 pe-5 ps-1.5 text-sm font-bold text-nuwa-deep">
                <span className="grid size-8 place-items-center rounded-full bg-nuwa-deep text-[#7be0a4] shadow-[inset_0_1px_0_rgba(255,255,255,.18)]">
                  <GraduationCap
                    size={16}
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                </span>
                <span>
                  تعلّم من{" "}
                  <span className="text-nuwa-base">معلمين متخصصين</span>
                </span>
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

          <motion.h1
            variants={headline}
            className="mt-[22px] min-w-0 break-words text-[clamp(2.6rem,5.4vw,4.875rem)] font-extrabold leading-[1.2] tracking-[-0.01em] text-nuwa-deep"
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
            <span className="block">
              {HEADLINE_LINE_2.map((w) => (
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
                  الطريق.
                </motion.span>
              </motion.span>
            </span>
          </motion.h1>

          <motion.p
            variants={fade}
            className="mx-auto mt-[18px] max-w-[600px] text-balance text-base leading-8 text-ink-muted sm:text-[19px] sm:leading-[1.8]"
          >
            دورات واضحة، محتوى مرتب، ومعلمون يرافقونك في كل خطوة من رحلتك
            التعليمية.
          </motion.p>

          {/* زرارين الانضمام */}
          <motion.div
            variants={fade}
            className="mx-auto mt-6 flex max-w-[320px] flex-col gap-2.5 px-1 sm:mt-7 sm:max-w-[540px] sm:gap-3 sm:px-0 sm:flex-row"
          >
            {!getAuthToken() && JOIN_OPTIONS.map(
              ({ role, title, sub, icon: Icon, cls, iconCls, subCls }) => (
                <motion.button
                  key={role}
                  type="button"
                  whileTap={reduce || role === "teacher" ? undefined : { scale: 0.97 }}
                  onClick={() =>
                    navigate(role === "teacher" ? "teacher:application" : "register")
                  }
                  className={`group flex flex-1 items-center gap-2.5 rounded-[18px] p-2 text-start transition-shadow duration-300 sm:gap-3 sm:rounded-[22px] sm:p-2.5 ${cls}`}
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl sm:size-12 sm:rounded-2xl ${iconCls}`}
                  >
                    <Icon size={20} className="sm:hidden" strokeWidth={2.2} aria-hidden="true" />
                    <Icon size={22} className="hidden sm:block" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-extrabold leading-5 sm:text-[17px] sm:leading-6">
                      {title}
                    </span>
                    <span className={`block text-xs leading-5 ${subCls}`}>
                      {sub}
                    </span>
                  </span>
                  <ArrowLeft
                    size={18}
                    strokeWidth={2.4}
                    className="me-1 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-1 sm:me-2 sm:h-[18px] sm:w-[18px]"
                    aria-hidden="true"
                  />
                </motion.button>
              ),
            )}
          </motion.div>

          <motion.form
            variants={fade}
            onSubmit={submitSearch}
            className="mx-auto mt-5 flex min-w-0 max-w-[720px] items-center gap-1.5 rounded-3xl border border-nuwa-deep/10 bg-white p-2 shadow-[0_30px_60px_-22px_rgba(10,51,33,.3)] transition-[border-color,box-shadow] duration-300 focus-within:border-nuwa-base focus-within:shadow-[0_30px_60px_-22px_rgba(10,51,33,.3),0_0_0_4px_rgba(20,104,63,.12)]"
          >
            <Search
              className="mx-3 shrink-0 text-ink-muted sm:mx-3.5"
              size={22}
              aria-hidden="true"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="ابحث عن دورة"
              placeholder="عن أي موضوع تحب أن تتعلّم؟"
              className="search-focus-input h-12 min-w-0 flex-1 bg-transparent text-base text-nuwa-deep outline-none placeholder:text-ink-muted/75 sm:text-[17px]"
            />

            <div className="relative hidden shrink-0 border-s border-[#e1eee6] sm:block">
              <select
                value={level}
                onChange={(event) => setLevel(event.target.value)}
                aria-label="المرحلة الدراسية"
                className="h-12 cursor-pointer appearance-none bg-transparent pe-9 ps-4 text-sm font-semibold text-ink-muted outline-none"
              >
                <option value="">جميع المراحل</option>
                {LEVELS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                strokeWidth={2.4}
                className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
            </div>

            <button
              type="submit"
              className="group inline-flex h-[52px] shrink-0 items-center gap-2.5 rounded-2xl bg-nuwa-base px-5 text-base font-bold text-white shadow-[0_12px_22px_-10px_rgba(20,104,63,.8)] transition duration-200 hover:bg-nuwa-deep active:scale-[.98] sm:px-6"
            >
              ابحث
              <ArrowLeft
                size={18}
                strokeWidth={2.4}
                className="transition-transform duration-200 group-hover:-translate-x-1"
                aria-hidden="true"
              />
            </button>
          </motion.form>

          <motion.div
            variants={rowStagger}
            className="mt-[18px] flex flex-wrap items-center justify-center gap-2 text-sm text-ink-muted"
          >
            <motion.span variants={fade} className="me-1">
              تصفح سريعًا:
            </motion.span>
            {QUICK_SUBJECTS.map((item) => (
              <motion.button
                key={item.label}
                variants={fade}
                whileTap={reduce ? undefined : { scale: 0.96 }}
                type="button"
                onClick={() => goSearch(item.label)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#d4e8dc] bg-white pe-4 ps-2 font-semibold text-nuwa-deep transition-colors duration-200 hover:border-nuwa-base hover:bg-[#f1f9f4]"
              >
                <span
                  className={`grid size-[26px] place-items-center rounded-full font-extrabold ${item.cls}`}
                  aria-hidden="true"
                >
                  {item.glyph}
                </span>
                {item.label}
              </motion.button>
            ))}
          </motion.div>

          {/* الأفاتارات + العدّادات — الـ skeleton شريط واحد بنفس مقاس النص */}
          <motion.div
            variants={rowStagger}
            className="mt-[22px] flex flex-wrap items-center justify-center gap-3.5 text-sm text-ink-muted"
          >
            <motion.span
              variants={rowStagger}
              className="flex items-center"
              aria-hidden="true"
            >
              {AVATARS.map((a, i) => (
                <motion.span
                  key={a.l}
                  variants={fade}
                  className={`grid size-[34px] place-items-center rounded-full border-[3px] border-[#f3faf6] text-sm font-extrabold ${a.cls} ${i > 0 ? "-ms-2.5" : ""}`}
                >
                  {a.l}
                </motion.span>
              ))}
            </motion.span>

            <motion.span
              variants={fade}
              className="inline-flex min-h-[22px] items-center"
              aria-busy={loading}
            >
              {loading ? (
                <Skeleton className="h-[18px] w-[200px] max-w-full rounded-full" />
              ) : (
                <motion.span
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                  className="inline-flex flex-wrap items-center justify-center gap-x-1.5"
                >
                  {data ? (
                    <>
                      <b className="font-bold text-nuwa-deep">
                        {countLabel(data.teacherCount, nounForms.teacher)}
                      </b>
                      <span aria-hidden="true">·</span>
                      {describedCount(data.courseCount, nounForms.course, {
                        one: "تعليمية",
                        two: "تعليميتان",
                        few: "تعليمية",
                        many: "تعليمية",
                      })}
                    </>
                  ) : (
                    <>
                      <b className="font-bold text-nuwa-deep">معلمون متخصصون</b>
                      <span aria-hidden="true">·</span>
                      دورات متنوعة
                    </>
                  )}
                </motion.span>
              )}
            </motion.span>
          </motion.div>

          {/* بطاقات المميزات الجانبية — من xl فقط */}
          <div className="pointer-events-none absolute inset-x-5 top-0 hidden h-full sm:inset-x-8 xl:block">
            {FEATURES.map((f, idx) => {
              const Icon = f.icon;

              return (
                <div
                  key={f.title}
                  className={`absolute w-[232px] scale-[.82] ${
                    f.pos.startsWith("right")
                      ? "origin-top-right"
                      : "origin-top-left"
                  } ${f.pos}`}
                >
                  <motion.div variants={fade}>
                    <motion.div
                      animate={reduce ? undefined : { y: [0, -7, 0] }}
                      transition={{
                        duration: 5 + idx * 0.7,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: 1 + idx * 0.4,
                      }}
                      className={`rounded-[22px] p-3.5 text-start ${
                        f.dark
                          ? "bg-nuwa-deep text-white ring-1 ring-white/10 shadow-[0_24px_48px_-18px_rgba(10,51,33,.65)]"
                          : "bg-white ring-1 ring-nuwa-deep/5 shadow-[0_22px_44px_-18px_rgba(10,51,33,.28),inset_0_1px_0_#fff]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[15px] font-extrabold leading-6">
                            {f.title}
                          </div>
                          <div
                            className={`text-xs leading-5 ${f.dark ? "text-[#bfe3cd]" : "text-ink-muted"}`}
                          >
                            {f.sub}
                          </div>
                        </div>
                        <span
                          className={`grid size-7 shrink-0 place-items-center rounded-full ${
                            f.dark
                              ? "bg-[#7be0a4] text-nuwa-deep"
                              : "bg-[#e3f4ea] text-nuwa-base"
                          }`}
                        >
                          <Icon
                            size={14}
                            strokeWidth={2.4}
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      <FeatureVisual kind={f.kind} />
                    </motion.div>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>

        {/* مروحة بطاقات الدورات — تُكبَّر/تُصغَّر لتملأ عرض الشاشة وبدون قص جانبي */}
        <div
          ref={fanRef}
          // في الموبيل الكروت بتتداس، فلازم تفضل ظاهرة لقارئ الشاشة
          aria-hidden={isStack ? undefined : true}
          className="relative mt-9 select-none overflow-hidden"
          style={{ height: FAN_BASE_H * scale }}
        >
          <div
            className="absolute left-1/2 top-0 flex items-start justify-center pt-9"
            style={{
              width: FAN_DESIGN_W[mode],
              height: FAN_BASE_H,
              marginLeft: -FAN_DESIGN_W[mode] / 2,
              transform: `scale(${scale})`,
              transformOrigin: "top center",
            }}
          >
            {fanCards.map((c, idx) => {
              // مكان الكارت بالنسبة للنص: -1 شمال، 0 قدّام، 1 يمين
              const rel = order.indexOf(c.title) - 1;
              const front = isStack ? rel === 0 : !!c.featured;

              return (
                <motion.div
                  // المفتاح بيتغير مع المقاس عشان الأنيميشن يبدأ صح
                  key={`${isStack ? "s" : "f"}-${c.title}`}
                  {...(isStack
                    ? {
                        initial: reduce
                          ? false
                          : { opacity: 0, x: 0, y: 70, rotate: 0, scale: 0.9 },
                        animate: {
                          opacity: 1,
                          x: rel * 104,
                          // الكارت المختار بيرتفع لفوق وبعدين يستقر
                          y: front
                            ? tapped && !reduce
                              ? [null, -22, 0]
                              : 0
                            : 20,
                          rotate: rel * 5,
                          scale: front ? 1 : 0.86,
                        },
                        transition: {
                          duration: reduce ? 0 : 0.5,
                          ease: EASE,
                        },
                        role: "button",
                        tabIndex: 0,
                        "aria-pressed": front,
                        "aria-label": c.title,
                        onClick: () => bringToFront(c.title),
                        onKeyDown: (e: KeyboardEvent) => {
                          if (e.key !== "Enter" && e.key !== " ") return;
                          e.preventDefault();
                          bringToFront(c.title);
                        },
                      }
                    : {
                        custom: c.custom,
                        variants: cardVariants,
                        whileHover: reduce
                          ? undefined
                          : {
                              y: c.custom.y - 14,
                              rotate: c.custom.rotate * 0.5,
                              transition: {
                                type: "spring" as const,
                                stiffness: 260,
                                damping: 20,
                              },
                            },
                      })}
                  style={
                    isStack
                      ? {
                          position: "absolute",
                          top: 36,
                          left: "50%",
                          marginLeft: -118,
                          zIndex: front ? 10 : 1,
                          cursor: "pointer",
                          WebkitTapHighlightColor: "transparent",
                        }
                      : {
                          transformOrigin: "50% 130%",
                          marginInlineStart: idx === 0 ? 0 : FAN_OVERLAP[mode],
                        }
                  }
                  className={`group shrink-0 ${isStack ? "" : "relative"} ${
                    !isStack && c.featured ? "z-10" : ""
                  } ${isStack || c.featured ? "w-[236px]" : "w-[208px]"}`}
                >
                  <motion.div
                    animate={reduce ? undefined : { y: [0, -6, 0] }}
                    transition={{
                      duration: 5.5 + c.custom.i * 0.5,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: 1.4 + c.custom.i * 0.3,
                    }}
                    className={`border border-nuwa-deep/5 bg-white p-2.5 text-start transition-shadow duration-300 ${
                      front
                        ? "rounded-[28px] shadow-[0_34px_60px_-18px_rgba(10,51,33,.42)] group-hover:shadow-[0_40px_70px_-16px_rgba(10,51,33,.5)]"
                        : "rounded-[26px] shadow-[0_24px_44px_-16px_rgba(10,51,33,.3)] group-hover:shadow-[0_32px_54px_-16px_rgba(10,51,33,.4)]"
                    }`}
                  >
                    <div
                      className={`relative overflow-hidden ${
                        front
                          ? "h-[150px] rounded-[20px]"
                          : "h-[140px] rounded-[18px]"
                      } ${c.thumb}`}
                    >
                      <div className={`absolute inset-0 ${c.texture}`} />
                      <div
                        className={`absolute inset-0 grid place-items-center font-extrabold ${c.glyphCls}`}
                      >
                        {c.glyph}
                      </div>
                      <span
                        className={`absolute start-2.5 top-2.5 rounded-full px-3 py-[3px] text-xs font-bold ${c.pill}`}
                      >
                        {c.grade}
                      </span>
                      {front && !reduce && (
                        <motion.span
                          className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                          style={{ skewX: -12 }}
                          initial={{ x: "-120%" }}
                          animate={{ x: ["-120%", "320%"] }}
                          transition={{
                            duration: 1.4,
                            ease: "easeInOut",
                            repeat: Infinity,
                            repeatDelay: 5,
                            delay: 1.8,
                          }}
                        />
                      )}
                    </div>

                    <div
                      className={`mx-1.5 mt-3.5 font-extrabold text-nuwa-deep ${front ? "text-[19px]" : "text-lg"}`}
                    >
                      {c.title}
                    </div>

                    <div className="mx-1.5 mt-2 flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2 text-[13px] text-ink-muted">
                        <span className="grid size-[26px] shrink-0 place-items-center rounded-full bg-[#d6efe0] text-xs font-extrabold text-nuwa-base">
                          {c.initial}
                        </span>
                        <span className="truncate">{c.teacher}</span>
                      </div>
                      <span
                        className={`grid size-[30px] shrink-0 place-items-center rounded-full ${
                          front
                            ? "bg-nuwa-base text-white"
                            : "bg-[#eaf6ef] text-nuwa-base"
                        }`}
                      >
                        <ArrowLeft
                          size={14}
                          strokeWidth={2.6}
                          className="transition-transform duration-200 group-hover:-translate-x-0.5"
                        />
                      </span>
                    </div>

                    <div className="mx-1.5 mt-3 flex gap-1.5 border-t border-[#e6f0ea] pt-3">
                      <span className="rounded-full bg-[#f1f9f4] px-2.5 py-[3px] text-xs text-ink-muted">
                        دروس مرتبة
                      </span>
                      <span className="rounded-full bg-[#f1f9f4] px-2.5 py-[3px] text-xs text-ink-muted">
                        اختبارات دورية
                      </span>
                    </div>
                  </motion.div>
                </motion.div>
              );
            })}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[110px] bg-gradient-to-t from-[#f3faf6] from-10% to-[#f3faf6]/0" />
        </div>
      </motion.div>
    </section>
  );
}
