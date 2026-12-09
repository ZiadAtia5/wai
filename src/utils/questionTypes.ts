/**
 * The API sends the question type as a number (`QuestionType` enum). These are
 * the enum's own members, so the UI never shows a raw code to a teacher.
 */
export const QUESTION_TYPE_OPTIONS = [
  { value: "0", label: "اختيار واحد" },

  { value: "1", label: "اختيارات متعددة" },

  { value: "2", label: "صح أو خطأ" },
] as const

export function questionTypeLabel(value: unknown): string {
  const code = Number(value)

  return (
    QUESTION_TYPE_OPTIONS.find((option) => option.value === String(code))
      ?.label ?? "اختيار واحد"
  )
}
