import { useCallback, useMemo, useState } from "react"

import { BookOpen, Search, UsersRound } from "lucide-react"

import { studentsApi, type PageQuery } from "../../api/endpoints"

import { fetchAllPages } from "../../utils/pagination"

import {
  enrollmentStatusLabel,
  loadTeacherEnrollments,
  normalizeEnrollmentStatus,
  type TeacherEnrollmentRow,
} from "../../api/teacherEnrollments"

import { useApiQuery } from "../../hooks/useApiQuery"

import ApiQueryState from "../ApiQueryState"

import PersonAvatar from "../PersonAvatar"

import { countLabel, nounForms } from "../../utils/format"

import StudentDetailDialog from "./StudentDetailDialog"

import { getLoadingItemCount, Skeleton, SkeletonAvatar } from "../Skeleton"

interface StudentCourse {
  id: string

  title: string

  status: string
}

interface EnrolledStudent {
  key: string

  name: string

  /** The state the teacher's students endpoint reports for this student. */
  status: string

  courses: Map<string, StudentCourse>
}

interface TeacherStudentsPayload {
  students: Record<string, unknown>[]

  enrollments: TeacherEnrollmentRow[]
}

function text(...values: unknown[]): string {
  const value = values.find(
    (item) =>
      (typeof item === "string" && item.trim()) || typeof item === "number",
  )

  return value === undefined ? "" : String(value).trim()
}

/** The teacher's own name fields arrive split, so join them when there is no full name. */
function studentName(record: Record<string, unknown>): string {
  const full = text(record.fullName, record.name)

  if (full) return full

  return [
    record.firstName,

    record.secondName,

    record.thirdName,

    record.lastName,
  ]
    .map((part) => text(part))
    .filter(Boolean)
    .join(" ")
}

function coursesOf(
  row: TeacherEnrollmentRow,

  target: Map<string, StudentCourse>,
) {
  const courseKey = row.courseId || row.courseTitle

  if (!courseKey) return

  target.set(courseKey, {
    id: row.courseId,

    title: row.courseTitle || "دورة تعليمية",

    status: row.status,
  })
}

/**
 * The list of students comes from the teacher's students endpoint, which leaves
 * out rejected enrollments and reports each student's state as enrollmentStatus.
 * The enrollment rows are only used to name the courses he is in.
 */
function normalizeStudents(
  rows: Record<string, unknown>[],

  enrollments: TeacherEnrollmentRow[],
): EnrolledStudent[] {
  const byId = new Map<string, Map<string, StudentCourse>>()

  const byName = new Map<string, Map<string, StudentCourse>>()

  for (const row of enrollments) {
    if (row.studentId) {
      const courses = byId.get(row.studentId) ?? new Map()

      coursesOf(row, courses)

      byId.set(row.studentId, courses)
    }

    if (row.studentName) {
      const courses = byName.get(row.studentName) ?? new Map()

      coursesOf(row, courses)

      byName.set(row.studentName, courses)
    }
  }

  return rows
    .map((record) => {
      const key = text(record.id, record.studentId)

      const name = studentName(record) || `طالب #${key || "—"}`

      return {
        key: key || name,

        name,

        status: normalizeEnrollmentStatus(record.enrollmentStatus),

        courses:
          byId.get(key) ??
          byName.get(name) ??
          new Map<string, StudentCourse>(),
      }
    })
    .sort((left, right) => left.name.localeCompare(right.name, "ar"))
}

/** The same chip tones the enrollment screens already use. */
function statusTone(status: string): string {
  switch (status) {
    case "completed":
      return "bg-emerald-100 text-emerald-800"

    case "pending":
      return "bg-amber-100 text-amber-900"

    default:
      return "bg-nuwa-soft text-nuwa-deep"
  }
}

