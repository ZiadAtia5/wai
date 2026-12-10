/**
 * One place for the numbers, dates and counted nouns people read.
 *
 * The platform is Arabic-only, so every figure is written with the same
 * numbering system (Western digits, Arabic layout) no matter whether it sits
 * in a summary card, a table cell or a filter chip. Mixing Arabic-Indic and
 * Western digits on the same screen was a reported defect.
 */

const NUMBER_LOCALE = "ar-EG-u-nu-latn"

export function formatNumber(
  value: unknown,
  options?: Intl.NumberFormatOptions,
): string {
  const amount = Number(value)

  if (!Number.isFinite(amount)) return "—"

  return new Intl.NumberFormat(NUMBER_LOCALE, options).format(amount)
}

export function formatCount(value: unknown): string {
  return formatNumber(value, { maximumFractionDigits: 0 })
}

export function formatPercent(value: unknown): string {
  const amount = Number(value)

  if (!Number.isFinite(amount)) return "—"

  return `${formatCount(Math.round(amount))}٪`
}

export function formatDate(value: unknown, withTime = false): string {
  const date = value instanceof Date ? value : new Date(String(value ?? ""))

  if (Number.isNaN(date.getTime())) return "التاريخ غير متاح"

  return new Intl.DateTimeFormat(NUMBER_LOCALE, {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(date)
}

export interface ArabicPluralForms {
  /** 1: طالب */
  one: string
  /** 2: طالبان */
  two: string
  /** 3–10: طلاب */
  few: string
  /** 11–99 (and 0): طالبًا */
  many: string
  /** Optional 0 form: لا طلاب */
  zero?: string
}

/**
 * Picks the counted-noun form Arabic grammar asks for, so a count never reads
 * "8 طالب" when it should read "8 طلاب".
 */
export function arabicPlural(
  count: unknown,
  forms: ArabicPluralForms,
): string {
  const total = Math.abs(Math.trunc(Number(count) || 0))

  if (total === 0) return forms.zero ?? forms.many

  const remainder = total % 100

  if (remainder === 1) return forms.one
  if (remainder === 2) return forms.two
  if (remainder >= 3 && remainder <= 10) return forms.few

  return forms.many
}

/** "8 طلاب" — the number with its correctly inflected noun. */
export function countLabel(count: unknown, forms: ArabicPluralForms): string {
  const total = Math.abs(Math.trunc(Number(count) || 0))

  // Arabic drops the number for a pair: "وحدتان", not "2 وحدتان".
  if (total % 100 === 2) return forms.two

  return `${formatCount(total)} ${arabicPlural(total, forms)}`
}

export const nounForms = {
  student: { one: "طالب", two: "طالبان", few: "طلاب", many: "طالبًا" },
  request: { one: "طلب", two: "طلبان", few: "طلبات", many: "طلبًا" },
  course: { one: "دورة", two: "دورتان", few: "دورات", many: "دورة" },
  lesson: { one: "درس", two: "درسان", few: "دروس", many: "درسًا" },
  module: { one: "وحدة", two: "وحدتان", few: "وحدات", many: "وحدة" },
  teacher: { one: "معلم", two: "معلمان", few: "معلمون", many: "معلمًا" },
  subject: { one: "مادة", two: "مادتان", few: "مواد", many: "مادة" },
} satisfies Record<string, ArabicPluralForms>

/**
 * Subject names are typed into the database by hand, and some were saved in
 * English ("math", "Physics") while the whole interface is Arabic, so a chip
 * read "المادة: math". Known subjects get their Arabic name, a level after the
 * name is kept ("math 1" → "الرياضيات 1"), and anything else is dropped so the
 * screen never prints a bare English word next to Arabic labels.
 */
const arabicSubjectNames: Record<string, string> = {
  math: "الرياضيات",
  maths: "الرياضيات",
  mathematics: "الرياضيات",
  physics: "الفيزياء",
  chemistry: "الكيمياء",
  biology: "الأحياء",
  science: "العلوم",
  english: "اللغة الإنجليزية",
  arabic: "اللغة العربية",
  french: "اللغة الفرنسية",
  german: "اللغة الألمانية",
  history: "التاريخ",
  geography: "الجغرافيا",
  "social studies": "الدراسات الاجتماعية",
  "computer science": "علوم الحاسب",
  cs: "علوم الحاسب",
  programming: "البرمجة",
  "information technology": "تكنولوجيا المعلومات",
  it: "تكنولوجيا المعلومات",
}

/** The Arabic name of a subject, or "" when there is nothing readable to show. */
export function subjectLabel(value: unknown): string {
  const text =
    typeof value === "string" || typeof value === "number"
      ? String(value).trim()
      : ""

  if (!text) return ""

  // Already Arabic: show it exactly as the teacher wrote it.
  if (/[\u0600-\u06FF]/.test(text)) return text

  const parts = /^([\p{L}\s.+#-]+?)\s*(\d+)?$/u.exec(text)

  const name = (parts?.[1] ?? text).trim().toLowerCase().replace(/\s+/g, " ")

  const arabic = arabicSubjectNames[name]

  if (!arabic) return ""

  return parts?.[2] ? `${arabic} ${parts[2]}` : arabic
}
