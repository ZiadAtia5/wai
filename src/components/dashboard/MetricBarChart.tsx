import { useEffect, useId, useRef, useState } from "react";

import {
  animate,
  domAnimation,
  LazyMotion,
  m,
  useInView,
  useReducedMotion,
} from "framer-motion";

interface MetricBar {
  key: string;
  label: string;
  value: number;
}

interface MetricBarChartProps {
  title: string;
  description: string;
  metrics: MetricBar[];
  /** أعلى قيمة للمقياس. لو مش متحددة بياخد أكبر قيمة في البيانات */
  max?: number;
  /** لاحقة بتظهر بعد القيمة، زي % */
  unit?: string;
}

const MID = "var(--color-nuwa-base, #217a4f)";
const LIGHT = "var(--color-nuwa-bright, #5bbd8f)";
const DARK = "var(--color-nuwa-deep, #13432e)";
const HATCH_LINE = `color-mix(in srgb, ${MID} 70%, white)`;
const HATCHED = `repeating-linear-gradient(135deg, transparent 0 4px, ${HATCH_LINE} 4px 5.5px)`;

// نفس ترتيب ألوان الأعمدة في التصميم (null = عمود مخطط)
const TONES = [null, MID, LIGHT, DARK, null, null, null];

const toneAt = (index: number) => TONES[index % TONES.length];

// الأعمدة بتتقسم على عرض المساحة كلها. غيّر BAR_WIDTH عشان ترفّع أو تتخّن
const BAR_WIDTH = "min(65%, 68px)";
const MIN_COLUMN_WIDTH = 52;
const DONUT_SIZE = 240;
// بيصغر على الموبايل ويوصل 210px على الشاشات الكبيرة
const PLOT_HEIGHT = "clamp(150px, 42vw, 210px)";
const TOOLTIP_SPACE = 36;

// أقل ارتفاع عشان العمود الصغير يفضل شكله كبسولة
const MIN_PERCENT = 33;

const ARC = "M 160 90 A 70 70 0 0 0 20 90";

const CYCLE_MS = 2800;

const SMOOTH = { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const };

const CARD =
  "min-w-0 rounded-2xl border border-stroke bg-white p-3 shadow-nuwa sm:rounded-[24px] sm:p-5";

/** بيعدّ من الرقم القديم للجديد بدل ما يتغير فجأة */
function CountingNumber({
  value,
  suffix = "",
}: {
  value: number;
  suffix?: string;
}) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(reduceMotion ? value : 0);
  const current = useRef(shown);

  useEffect(() => {
    const controls = animate(current.current, value, {
      ...SMOOTH,
      duration: reduceMotion ? 0 : SMOOTH.duration,
      onUpdate: (next) => {
        current.current = next;
        setShown(next);
      },
    });

    return () => controls.stop();
  }, [value, reduceMotion]);

  const decimals = Number.isInteger(value) ? 0 : 1;

  return (
    <>
      {shown.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </>
  );
}

export default function MetricBarChart(props: MetricBarChartProps) {
  // الشارت بيتركّب بعد ما البيانات توصل، عشان مراقبة الـ scroll تشتغل صح
  return props.metrics.length ? <Chart {...props} /> : null;
}

