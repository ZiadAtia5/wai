import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  BookOpenCheck,
  ClipboardCheck,
  GraduationCap,
  TrendingUp,
} from "lucide-react";

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

const FEATURES = [
  {
    icon: GraduationCap,
    title: "معلمون متخصصون",
    sub: "خبرة تقرّب المعلومة",
  },
  {
    icon: BookOpenCheck,
    title: "دروس مرتبة",
    sub: "تعلّم خطوة بخطوة",
  },
  {
    icon: ClipboardCheck,
    title: "اختبارات دورية",
    sub: "تأكد من فهمك",
  },
  {
    icon: TrendingUp,
    title: "تابع تقدمك",
    sub: "اعرف أين وصلت",
  },
];

export default function FeaturesSection() {
  const reduce = !!useReducedMotion();

  const list: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.08 } },
  };

  const item: Variants = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, filter: "blur(8px)" },
    show: {
      opacity: 1,
      filter: "blur(0px)",
      transition: { duration: reduce ? 0 : 0.45, ease: EASE },
    },
  };

  return (
    <section
      dir="rtl"
      aria-label="مميزات المنصة"
      className="bg-[#f3faf6] py-16 sm:py-20"
    >
      <motion.ul
        variants={list}
        initial={reduce ? false : "hidden"}
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
        className="mx-auto grid max-w-6xl grid-cols-1 gap-x-8 gap-y-10 px-5 sm:grid-cols-2 lg:grid-cols-4"
      >
        {FEATURES.map(({ icon: Icon, title, sub }, i) => (
          <motion.li
            key={title}
            variants={item}
            className="flex items-start gap-4 border-t border-nuwa-deep/10 pt-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#e3f4ea] text-nuwa-base">
              <Icon size={20} strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-extrabold text-nuwa-deep">
                {title}
              </h3>
              <p className="mt-1 text-sm text-ink-muted">{sub}</p>
            </div>
            <span className="sr-only">{i + 1}</span>
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}
