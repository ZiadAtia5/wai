import { useState } from "react"

import { CheckCircle2, LoaderCircle, ShieldCheck } from "lucide-react"

import { adminApi } from "../../api/endpoints"

import { academicYearLabel, useAcademicYears } from "../../hooks/useAcademicYears"

import { notifyError, notifySuccess } from "../../utils/notifications"

type RecordValue = Record<string, unknown>

function asRecord(value: unknown): RecordValue {
  return typeof value === "object" && value !== null
    ? (value as RecordValue)
    : {}
}

function unwrap(data: unknown): unknown {
  const root = asRecord(data)

  return root.data ?? root
}

function subjectRecords(data: unknown): RecordValue[] {
  const payload = unwrap(data)

  if (Array.isArray(payload)) {
    return payload.filter(
      (row): row is RecordValue => typeof row === "object" && row !== null,
    )
  }

  const root = asRecord(payload)

  for (const key of ["items", "subjects", "records"]) {
    if (Array.isArray(root[key])) {
      return (root[key] as unknown[]).filter(
        (row): row is RecordValue => typeof row === "object" && row !== null,
      )
    }
  }

  return []
}

export default function SubjectProposals({
  data,
  loading,
  error,
  onRetry,
  onApproved,
}: {
  data: unknown
  loading: boolean
  error: string | null
  onRetry: () => void
  onApproved: () => void
}) {
  const years = useAcademicYears()

  const [busyId, setBusyId] = useState<string | null>(null)

  const pending = subjectRecords(data).filter(
    (subject) => subject.isApproved !== true,
  )

  async function approve(id: string) {
    setBusyId(id)

    try {
      await adminApi.approveSubject(id)

      notifySuccess("تم اعتماد المادة المقترحة.")

      onApproved()
    } catch (cause) {
      notifyError(cause, "تعذر اعتماد المادة. حاول مرة أخرى.")
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <div className="grid gap-3" aria-busy="true">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="h-20 animate-pulse rounded-2xl border border-stroke bg-white"
          />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        {error}
        <button
          type="button"
          onClick={onRetry}
          className="ms-3 rounded-lg border border-amber-300 px-3 py-1 text-xs font-bold"
        >
          إعادة المحاولة
        </button>
      </div>
    )
  }

  if (!pending.length) {
    return (
      <div className="rounded-2xl border border-stroke bg-white px-5 py-8 text-center text-sm text-ink-muted">
        <ShieldCheck
          size={22}
          className="mx-auto mb-2 text-nuwa-base"
          aria-hidden="true"
        />
        لا توجد مواد مقترحة بانتظار الاعتماد.
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      {pending.map((subject, index) => {
        const id = String(subject.id ?? subject.subjectId ?? "")

        const year =
          academicYearLabel(subject.academicYear, years) ??
          String(subject.academicYearName ?? "—")

        return (
          <article
            key={id || index}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stroke bg-white p-4 shadow-nuwa"
          >
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-ink">
                {String(subject.name ?? "مادة بدون اسم")}
              </h3>
              <p className="mt-1 text-xs text-ink-muted">
                الصف الدراسي: {year}
                <span aria-hidden="true"> · </span>
                الحالة:{" "}
                {subject.isApproved === true ? "معتمدة" : "بانتظار الاعتماد"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                مقترحة من معلم
              </span>
              <button
                type="button"
                disabled={busyId === id || !id}
                onClick={() => void approve(id)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
              >
                {busyId === id ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={15} />
                )}
                اعتماد المادة
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}