function Chart({
  title,
  description,
  metrics,
  max,
  unit = "",
}: MetricBarChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  // كارت النسبة جنب الأعمدة على الشاشات الكبيرة وتحته على الموبايل، فالشارت بيبدأ لما
  // جزء واضح منه يبان، عشان الرقم اللي بيقراه المستخدم يكون هو النسبة الحقيقية مش صفر
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduceMotion = useReducedMotion();
  const patternId = `hatch-${useId().replace(/:/g, "")}`;

  const [index, setIndex] = useState(0);
  const [interacted, setInteracted] = useState(false);

  const show = Boolean(reduceMotion) || inView;
  const count = metrics.length;

  // بتلف لوحدها لحد ما المستخدم يختار عمود
  useEffect(() => {
    if (!inView || reduceMotion || interacted || count < 2) return;

    const timer = window.setInterval(
      () => setIndex((current) => (current + 1) % count),
      CYCLE_MS,
    );

    return () => window.clearInterval(timer);
  }, [inView, reduceMotion, interacted, count]);

  const slots = count;
  const activeIndex = index % count;
  const active = metrics[activeIndex];

  const scaleMax = max ?? Math.max(...metrics.map(({ value }) => value), 1);

  // بيبدأ من الحد الأدنى عشان الأعمدة الصغيرة يفضل الفرق بينها باين
  const percentOf = (value: number) =>
    MIN_PERCENT +
    Math.max(0, Math.min(1, value / scaleMax)) * (100 - MIN_PERCENT);

  // لو القيم أصلًا نسب بنعرضها زي ما هي، غير كده نصيب المؤشر من المجموع
  const isPercent = unit === "%";
  const total = metrics.reduce((sum, { value }) => sum + Math.max(value, 0), 0);
  const ratio = isPercent
    ? Math.max(0, Math.min(100, active.value))
    : total
      ? Math.round((Math.max(active.value, 0) / total) * 100)
      : 0;

  const transition = reduceMotion ? { duration: 0 } : SMOOTH;

  const select = (i: number) => {
    setIndex(i);
    setInteracted(true);
  };

  return (
    <LazyMotion features={domAnimation}>
      {/* الموبايل: الدايرة تحت الأعمدة. من md وطالع: جنب بعض 3/4 و 1/4 */}
      <div dir="rtl" ref={ref} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-4">
        <section className={`${CARD} md:col-span-3`} aria-label={title}>
          <h3 className="break-words text-base font-bold leading-7 text-ink sm:text-lg">
            {title}
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink-muted">{description}</p>

          <div className="overflow-x-auto pt-3">
            <div
              style={{
                position: "relative",
                width: "100%",
                minWidth: slots * MIN_COLUMN_WIDTH,
              }}
            >
              <ul style={{ display: "flex", alignItems: "flex-start" }}>
                {metrics.map(({ key, label, value }, i) => (
                  <li key={key} style={{ flex: "1 1 0", minWidth: 0 }}>
                    <button
                      type="button"
                      aria-label={`${label}: ${value}${unit}`}
                      aria-pressed={activeIndex === i}
                      onMouseEnter={() => select(i)}
                      onFocus={() => select(i)}
                      onClick={() => select(i)}
                      className="group flex w-full cursor-pointer flex-col items-center outline-none"
                      style={{ paddingTop: TOOLTIP_SPACE }}
                    >
                      <span
                        className="flex w-full items-end justify-center"
                        style={{ height: PLOT_HEIGHT }}
                      >
                        <m.span
                          className="block rounded-full transition-[filter] duration-500 group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-emerald-500 group-focus-visible:ring-offset-2"
                          style={{
                            width: BAR_WIDTH,
                            background: toneAt(i) ?? HATCHED,
                          }}
                          initial={reduceMotion ? false : { height: "0%" }}
                          animate={{
                            height: show ? `${percentOf(value)}%` : "0%",
                          }}
                          transition={{
                            duration: reduceMotion ? 0 : 1.2,
                            delay: reduceMotion ? 0 : 0.2 + i * 0.12,
                            ease: SMOOTH.ease,
                          }}
                        />
                      </span>
                      <span
                        title={label}
                        className={`mt-2 line-clamp-2 min-h-8 w-full break-words text-center text-[10px] leading-4 transition-colors duration-500 ${
                          activeIndex === i
                            ? "font-bold text-ink"
                            : "font-medium text-ink-muted"
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {/* رقم واحد بيتزحلق من عمود للتاني */}
              {show && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0"
                  style={{ top: TOOLTIP_SPACE, height: PLOT_HEIGHT }}
                >
                  <m.span
                    className="absolute flex flex-col items-center"
                    // -4 عشان النقطة تقعد على طرف العمود
                    style={{ width: `${100 / slots}%`, marginBottom: -4 }}
                    initial={{
                      opacity: 0,
                      right: `${(activeIndex / slots) * 100}%`,
                      bottom: "0%",
                    }}
                    animate={{
                      opacity: 1,
                      right: `${(activeIndex / slots) * 100}%`,
                      bottom: `${percentOf(active.value)}%`,
                    }}
                    transition={transition}
                  >
                    <span
                      dir="ltr"
                      className="whitespace-nowrap rounded-md border border-stroke bg-white px-2 py-0.5 text-xs font-bold tabular-nums text-emerald-900 shadow-sm"
                    >
                      <CountingNumber value={active.value} suffix={unit} />
                    </span>
                    <span className="h-1.5 w-px bg-emerald-900/30" />
                    <span className="size-2 rounded-full border-2 border-emerald-900 bg-white" />
                  </m.span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* كارت الدايرة */}
        <section className={`${CARD} flex flex-col`} aria-label="نسبة المؤشر">
          <h3 className="break-words text-base font-bold leading-7 text-ink sm:text-lg">
            نسبة المؤشر
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink-muted">
            {isPercent ? "نسبة الإنجاز" : "من مجموع المؤشرات"}
          </p>

          {/* بياخد باقي ارتفاع الكارت عشان الدايرة تبقى في النص */}
          <div className="flex flex-1 items-center justify-center py-3">
            <div
              style={{
                width: "100%",
                maxWidth: DONUT_SIZE,
                minWidth: 0,
                marginInline: "auto",
              }}
            >
              <div style={{ position: "relative" }}>
                <svg
                  viewBox="0 0 180 104"
                  width="100%"
                  style={{ display: "block", height: "auto" }}
                  aria-hidden="true"
                >
                  <defs>
                    <pattern
                      id={patternId}
                      width="6"
                      height="6"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(45)"
                    >
                      <rect width="2" height="6" style={{ fill: HATCH_LINE }} />
                    </pattern>
                  </defs>

                  <path
                    d={ARC}
                    fill="none"
                    stroke={`url(#${patternId})`}
                    strokeWidth="26"
                    strokeLinecap="round"
                  />

                  <m.path
                    d={ARC}
                    fill="none"
                    strokeWidth="26"
                    strokeLinecap="round"
                    pathLength={100}
                    style={{
                      stroke: toneAt(activeIndex) ?? MID,
                      transition: "stroke 0.6s ease",
                    }}
                    initial={
                      reduceMotion
                        ? false
                        : { strokeDasharray: "0 200", opacity: 0 }
                    }
                    animate={{
                      strokeDasharray: `${show ? ratio : 0} 200`,
                      opacity: show && ratio > 0 ? 1 : 0,
                    }}
                    transition={transition}
                  />
                </svg>

                <p
                  dir="ltr"
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: 0,
                    fontSize: "clamp(24px, 3vw, 32px)",
                  }}
                  className="text-center font-bold leading-none tabular-nums text-ink"
                >
                  <CountingNumber value={show ? ratio : 0} suffix="%" />
                </p>
              </div>

              <p className="mt-2 break-words text-center text-xs font-bold leading-5 text-nuwa-base sm:text-sm">
                {active.label}
              </p>
            </div>
          </div>
        </section>
      </div>
    </LazyMotion>
  );
}
