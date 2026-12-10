import { fetchAllPages } from "../utils/pagination"

import { teachersApi, type PageQuery } from "./endpoints"

export type TeacherEnrollmentFilter = "all" | "pending" | "approved" | "rejected"

export interface TeacherEnrollmentRow {
  id: string

  studentId: string

  studentName: string

  courseId: string

  courseTitle: string

  /** Normalized status word: pending, approved, rejected or completed. */
  status: string

  enrolledAt: string

  completedAt: string

  progressPercent: number | null
}

const STATUS_BY_CODE: Record<string, string> = {
  "0": "pending",

  "1": "approved",

  "2": "rejected",

  "3": "completed",
}

function text(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : ""
}

/**
 * The API returns the enrollment status as an integer enum (0 pending,
 * 1 approved, 2 rejected, 3 completed). Older payloads use words, so both are
 * accepted and turned into one word the screens can rely on.
 */
export function normalizeEnrollmentStatus(value: unknown): string {
  const raw = text(value).toLowerCase()

  if (STATUS_BY_CODE[raw]) return STATUS_BY_CODE[raw]

  if (/reject|declin|cancel/.test(raw)) return "rejected"

  if (/pending|await|review/.test(raw)) return "pending"

  if (/complete|finish/.test(raw)) return "completed"

  if (/approv|active|accept|enroll/.test(raw)) return "approved"

  return raw
}

export function enrollmentStatusLabel(status: string): string {
  switch (normalizeEnrollmentStatus(status)) {
    case "pending":
      return "بانتظار الموافقة"

    case "rejected":
      return "مرفوض"

    case "completed":
      return "مكتمل"

    case "approved":
      return "ملتحق"

    default:
      return "غير محدد"
  }
}

function toRow(record: Record<string, unknown>): TeacherEnrollmentRow | null {
  const id = text(record.id ?? record.enrollmentId)

  const courseId = text(record.courseId)

  if (!id) return null

  const progress = Number(record.progressPercentage ?? record.progressPercent)

  return {
    id,

    studentId: text(record.studentId),

    studentName: text(record.studentName),

    courseId,

    courseTitle: text(record.courseTitle) || "دورة",

    status: normalizeEnrollmentStatus(record.status ?? record.enrollmentStatus),

    enrolledAt: text(record.enrolledAt),

    completedAt: text(record.completedAt),

    progressPercent: Number.isFinite(progress)
      ? Math.max(0, Math.min(100, Math.round(progress)))
      : null,
  }
}

async function loadWithStatus(
  status: TeacherEnrollmentFilter | undefined,
): Promise<TeacherEnrollmentRow[]> {
  const rows = await fetchAllPages(
    (query) =>
      teachersApi.enrollmentRequests(
        (status ? { ...query, status } : query) as PageQuery,
      ),

    status ? { status } : {},
  )

  return rows

    .map((record) => toRow(record))

    .filter((row): row is TeacherEnrollmentRow => row !== null)
}

/**
 * Every enrollment on the teacher's own courses, whatever its status.
 *
 * `GET /api/teachers/me/enrollment-requests` answers pending requests only
 * unless it is asked for more, so the filter is sent explicitly. The plain
 * request is merged in as well: while the API ignores the filter, that is the
 * only way the pending rows reach the screen, and once it honours it the merge
 * is a no-op because both lists are keyed by enrollment id.
 */
export async function loadTeacherEnrollments(
  status: TeacherEnrollmentFilter = "all",
): Promise<TeacherEnrollmentRow[]> {
  const [filtered, unfiltered] = await Promise.all([
    loadWithStatus(status).catch(() => []),

    status === "all" || status === "pending"
      ? loadWithStatus(undefined).catch(() => [])
      : Promise.resolve<TeacherEnrollmentRow[]>([]),
  ])

  if (status !== "all") {
    return status === "pending" ? unfiltered : filtered
  }

  const merged = new Map<string, TeacherEnrollmentRow>()

  for (const row of [...unfiltered, ...filtered]) merged.set(row.id, row)

  return [...merged.values()]
}