export default function TeacherStudents() {
  const [reloadKey, setReloadKey] = useState(0)

  const [query, setQuery] = useState("")

  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(
    null,
  )

  const load = useCallback(async (): Promise<TeacherStudentsPayload> => {
    const [studentsResult, enrollmentsResult] = await Promise.allSettled([
      fetchAllPages((paging) => studentsApi.list(paging as PageQuery)),

      loadTeacherEnrollments("all"),
    ])

    if (studentsResult.status === "rejected") throw studentsResult.reason

    return {
      students: studentsResult.value,

      enrollments:
        enrollmentsResult.status === "fulfilled" ? enrollmentsResult.value : [],
    }
  }, [])

  const { data, error, loading } = useApiQuery(
    load,
    reloadKey,
    true,
    "teacher:students",
  )

  const students = useMemo(
    () => normalizeStudents(data?.students ?? [], data?.enrollments ?? []),
    [data],
  )

  const normalizedQuery = query.trim().toLocaleLowerCase("ar-EG")

  const visibleStudents = useMemo(
    () =>
      students.filter((student) =>
        [student.name, ...[...student.courses.values()].map((c) => c.title)]
          .join(" ")
          .toLocaleLowerCase("ar-EG")
          .includes(normalizedQuery),
      ),

    [normalizedQuery, students],
  )

  const selectedStudent =
    students.find((student) => student.key === selectedStudentKey) ?? null

  return (
    <section className="mb-6 space-y-5">
      <div className="rounded-2xl border border-stroke bg-white p-5 shadow-nuwa sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-nuwa-base">
              مساحة المعلم
            </span>
            <h2 className="mt-1 text-xl font-bold text-ink">طلابي</h2>
            <p className="mt-1 text-sm text-ink-muted">
              طلابك في دوراتك، وحالة كل التحاق.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-nuwa-soft px-3 py-1.5 text-xs font-bold text-nuwa-deep">
            <UsersRound size={15} aria-hidden="true" />
            {loading ? (
              <Skeleton className="h-3 w-12 bg-emerald-900/10" />
            ) : (
              <>{countLabel(students.length, nounForms.student)}</>
            )}
          </span>
        </div>
        <label className="mt-5 flex min-h-11 items-center gap-2 rounded-xl border border-stroke bg-canvas/60 px-3 transition-colors focus-within:border-nuwa-base">
          <Search
            size={17}
            className="shrink-0 text-ink-muted"
            aria-hidden="true"
          />
          <span className="sr-only">البحث عن طالب</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث باسم الطالب أو الدورة"
            className="search-focus-input min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
          />
        </label>
      </div>

      <ApiQueryState
        loading={loading}
        loadingContent={
          <div
            aria-busy="true"
            aria-label="جارٍ تحميل قائمة الطلاب"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          >
            {Array.from(
              {
                length: getLoadingItemCount(
                  data === null ? undefined : students.length,
                ),
              },
              (_, index) => (
                <div
                  key={index}
                  aria-hidden="true"
                  className="flex min-h-[76px] items-center gap-3 rounded-2xl border border-stroke bg-white p-3 shadow-nuwa"
                >
                  <SkeletonAvatar className="size-10 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="mt-2 h-3 w-1/3" />
                  </div>
                </div>
              ),
            )}
          </div>
        }
        error={error}
        isEmpty={students.length === 0}
        emptyMessage="لا يوجد طلاب في دوراتك حتى الآن."
        onRetry={() => setReloadKey((key) => key + 1)}
      >
        {students.length > 0 && visibleStudents.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stroke-strong bg-white p-6 text-center text-sm text-ink-muted">
            لا توجد نتائج مطابقة للبحث.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {visibleStudents.map((student) => (
              <button
                key={student.key}
                type="button"
                onClick={() => setSelectedStudentKey(student.key)}
                className="flex min-h-[76px] min-w-0 items-center gap-3 rounded-2xl border border-stroke bg-white p-3 text-start shadow-nuwa transition hover:-translate-y-0.5 hover:border-nuwa-bright hover:shadow-nuwa-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nuwa-bright"
              >
                <PersonAvatar name={student.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span
                    dir="auto"
                    className="block break-words text-sm font-bold leading-6 text-ink"
                  >
                    {student.name}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    {student.status && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusTone(
                          student.status,
                        )}`}
                      >
                        {enrollmentStatusLabel(student.status)}
                      </span>
                    )}
                    {student.courses.size > 0 && (
                      <span className="flex items-center gap-1 text-xs text-ink-muted">
                        <BookOpen size={13} aria-hidden="true" />
                        {student.courses.size}{" "}
                        {student.courses.size === 1 ? "دورة" : "دورات"}
                      </span>
                    )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </ApiQueryState>

      {selectedStudent && (
        <StudentDetailDialog
          title={selectedStudent.name}
          description="الدورات المسجل بها وحالة كل التحاق"
          onClose={() => setSelectedStudentKey(null)}
        >
          <h3 className="mb-3 text-sm font-bold text-ink">
            الدورات المسجل بها
          </h3>
          {selectedStudent.courses.size > 0 ? (
            <ul className="mb-6 space-y-2">
              {[...selectedStudent.courses.values()].map((course) => (
                <li
                  key={course.id || course.title}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-nuwa-ice px-3 py-2"
                >
                  <span className="min-w-0 truncate text-sm font-semibold text-ink">
                    {course.title}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      normalizeEnrollmentStatus(course.status) === "completed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-nuwa-soft text-nuwa-deep"
                    }`}
                  >
                    {enrollmentStatusLabel(course.status)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-6 text-sm text-ink-muted">
              لا تتوفر أسماء الدورات في بيانات التسجيل.
            </p>
          )}
        </StudentDetailDialog>
      )}
    </section>
  )
}
