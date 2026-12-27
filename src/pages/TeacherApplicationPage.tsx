import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleUserRound,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Layers,
  Laptop,
  LoaderCircle,
  Pencil,
  ShieldCheck,
  Upload,
  UserRound,
  BookOpen,
  X,
} from "lucide-react";
import { authApi } from "../api/endpoints";
import { ApiError } from "../api/client";
import { useDialogFocus } from "../hooks/useDialogFocus";

const EASE: [number, number, number, number] = [0.2, 0.7, 0.2, 1];

type Application = {
  fullName: string;
  email: string;
  phone: string;
  image: string;
  governorate: string;
  bio: string;
  specialization: string;
  experienceYears: string;
  experience: string;
  subjects: string;
  stages: string[];
  grades: string;
  teachingMethod: string;
};

const empty: Application = {
  fullName: "",
  email: "",
  phone: "",
  image: "",
  governorate: "",
  bio: "",
  specialization: "",
  experienceYears: "",
  experience: "",
  subjects: "",
  stages: [],
  grades: "",
  teachingMethod: "",
};

const DRAFT_KEY = "wai.teacherApplicationDraft";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const steps = [
  "البيانات الشخصية",
  "التخصص والخبرات",
  "المعلومات التعليمية",
  "مراجعة وإرسال",
];

const GOVERNORATES = [
  "القاهرة",
  "الجيزة",
  "الإسكندرية",
  "الدقهلية",
  "البحر الأحمر",
  "البحيرة",
  "الفيوم",
  "الغربية",
  "الإسماعيلية",
  "المنوفية",
  "المنيا",
  "القليوبية",
  "الأقصر",
  "أسوان",
  "أسيوط",
  "بني سويف",
  "بورسعيد",
  "دمياط",
  "الشرقية",
  "جنوب سيناء",
  "كفر الشيخ",
  "مطروح",
  "قنا",
  "شمال سيناء",
  "سوهاج",
  "السويس",
  "الوادي الجديد",
];

const STAGES = ["ابتدائي", "إعدادي", "ثانوي", "جامعي"];
const METHODS = ["عن بُعد", "حضوري", "عن بُعد وحضوري"];

type ReviewField = readonly [
  label: string,
  key: keyof Application,
  wide?: boolean,
];

const REVIEW_GROUPS: readonly {
  step: number;
  fields: readonly ReviewField[];
}[] = [
  {
    step: 0,
    fields: [
      ["الاسم بالكامل", "fullName"],
      ["البريد الإلكتروني", "email"],
      ["رقم الهاتف", "phone"],
      ["المحافظة", "governorate"],
      ["نبذة تعريفية", "bio", true],
    ],
  },
  {
    step: 1,
    fields: [
      ["التخصص", "specialization"],
      ["سنوات الخبرة", "experienceYears"],
      ["الخبرات السابقة", "experience", true],
    ],
  },
  {
    step: 2,
    fields: [
      ["المواد التي تدرسها", "subjects"],
      ["المراحل التعليمية", "stages"],
      ["الصفوف الدراسية", "grades"],
      ["طريقة التدريس", "teachingMethod"],
    ],
  },
];

function message(cause: unknown) {
  return cause instanceof ApiError
    ? cause.message
    : "تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.";
}

/** The API reports the status of an application as a word; the applicant reads it in Arabic. */
const applicationStatusLabels: Record<string, string> = {
  pending: "بانتظار المراجعة",
  under_review: "قيد المراجعة",
  changes_requested: "مطلوب استكمال بيانات",
  approved: "تمت الموافقة",
  rejected: "مرفوض",
};

function applicationStatusText(status: unknown) {
  const word = String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");

  return applicationStatusLabels[word] ?? "غير محدد";
}

/* ───────── أنماط مشتركة ───────── */

