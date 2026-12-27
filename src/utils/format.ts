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
  /** 2 after a preposition: "من طالبين". Falls back to the dual. */
  twoGenitive?: string
  /** 3–10: طلاب */
  few: string
  /** 11–99 (and 0): طالبًا */
  many: string
  /** Optional 0 form: لا طلاب */
  zero?: string
  /** A feminine noun: "دورة واحدة" where a masculine one reads "درس واحد". */
  feminine?: boolean
}

function wholeCount(value: unknown): number {
  return Math.abs(Math.trunc(Number(value) || 0))
}

/** "واحد" or "واحدة", agreeing with the noun being counted. */
function oneWord(forms: ArabicPluralForms): string {
  return forms.feminine ? "واحدة" : "واحد"
}

/** 1, and a round hundred or thousand with one or two more: 101 and 102 read "مائة ودرس". */
function singular(total: number): boolean {
  const remainder = total % 100
  return remainder === 1 || (total >= 100 && remainder <= 2)
}

/**
 * Picks the counted-noun form Arabic grammar asks for, so a count never reads
 * "8 طالب" when it should read "8 طلاب". One and two are named with their own
 * forms, 3–10 take the plural, 11–99 the singular with tanwin, and 101 and 102
 * the singular as well ("مائة ودرس").
 */
export function arabicPlural(
  count: unknown,
  forms: ArabicPluralForms,
): string {
  const total = wholeCount(count)

  if (total === 0) return forms.zero ?? forms.many

  const remainder = total % 100

  if (singular(total)) return forms.one
  if (remainder === 2) return forms.two
  if (remainder >= 3 && remainder <= 10) return forms.few

  return forms.many
}

/**
 * A count written the way a sentence writes it: "درس واحد", "درسان", "3 دروس",
 * "11 درسًا", "102 درس". Arabic puts the number one after its noun and drops
 * the number for a pair, so neither "1 درس" nor "2 درسان" is ever written.
 */
export function countLabel(count: unknown, forms: ArabicPluralForms): string {
  const total = wholeCount(count)

  if (total === 1) return `${forms.one} ${oneWord(forms)}`
  if (total === 2) return forms.two

  return `${formatCount(total)} ${arabicPlural(total, forms)}`
}

/** The counted whole after "من": "من درس واحد", "من درسين", "من 5 دروس". */
export function wholeAfterMin(
  count: unknown,
  forms: ArabicPluralForms,
): string {
  const total = wholeCount(count)

  if (total === 2) return forms.twoGenitive ?? forms.two

  return countLabel(total, forms)
}

/**
 * A part of a counted whole, in the order Arabic writes it: "درس واحد من
 * درسين", "درسان من 5 دروس", "3 دروس من 5 دروس". Each number inflects the noun
 * separately, so a line never reads "1 من 2 درس".
 */
export function partOfLabel(
  part: unknown,
  whole: unknown,
  forms: ArabicPluralForms,
): string {
  // With nothing completed the noun belongs to the whole alone: "0 من 4 دروس".
  if (wholeCount(part) === 0) {
    return `${formatCount(0)} من ${wholeAfterMin(whole, forms)}`
  }

  return `${countLabel(part, forms)} من ${wholeAfterMin(whole, forms)}`
}

/**
 * A count with its noun and an adjective after them, all agreeing: "إشعار واحد
 * غير مقروء", "إشعاران غير مقروءان", "3 إشعارات غير مقروءة", "11 إشعارًا غير
 * مقروء".
 */
export function describedCount(
  count: unknown,
  forms: ArabicPluralForms,
  adjective: { one: string; two: string; few: string; many: string },
): string {
  const total = wholeCount(count)
  const remainder = total % 100

  if (total === 0) {
    return `${forms.zero ?? `${formatCount(0)} ${forms.many}`} ${adjective.many}`
  }
  if (total === 1) return `${forms.one} ${oneWord(forms)} ${adjective.one}`
  if (total === 2) return `${forms.two} ${adjective.two}`
  if (singular(total)) {
    return `${formatCount(total)} ${forms.one} ${adjective.one}`
  }
  if (remainder === 2) {
    return `${formatCount(total)} ${forms.two} ${adjective.two}`
  }
  if (remainder >= 3 && remainder <= 10) {
    return `${formatCount(total)} ${forms.few} ${adjective.few}`
  }
  return `${formatCount(total)} ${forms.many} ${adjective.many}`
}

export const nounForms = {
  student: {
    one: "طالب",
    two: "طالبان",
    twoGenitive: "طالبين",
    few: "طلاب",
    many: "طالبًا",
  },
  request: {
    one: "طلب",
    two: "طلبان",
    twoGenitive: "طلبين",
    few: "طلبات",
    many: "طلبًا",
  },
  course: {
    one: "دورة",
    two: "دورتان",
    twoGenitive: "دورتين",
    few: "دورات",
    many: "دورة",
    feminine: true,
  },
  lesson: {
    one: "درس",
    two: "درسان",
    twoGenitive: "درسين",
    few: "دروس",
    many: "درسًا",
  },
  module: {
    one: "وحدة",
    two: "وحدتان",
    twoGenitive: "وحدتين",
    few: "وحدات",
    many: "وحدة",
    feminine: true,
  },
  teacher: {
    one: "معلم",
    two: "معلمان",
    twoGenitive: "معلمين",
    // a genitive plural: the noun follows its number, "3 معلمين"
    few: "معلمين",
    many: "معلمًا",
  },
  subject: {
    one: "مادة",
    two: "مادتان",
    twoGenitive: "مادتين",
    few: "مواد",
    many: "مادة",
    feminine: true,
  },
  file: {
    one: "ملف",
    two: "ملفان",
    twoGenitive: "ملفين",
    few: "ملفات",
    many: "ملفًا",
  },
  notification: {
    one: "إشعار",
    two: "إشعاران",
    twoGenitive: "إشعارين",
    few: "إشعارات",
    many: "إشعارًا",
  },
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
