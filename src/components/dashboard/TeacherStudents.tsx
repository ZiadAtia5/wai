import { useCallback, useMemo, useState } from "react"

import { BookOpen, Search, UsersRound } from "lucide-react"

import {
  enrollmentStatusLabel,
  loadTeacherEnrollments,
  normalizeEnrollmentStatus,
  type TeacherEnrollmentRow,
} from "../../api/teacherEnrollments"

import { useApiQuery } from "../../hooks/useApiQuery"

import ApiQueryState from "../ApiQueryState"

import PersonAvatar from "../PersonAvatar"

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

  courses: Map<string, StudentCourse>
}

function text(...values: unknown[]): string {
  const value = values.find(
    (item) =>
      (typeof item === "string" && item.trim()) || typeof item === "number",
  )

  return value === undefined ? "" : String(value).trim()
}

/** Only an enrollment the teacher accepted (or the student finished) is a student. */
function isEnrolled(status: string): boolean {
  return ["approved", "completed"].includes(normalizeEnrollmentStatus(status))
}

function normalizeStudents(rows: TeacherEnrollmentRow[]): EnrolledStudent[] {
  const students = new Map<string, EnrolledStudent>()

  for (const row of rows) {
    if (!isEnrolled(row.status)) continue

    const name = text(row.studentName) || `طالب #${row.studentId || row.id}`

    const key = row.studentId || name

    const student = students.get(key) ?? { key, name, courses: new Map() }

    student.name ||= name

    const courseKey = row.courseId || row.courseTitle

    if (courseKey) {
      student.courses.set(courseKey, {
        id: row.courseId,

        title: row.courseTitle || "دورة تعليمية",

        status: row.status,
      })
    }

    students.set(key, student)
  }

  return [...students.values()].sort((left, right) =>
    left.name.localeCompare(right.name, "ar"),
  )
}

export default function TeacherStudents() {
  const [reloadKey, setReloadKey] = useState(0)

  const [query, setQuery] = useState("")

  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(
    null,
  )

  const load = useCallback(() => loadTeacherEnrollments("all"), [])

  const { data, error, loading } = useApiQuery(
    load,
    reloadKey,
    true,
    "teacher:students",
  )

  const students = useMemo(() => normalizeStudents(data ?? []), [data])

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
              الطلاب المعتمدون للالتحاق بدوراتك.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-nuwa-soft px-3 py-1.5 text-xs font-bold text-nuwa-deep">
            <UsersRound size={15} aria-hidden="true" />
            {loading ? (
              <Skeleton className="h-3 w-12 bg-emerald-900/10" />
            ) : (
              <>
                {students.length}{" "}
                {students.length === 2
                  ? "طالبان"
                  : students.length === 0 || students.length === 1
                    ? "طالب"
                    : "طلاب"}
              </>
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
        emptyMessage="لا يوجد طلاب معتمدون للالتحاق بدوراتك حتى الآن."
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
                  <span className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                    <BookOpen size={13} aria-hidden="true" />
                    {student.courses.size}{" "}
                    {student.courses.size === 1 ? "دورة" : "دورات"}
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
