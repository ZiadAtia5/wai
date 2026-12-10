import { useEffect, useState } from "react"

import { getAcademicYears, type AcademicYearResponse } from "../api/catalog"

let cachedYears: AcademicYearResponse[] | null = null

function isAcademicYear(value: unknown): value is AcademicYearResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as AcademicYearResponse).value === "number" &&
    typeof (value as AcademicYearResponse).arabicName === "string"
  )
}

/**
 * Keeps the academic-year list in one place: the first screen that needs it
 * loads it, every other screen reuses the same list instead of asking again.
 */
export function useAcademicYears(): AcademicYearResponse[] {
  const [years, setYears] = useState<AcademicYearResponse[]>(cachedYears ?? [])

  useEffect(() => {
    if (cachedYears) {
      setYears(cachedYears)

      return
    }

    let active = true

    getAcademicYears()
      .then((list) => {
        if (!Array.isArray(list)) return

        cachedYears = list.filter(isAcademicYear)

        if (active) setYears(cachedYears)
      })
      .catch(() => {
        // Screens fall back to the raw value when the list is unavailable.
      })

    return () => {
      active = false
    }
  }, [])

  return years
}

/**
 * Turns an academic-year value from any API payload (bare number, id, or the
 * nested `{ value, arabicName }` object) into the Arabic label people read.
 */
export function academicYearLabel(
  value: unknown,

  years: AcademicYearResponse[],
): string | null {
  if (value === null || value === undefined || value === "") return null

  if (typeof value === "object") {
    const record = value as Record<string, unknown>

    const name = record.arabicName ?? record.name

    if (typeof name === "string" && name.trim()) return name.trim()

    return academicYearLabel(record.value ?? record.id, years)
  }

  const numeric = Number(value)

  if (Number.isFinite(numeric)) {
    const match = years.find(
      (year) => year.value === numeric || year.id === numeric,
    )

    if (match?.arabicName) return match.arabicName

    // The list can be unavailable (a slow or failing academic-years call);
    // the platform's years are numbered, so fall back to their Arabic names
    // instead of printing a bare digit.
    const ordinalNames = [
      "السنة الأولى",
      "السنة الثانية",
      "السنة الثالثة",
      "السنة الرابعة",
      "السنة الخامسة",
      "السنة السادسة",
    ]

    if (numeric >= 1 && numeric <= ordinalNames.length)
      return ordinalNames[numeric - 1]

    return String(value)
  }

  const text = String(value).trim()

  return text || null
}