const inputCls =
  "w-full rounded-xl border border-nuwa-deep/15 bg-[#f7fcf9] px-4 py-3 text-sm text-nuwa-deep outline-none transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-ink-muted/70 hover:border-nuwa-deep/30 focus:border-nuwa-base focus:bg-white focus:ring-4 focus:ring-nuwa-base/10";

const primaryBtn =
  "group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-nuwa-base px-6 text-sm font-bold text-white shadow-[0_12px_22px_-10px_rgba(20,104,63,.8)] transition duration-200 hover:bg-nuwa-deep active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60";

const secondaryBtn =
  "group inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-nuwa-deep/15 bg-white px-5 text-sm font-bold text-nuwa-deep transition duration-200 hover:border-nuwa-base active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40";

type IconType = ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

/** بطاقة قسم: تقسّم الخطوة إلى مجموعات واضحة. */
function Card({
  icon: Icon,
  title,
  note,
  children,
}: {
  icon: IconType;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-nuwa-deep/10 bg-white shadow-[0_8px_20px_-14px_rgba(10,51,33,.25)]">
      <header className="flex items-center gap-3 border-b border-nuwa-deep/10 bg-[#f7fcf9] px-5 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#e3f4ea] text-nuwa-base">
          <Icon size={17} strokeWidth={2.2} aria-hidden="true" />
        </span>
        <h3 className="text-sm font-extrabold text-nuwa-deep">{title}</h3>
        {note && (
          <span className="ms-auto rounded-full bg-[#e3f4ea] px-2.5 py-0.5 text-[11px] font-semibold text-nuwa-base">
            {note}
          </span>
        )}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={`grid gap-2 text-sm font-bold text-nuwa-deep ${className}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span>{label}</span>
        {hint}
      </span>
      {children}
    </label>
  );
}

function SelectBox({
  value,
  onChange,
  placeholder,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  options: string[];
}) {
  return (
    <span className="relative block">
      <select
        className={`${inputCls} cursor-pointer appearance-none pe-11 ${value ? "" : "text-ink-muted"}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={2.4}
        aria-hidden="true"
        className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-ink-muted"
      />
    </span>
  );
}

/* ───────── النافذة ───────── */

type Props = {
  /** تظهر النافذة فوق المحتوى عندما تكون true (الافتراضي true). */
  open?: boolean;
  /** تُستدعى عند الإغلاق (زر X، الخلفية، Escape). */
  onClose?: () => void;
};

export default function TeacherApplicationPage({
  open = true,
  onClose,
}: Props) {
  const reduce = !!useReducedMotion();
  const instantOnMobile =
    typeof window !== "undefined" &&
    window.matchMedia("(max-width: 639px)").matches;
  const titleId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = () => {
    if (onClose) onClose();
    else window.history.back();
  };

  const [form, setForm] = useState<Application>(() => {
    try {
      return {
        ...empty,
        ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}"),
      };
    } catch {
      return empty;
    }
  });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [statusEmail, setStatusEmail] = useState("");
  const [status, setStatus] = useState<Record<string, unknown> | null>(null);

  /* قفل تمرير الصفحة الخلفية + Escape + تركيز داخل اللوحة */
  useDialogFocus(panelRef, open, close);

  /* العودة لأعلى عند تغيير الخطوة */
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [step, submitted]);

  const update = (key: keyof Application, value: string | string[]) =>
    setForm((current) => {
      const next = { ...current, [key]: value };
      try {
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      } catch {
        /* التخزين غير متاح */
      }
      return next;
    });

  const progress = useMemo(() => Math.round((step / 3) * 100), [step]);

  const validate = () => {
    if (
      step === 0 &&
      (!form.fullName.trim() ||
        !EMAIL_RE.test(form.email) ||
        !form.phone.trim() ||
        !form.governorate ||
        form.bio.trim().length < 20)
    )
      return "أكمل البيانات المطلوبة، واكتب نبذة من 20 حرفًا على الأقل.";
    if (
      step === 1 &&
      (!form.specialization.trim() || form.experienceYears === "")
    )
      return "حدد التخصص وعدد سنوات الخبرة.";
    if (
      step === 2 &&
      (!form.subjects.trim() ||
        !form.stages.length ||
        !form.grades.trim() ||
        !form.teachingMethod)
    )
      return "أكمل المواد والمراحل والصفوف وطريقة التدريس.";
    return "";
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await authApi.submitTeacherApplication({
        ...form,
        experienceYears: Number(form.experienceYears),
      });
      setSubmitted(true);
      sessionStorage.removeItem(DRAFT_KEY);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  };

  const lookup = async () => {
    if (!EMAIL_RE.test(statusEmail)) {
      setError("أدخل بريدًا إلكترونيًا صحيحًا.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus(null);
    try {
      const result = await authApi.teacherApplicationStatus(statusEmail);
      setStatus(
        ((result as Record<string, unknown>)?.data as Record<
          string,
          unknown
        >) ?? (result as Record<string, unknown>),
      );
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    const issue = validate();
    if (issue) {
      setError(issue);
      return;
    }
    setError("");
    setStep((s) => s + 1);
  };

  const onImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.size > 4 * 1024 * 1024) {
      setError("يجب ألا يتجاوز حجم الصورة 4 ميجابايت.");
      e.target.value = "";
      return;
    }
    if (file) {
      const reader = new FileReader();
      reader.onload = () => update("image", String(reader.result));
      reader.readAsDataURL(file);
    }
  };

  const stepFade: Variants = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, filter: "blur(8px)" },
    show: {
      opacity: 1,
      filter: "blur(0px)",
      transition: { duration: reduce ? 0 : 0.3, ease: EASE },
    },
    exit: reduce
      ? { opacity: 1 }
      : { opacity: 0, filter: "blur(6px)", transition: { duration: 0.2 } },
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center p-0 sm:p-6">
          {/* الخلفية */}
          <motion.div
            aria-hidden="true"
            data-dialog-backdrop="true"
            onClick={close}
            initial={reduce || instantOnMobile ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: reduce || instantOnMobile ? 0 : 0.08, ease: "easeOut" }}
            className="absolute inset-0 bg-nuwa-deep/40"
          />

          {/* اللوحة */}
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            dir="rtl"
            initial={reduce || instantOnMobile ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 4 }}
            transition={{ duration: reduce || instantOnMobile ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="relative flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col overflow-hidden rounded-none bg-white text-nuwa-deep shadow-[0_40px_80px_-24px_rgba(10,51,33,.55)] outline-none sm:h-auto sm:max-h-[94dvh] sm:max-w-4xl sm:rounded-[28px]"
          >
            {/* ── الرأس (غامق) ── */}
            <header className="relative isolate shrink-0 overflow-hidden bg-nuwa-deep px-4 pb-2 pt-2 text-white sm:px-8 sm:pb-5 sm:pt-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(255,255,255,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:radial-gradient(ellipse_80%_90%_at_80%_0%,#000_20%,transparent_75%)]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-20 -top-24 size-72 bg-[radial-gradient(closest-side,rgba(52,199,120,.3),rgba(52,199,120,0))]"
              />

              <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-[#7be0a4] ring-1 ring-white/15 sm:size-12 sm:rounded-2xl">
                    <GraduationCap size={19} className="sm:hidden" aria-hidden="true" />
                    <GraduationCap size={22} className="hidden sm:block" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#7be0a4]">
                      طلب انضمام جديد
                    </p>
                    <h2
                      id={titleId}
                      className="mt-0.5 text-lg font-extrabold sm:text-2xl"
                    >
                      انضم إلى فريق المعلمين
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="إغلاق"
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/80 transition-colors hover:bg-white/20 hover:text-white sm:size-10"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              {!submitted && (
                <div className="relative mt-2 sm:mt-5">
                  <div className="mb-2 flex justify-between text-[11px] font-semibold text-white/70 sm:mb-4 sm:text-xs">
                    <span>الخطوة {step + 1} من 4</span>
                    <span className="tabular-nums text-[#7be0a4]">
                      {progress}%
                    </span>
                  </div>

                  <div className="relative">
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-[12.5%] top-4 h-0.5 bg-white/15"
                    >
                      <motion.div
                        initial={false}
                        animate={{ width: `${(step / 3) * 100}%` }}
                        transition={{ duration: reduce ? 0 : 0.5, ease: EASE }}
                        className="absolute inset-y-0 right-0 bg-[#7be0a4]"
                      />
                    </div>
                    <ol className="relative grid grid-cols-4 gap-2">
                      {steps.map((name, i) => (
                        <li key={name} className="min-w-0">
                          <button
                            type="button"
                            disabled={i >= step}
                            onClick={() => i < step && setStep(i)}
                            aria-current={i === step ? "step" : undefined}
                            className={`w-full min-w-0 text-center text-[11px] font-semibold transition-colors sm:text-xs ${
                              i === step
                                ? "text-white"
                                : i < step
                                  ? "cursor-pointer text-[#7be0a4]"
                                  : "cursor-default text-white/45"
                            }`}
                          >
                            <span
                              className={`mx-auto mb-2 grid size-8 place-items-center rounded-full text-sm font-bold transition-all duration-300 ${
                                i < step
                                  ? "bg-[#7be0a4] text-nuwa-deep"
                                  : i === step
                                    ? "bg-white text-nuwa-deep ring-4 ring-white/20"
                                    : "border border-white/25 bg-nuwa-deep text-white/50"
                              }`}
                            >
                              {i < step ? (
                                <Check size={15} strokeWidth={3} />
                              ) : (
                                i + 1
                              )}
                            </span>
                            <span className="hidden sm:block">{name}</span>
                          </button>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-1 text-center text-sm font-bold sm:hidden">
                      {steps[step]}
                    </p>
                  </div>
                </div>
              )}
            </header>

            {/* ── المحتوى (تمرير داخلي) ── */}
            <div
              ref={bodyRef}
              className="min-h-0 flex-1 overflow-y-auto bg-[#eaf4ee] px-3 py-4 sm:px-8 sm:py-6"
            >
              {submitted ? (
                <div className="mx-auto max-w-md rounded-2xl border border-nuwa-deep/10 bg-white px-6 py-10 text-center shadow-[0_8px_20px_-14px_rgba(10,51,33,.25)]">
                  <span className="mx-auto grid size-20 place-items-center rounded-full bg-[#e3f4ea] ring-8 ring-[#e3f4ea]/50">
                    <CheckCircle2
                      className="text-nuwa-base"
                      size={40}
                      aria-hidden="true"
                    />
                  </span>
                  <h3 className="mt-6 text-2xl font-extrabold">
                    تم استلام طلبك
                  </h3>
                  <p className="mt-3 leading-8 text-ink-muted">
                    طلبك الآن قيد المراجعة. احتفظ ببريدك الإلكتروني لمتابعة
                    الحالة. لن يتم تفعيل صلاحيات المعلم إلا بعد موافقة الإدارة.
                  </p>
                  <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={close}
                      className={primaryBtn}
                    >
                      إغلاق
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setStep(0);
                        setForm(empty);
                      }}
                      className={secondaryBtn}
                    >
                      تقديم طلب آخر
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4">
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
                    >
                      <X
                        size={17}
                        className="mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      {error}
                    </div>
                  )}

                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={step}
                      variants={stepFade}
                      initial="hidden"
                      animate="show"
                      exit="exit"
                      className="grid gap-4"
                    >
                      {step === 0 && (
                        <>
                          <Card
                            icon={CircleUserRound}
                            title="الصورة الشخصية"
                            note="اختياري"
                          >
                            <div className="flex flex-wrap items-center gap-4">
                              <span className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#e3f4ea] text-nuwa-base ring-1 ring-nuwa-deep/10">
                                {form.image ? (
                                  <img
                                    src={form.image}
                                    alt="الصورة الشخصية"
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  <CircleUserRound
                                    size={34}
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                              <div className="flex flex-1 flex-col gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-nuwa-deep/15 bg-white px-4 text-xs font-bold text-nuwa-deep transition-colors focus-within:ring-4 focus-within:ring-nuwa-base/10 hover:border-nuwa-base">
                                    <Upload size={15} aria-hidden="true" />
                                    {form.image ? "تغيير الصورة" : "رفع صورة"}
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="sr-only"
                                      onChange={onImage}
                                    />
                                  </label>
                                  {form.image && (
                                    <button
                                      type="button"
                                      onClick={() => update("image", "")}
                                      className="inline-flex h-10 items-center rounded-xl px-3 text-xs font-bold text-ink-muted transition-colors hover:text-nuwa-deep"
                                    >
                                      إزالة
                                    </button>
                                  )}
                                </div>
                                <span className="text-xs text-ink-muted">
                                  JPG أو PNG — حتى 4MB
                                </span>
                              </div>
                            </div>
                          </Card>

                          <Card icon={UserRound} title="البيانات الأساسية">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="الاسم بالكامل">
                                <input
                                  className={inputCls}
                                  value={form.fullName}
                                  onChange={(e) =>
                                    update("fullName", e.target.value)
                                  }
                                  autoComplete="name"
                                />
                              </Field>
                              <Field label="البريد الإلكتروني">
                                <input
                                  type="email"
                                  className={inputCls}
                                  value={form.email}
                                  onChange={(e) =>
                                    update("email", e.target.value)
                                  }
                                  autoComplete="email"
                                />
                              </Field>
                              <Field label="رقم الهاتف">
                                <input
                                  type="tel"
                                  className={inputCls}
                                  value={form.phone}
                                  onChange={(e) =>
                                    update("phone", e.target.value)
                                  }
                                  autoComplete="tel"
                                />
                              </Field>
                              <Field label="المحافظة">
                                <SelectBox
                                  value={form.governorate}
                                  onChange={(v) => update("governorate", v)}
                                  placeholder="اختر المحافظة"
                                  options={GOVERNORATES}
                                />
                              </Field>
                            </div>
                          </Card>

                          <Card icon={FileText} title="نبذة عنك">
                            <Field
                              label="نبذة تعريفية قصيرة"
                              hint={
                                <span
                                  className={`text-xs font-semibold tabular-nums ${
                                    form.bio.trim().length >= 20
                                      ? "text-nuwa-base"
                                      : "text-ink-muted"
                                  }`}
                                >
                                  {form.bio.length}/400
                                </span>
                              }
                            >
                              <textarea
                                className={`${inputCls} min-h-28 resize-y`}
                                maxLength={400}
                                value={form.bio}
                                onChange={(e) => update("bio", e.target.value)}
                                placeholder="عرّفنا بنفسك وخبرتك وشغفك بالتدريس (20 حرفًا على الأقل)"
                              />
                            </Field>
                          </Card>
                        </>
                      )}

                      {step === 1 && (
                        <>
                          <Card icon={Briefcase} title="التخصص">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="التخصص">
                                <input
                                  className={inputCls}
                                  value={form.specialization}
                                  onChange={(e) =>
                                    update("specialization", e.target.value)
                                  }
                                  placeholder="مثال: الرياضيات"
                                />
                              </Field>
                              <Field label="عدد سنوات الخبرة">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="0"
                                  max="60"
                                  className={inputCls}
                                  value={form.experienceYears}
                                  onChange={(e) =>
                                    update("experienceYears", e.target.value)
                                  }
                                />
                              </Field>
                            </div>
                          </Card>

                          <Card
                            icon={ClipboardCheck}
                            title="الخبرات السابقة"
                            note="اختياري"
                          >
                            <textarea
                              aria-label="الخبرات السابقة"
                              className={`${inputCls} min-h-36 resize-y`}
                              value={form.experience}
                              onChange={(e) =>
                                update("experience", e.target.value)
                              }
                              placeholder="أماكن العمل السابقة، الشهادات، الإنجازات..."
                            />
                          </Card>
                        </>
                      )}

                      {step === 2 && (
                        <>
                          <Card icon={BookOpen} title="ما الذي تدرّسه؟">
                            <div className="grid gap-4">
                              <Field label="المواد التي تستطيع تدريسها">
                                <input
                                  className={inputCls}
                                  value={form.subjects}
                                  onChange={(e) =>
                                    update("subjects", e.target.value)
                                  }
                                  placeholder="مثال: الرياضيات، الإحصاء"
                                />
                              </Field>
                              <Field label="الصفوف الدراسية">
                                <input
                                  className={inputCls}
                                  value={form.grades}
                                  onChange={(e) =>
                                    update("grades", e.target.value)
                                  }
                                  placeholder="مثال: الصف الأول والثاني الثانوي"
                                />
                              </Field>
                            </div>
                          </Card>

                          <Card icon={Layers} title="المراحل التعليمية">
                            <fieldset>
                              <legend className="sr-only">
                                المراحل التعليمية
                              </legend>
                              <div className="flex flex-wrap gap-2">
                                {STAGES.map((x) => {
                                  const on = form.stages.includes(x);

                                  return (
                                    <label
                                      key={x}
                                      className={`inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-200 focus-within:ring-4 focus-within:ring-nuwa-base/10 ${
                                        on
                                          ? "border-nuwa-base bg-nuwa-base text-white"
                                          : "border-nuwa-deep/15 bg-[#f7fcf9] text-nuwa-deep hover:border-nuwa-base"
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        className="sr-only"
                                        checked={on}
                                        onChange={(e) =>
                                          update(
                                            "stages",
                                            e.target.checked
                                              ? [...form.stages, x]
                                              : form.stages.filter(
                                                  (v) => v !== x,
                                                ),
                                          )
                                        }
                                      />
                                      {on && (
                                        <Check
                                          size={15}
                                          strokeWidth={3}
                                          aria-hidden="true"
                                        />
                                      )}
                                      {x}
                                    </label>
                                  );
                                })}
                              </div>
                            </fieldset>
                          </Card>

                          <Card icon={Laptop} title="طريقة التدريس">
                            <Field label="اختر الطريقة المناسبة">
                              <SelectBox
                                value={form.teachingMethod}
                                onChange={(v) => update("teachingMethod", v)}
                                placeholder="اختر طريقة التدريس"
                                options={METHODS}
                              />
                            </Field>
                          </Card>
                        </>
                      )}

                      {step === 3 && (
                        <>
                          {REVIEW_GROUPS.map((group) => (
                            <section
                              key={group.step}
                              className="overflow-hidden rounded-2xl border border-nuwa-deep/10 bg-white shadow-[0_8px_20px_-14px_rgba(10,51,33,.25)]"
                            >
                              <header className="flex items-center justify-between gap-3 border-b border-nuwa-deep/10 bg-[#f7fcf9] px-5 py-3">
                                <div className="flex items-center gap-3">
                                  <span className="grid size-7 place-items-center rounded-full bg-nuwa-deep text-xs font-bold text-[#7be0a4]">
                                    {group.step + 1}
                                  </span>
                                  <h3 className="text-sm font-extrabold">
                                    {steps[group.step]}
                                  </h3>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setStep(group.step)}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-nuwa-base transition-colors hover:bg-[#e3f4ea]"
                                >
                                  <Pencil size={13} aria-hidden="true" />
                                  تعديل
                                </button>
                              </header>
                              <dl className="grid gap-px bg-nuwa-deep/10 sm:grid-cols-2">
                                {group.fields.map(([title, key, wide]) => (
                                  <div
                                    key={key}
                                    className={`bg-white px-5 py-3.5 ${wide ? "sm:col-span-2" : ""}`}
                                  >
                                    <dt className="text-xs text-ink-muted">
                                      {title}
                                    </dt>
                                    <dd className="mt-1 whitespace-pre-wrap break-words text-sm font-semibold">
                                      {key === "stages"
                                        ? form.stages.join("، ") || "—"
                                        : String(form[key] || "—")}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </section>
                          ))}

                          <div className="flex items-center justify-between gap-3 rounded-2xl border border-nuwa-deep/10 bg-white px-5 py-3.5 shadow-[0_8px_20px_-14px_rgba(10,51,33,.25)]">
                            <div>
                              <p className="text-xs text-ink-muted">
                                الصورة الشخصية
                              </p>
                              <p className="mt-1 text-sm font-semibold">
                                {form.image ? "تم إرفاق صورة" : "لم تُرفق صورة"}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setStep(0)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-nuwa-base transition-colors hover:bg-[#e3f4ea]"
                            >
                              <Pencil size={13} aria-hidden="true" />
                              تعديل
                            </button>
                          </div>

                          <p className="flex items-start gap-2.5 rounded-2xl border border-[#f1d98a] bg-[#fbefc9] p-4 text-xs leading-6 text-[#6b4b00]">
                            <ShieldCheck
                              size={16}
                              className="mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            إرسال الطلب لا يمنح صلاحيات مدرس. سيُفعّل الحساب
                            ويظهر في قائمة المعلمين بعد موافقة الإدارة فقط.
                          </p>
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}

              {/* متابعة حالة الطلب */}
              <details className="group mt-4 rounded-2xl border border-nuwa-deep/10 bg-white p-4 shadow-[0_8px_20px_-14px_rgba(10,51,33,.25)]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
                  قدمت طلبًا من قبل؟ تابع حالته
                  <ChevronDown
                    size={18}
                    strokeWidth={2.4}
                    aria-hidden="true"
                    className="text-nuwa-base transition-transform duration-300 group-open:rotate-180"
                  />
                </summary>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <input
                    type="email"
                    className={inputCls}
                    placeholder="البريد الإلكتروني المستخدم في الطلب"
                    aria-label="البريد الإلكتروني المستخدم في الطلب"
                    value={statusEmail}
                    onChange={(e) => setStatusEmail(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={lookup}
                    disabled={busy}
                    className={`${primaryBtn} shrink-0`}
                  >
                    عرض الحالة
                  </button>
                </div>

                {status && (
                  <div className="mt-4 rounded-xl bg-[#e3f4ea] p-4 text-sm">
                    <b>حالة الطلب:</b> {applicationStatusText(status.status)}
                    {Boolean(status.note) && (
                      <p className="mt-2">
                        ملاحظة الإدارة: {String(status.note)}
                      </p>
                    )}
                  </div>
                )}
              </details>
            </div>

            {/* ── التذييل (أزرار ثابتة) ── */}
            {!submitted && (
              <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-nuwa-deep/10 bg-white px-4 py-4 sm:px-8">
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  disabled={step === 0 || busy}
                  className={secondaryBtn}
                >
                  <ArrowRight
                    size={16}
                    strokeWidth={2.4}
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                  السابق
                </button>

                {step < 3 ? (
                  <button type="button" onClick={next} className={primaryBtn}>
                    التالي
                    <ArrowLeft
                      size={16}
                      strokeWidth={2.4}
                      aria-hidden="true"
                      className="transition-transform duration-200 group-hover:-translate-x-1"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={submit}
                    className={primaryBtn}
                  >
                    {busy ? (
                      <LoaderCircle
                        className="animate-spin"
                        size={17}
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2 size={17} aria-hidden="true" />
                    )}
                    إرسال الطلب
                  </button>
                )}
              </footer>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
