import { useCallback, useEffect, useRef, useState } from "react"
import { Check, Clock3, Eye, LoaderCircle, MessageSquareText, RefreshCw, X } from "lucide-react"
import { adminApi } from "../../api/endpoints"
import { ApiError } from "../../api/client"
import { useDialogFocus } from "../../hooks/useDialogFocus"
import { countLabel, formatDate, formatNumber, nounForms } from "../../utils/format"
import { fetchAllPages, type ApiPaging, readApiPaging } from "../../utils/pagination"

/** What the review queue carries for every application; the photo is only in the detail response. */
interface ApplicationSummary {
  id: number
  fullName: string
  email: string
  phone: string
  specialization: string
  status: string
  note?: string | null
  createdAt: string
  reviewedAt?: string | null
  [key: string]: unknown
}

interface ApplicationDetail extends ApplicationSummary {
  governorate: string
  bio: string
  experienceYears: number
  experience?: string | null
  subjects: string
  stages: string[]
  grades: string
  teachingMethod: string
  image?: string | null
}

type Decision = "review" | "approve" | "reject" | "changes"
type Application = ApplicationSummary | ApplicationDetail

/** The API writes the status as a word; older records may still carry a display phrase. */
const statusOf = (row: Record<string, unknown>) =>
  String(row.status ?? "pending").toLowerCase().replace(/\s+/g, "_")

const statusText = (status: string) =>
  ({
    pending: "بانتظار المراجعة",
    under_review: "قيد المراجعة",
    approved: "تمت الموافقة",
    rejected: "مرفوض",
    changes_requested: "مطلوب استكمال بيانات",
  })[status] ?? status

const chipClass = (status: string) =>
  status === "approved"
    ? "bg-emerald-50 text-emerald-700"
    : status === "rejected"
      ? "bg-rose-50 text-rose-700"
      : status === "under_review" || status === "changes_requested"
        ? "bg-sky-50 text-sky-800"
        : "bg-amber-50 text-amber-800"

/** A decided application is final: the API answers 409, so the controls are not offered. */
const isDecided = (status: string) => status === "approved" || status === "rejected"

const idOf = (row: Record<string, unknown>) => String(row.id ?? row.applicationId ?? "")
const nameOf = (row: Record<string, unknown>) =>
  String(row.fullName ?? row.name ?? row.email ?? "متقدم")

const labels: Record<string, string> = {
  email: "البريد الإلكتروني",
  phone: "رقم الهاتف",
  governorate: "المحافظة",
  bio: "نبذة تعريفية",
  specialization: "التخصص",
  experienceYears: "سنوات الخبرة",
  experience: "الخبرات السابقة",
  subjects: "المواد",
  stages: "المراحل",
  grades: "الصفوف",
  teachingMethod: "طريقة التدريس",
  fullName: "الاسم الكامل",
  status: "الحالة",
  note: "ملاحظة الإدارة",
  createdAt: "تاريخ التقديم",
  reviewedAt: "تاريخ آخر إجراء",
}

const inputCls =
  "w-full min-w-0 resize-y rounded-lg border border-stroke bg-white px-3 py-2 text-sm text-ink"

function fieldText(key: string, value: unknown): string {
  if (key === "status") return statusText(String(value ?? "pending").toLowerCase().replace(/\s+/g, "_"))
  if (key === "createdAt" || key === "reviewedAt") return formatDate(value, true)
  if (key === "experienceYears") return formatNumber(value)
  return String(value)
}

/** The note a refusal or a request for more details has to carry. */
function DecisionForm({
  id,
  action,
  value,
  busy,
  onChange,
  onSubmit,
  onCancel,
}: {
  id: string
  action: "reject" | "changes"
  value: string
  busy: boolean
  onChange: (value: string) => void
  onSubmit: () => void
  onCancel: () => void
}) {
  const rejecting = action === "reject"

  return (
    <form
      className="mt-4 rounded-xl border border-stroke bg-[#f6f8f6] p-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim()) onSubmit()
      }}
    >
      <label htmlFor={`application-note-${id}`} className="text-sm font-bold text-ink">
        {rejecting ? "سبب رفض الطلب" : "ما المعلومات أو التعديلات المطلوبة من المتقدم؟"}
      </label>
      <textarea
        id={`application-note-${id}`}
        autoFocus
        required
        maxLength={1000}
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${inputCls} mt-2`}
      />
      <p className="mt-2 text-xs text-ink-muted">
        {rejecting
          ? "يظهر السبب للمتقدم عند الاستعلام عن حالة طلبه، ولا يمكن التراجع عن الرفض."
          : "يظهر الطلب للمتقدم عند الاستعلام عن حالة طلبه، ويمكنه التقدم من جديد بالبيانات المستكملة."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={busy || !value.trim()}
          className={`rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
            rejecting ? "bg-rose-600 hover:bg-rose-700" : "bg-amber-500 hover:bg-amber-600"
          }`}
        >
          {rejecting ? "تأكيد الرفض" : "إرسال طلب الاستكمال"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-stroke px-4 py-2 text-sm font-semibold"
        >
          إلغاء
        </button>
      </div>
    </form>
  )
}

export default function AdminTeacherApplications({ onChanged }: { onChanged?: () => void }) {
  const [rows, setRows] = useState<ApplicationSummary[]>([])
  const [paging, setPaging] = useState<ApiPaging | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState("")
  const [composing, setComposing] = useState<{ id: string; action: "reject" | "changes" } | null>(null)
  const [note, setNote] = useState("")

  // the detail dialog: which application, its full record, and how the request went
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<ApplicationDetail | null>(null)
  const [detailState, setDetailState] = useState<"loading" | "ready" | "error">("loading")
  const [detailError, setDetailError] = useState("")
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  /** Escape steps back: a note being written is dropped first, then the dialog closes. */
  const closeDialog = (all = false) => {
    if (!all && composing) {
      setComposing(null)
      return
    }

    setSelectedId(null)
    setComposing(null)
  }

  useDialogFocus(dialogRef, selectedId !== null, () => closeDialog(), closeButtonRef)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      let firstPage: unknown
      // the API caps pageSize at 50 and falls back to 10 above that, so the queue is read page by page
      const items = await fetchAllPages(async (query) => {
        const page = await adminApi.teacherApplications(query)
        firstPage ??= page
        return page
      })
      setPaging(readApiPaging(firstPage))
      setRows(items as unknown as ApplicationSummary[])
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "تعذر تحميل الطلبات. تأكد من اتصال الـ API ودعم مسار طلبات المعلمين.",
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const loadDetail = useCallback(
    async (id: string) => {
      setDetailState("loading")
      setDetailError("")
      try {
        const record = (await adminApi.teacherApplication(id)) as ApplicationDetail
        setDetail(record)
        setDetailState("ready")
      } catch (e) {
        setDetail(null)
        setDetailState("error")
        setDetailError(e instanceof ApiError ? e.message : "تعذر تحميل تفاصيل الطلب.")
      }
    },
    [],
  )

  const open = (row: Record<string, unknown> | Application) => {
    const id = idOf(row)
    if (!id) return
    setSelectedId(id)
    setDetail(null)
    setComposing(null)
    setError("")
    void loadDetail(id)
  }

  const refreshAfter = async () => {
    await load()
    if (selectedId) await loadDetail(selectedId)
    onChanged?.()
  }

  const decide = async (id: string, action: Exclude<Decision, "reject" | "changes">) => {
    setBusy(id)
    setError("")
    try {
      if (action === "approve") await adminApi.approveTeacherApplication(id)
      else await adminApi.reviewTeacherApplication(id, { status: "under_review" })
      await refreshAfter()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "تعذر تحديث الطلب. حاول مرة أخرى.")
    } finally {
      setBusy("")
    }
  }

  /** A refusal or a request for details is written first, then sent. */
  const submitNote = async () => {
    if (!composing) return
    const { id, action } = composing
    const text = note.trim()
    if (!text) return

    setBusy(id)
    setError("")
    try {
      if (action === "reject") await adminApi.rejectTeacherApplication(id, { reason: text })
      else await adminApi.reviewTeacherApplication(id, { status: "changes_requested", note: text })
      setComposing(null)
      setNote("")
      await refreshAfter()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "تعذر تحديث الطلب. حاول مرة أخرى.")
    } finally {
      setBusy("")
    }
  }

  const act = (row: Record<string, unknown> | Application, action: Decision) => {
    const id = idOf(row)
    if (!id || busy) return

    if (action === "reject" || action === "changes") {
      setComposing({ id, action })
      setNote("")
      return
    }

    void decide(id, action)
  }

  const buttonsFor = (row: Record<string, unknown> | Application) => {
    const id = idOf(row)
    const status = statusOf(row)
    const disabled = !!busy
    const spinner = busy === id && <LoaderCircle className="animate-spin self-center text-nuwa-base" size={18} />

    if (isDecided(status)) return spinner

    return (
      <>
        {status !== "under_review" && (
          <button
            disabled={disabled}
            onClick={() => act(row, "review")}
            className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            بدء المراجعة
          </button>
        )}
        <button
          disabled={disabled}
          onClick={() => act(row, "changes")}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 disabled:opacity-50"
        >
          <MessageSquareText size={14} /> طلب استكمال
        </button>
        <button
          disabled={disabled}
          onClick={() => act(row, "approve")}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
        >
          <Check size={14} /> قبول
        </button>
        <button
          disabled={disabled}
          onClick={() => act(row, "reject")}
          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50"
        >
          <X size={14} /> رفض
        </button>
        {spinner}
      </>
    )
  }

  const noteForm = (id: string) =>
    composing?.id === id ? (
      <DecisionForm
        key={`${id}-${composing.action}`}
        id={id}
        action={composing.action}
        value={note}
        busy={!!busy}
        onChange={setNote}
        onSubmit={() => void submitNote()}
        onCancel={() => setComposing(null)}
      />
    ) : null

  const selectedRow: Application | undefined =
    detail ?? rows.find((row) => String(row.id) === selectedId)

  const detailFields: Array<[string, unknown]> = detail
    ? ([
        ["fullName", detail.fullName],
        ["email", detail.email],
        ["phone", detail.phone],
        ["governorate", detail.governorate],
        ["specialization", detail.specialization],
        ["experienceYears", detail.experienceYears],
        ["subjects", detail.subjects],
        ["stages", Array.isArray(detail.stages) ? detail.stages.join(" · ") : detail.stages],
        ["grades", detail.grades],
        ["teachingMethod", detail.teachingMethod],
        ["bio", detail.bio],
        ["experience", detail.experience],
        ["status", detail.status],
        ["note", detail.note],
        ["createdAt", detail.createdAt],
        ["reviewedAt", detail.reviewedAt],
      ] as Array<[string, unknown]>)
    : []

  return (
    <section className="mb-6 rounded-2xl border border-stroke/70 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">طلبات انضمام المعلمين</h2>
          <p className="mt-1 text-sm text-ink-muted">راجع بيانات المتقدمين وحدد الإجراء المناسب.</p>
          {paging && !loading && (
            <p className="mt-1 text-xs text-ink-muted">
              {countLabel(paging.totalCount, nounForms.request)}
            </p>
          )}
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-stroke px-3 py-2 text-sm font-semibold disabled:opacity-50"
        >
          {loading ? <LoaderCircle className="animate-spin" size={15} /> : <RefreshCw size={15} />} تحديث
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading && rows.length === 0 ? (
        <div className="grid place-items-center py-16 text-ink-muted">
          <LoaderCircle className="animate-spin" />
          <span className="mt-2 text-sm">جارٍ تحميل الطلبات</span>
        </div>
      ) : rows.length === 0 ? (
        <div className="py-14 text-center text-sm text-ink-muted">لا توجد طلبات انضمام حتى الآن.</div>
      ) : (
        <div className="mt-5 grid gap-3">
          {rows.map((row) => {
            const id = String(row.id)
            const status = statusOf(row)
            const composingHere = composing?.id === id

            return (
              <article key={id} className="rounded-xl border border-stroke/80 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold">{nameOf(row)}</h3>
                    <p className="mt-1 text-sm text-ink-muted">
                      {String(row.specialization || "تخصص غير محدد")} · {String(row.email ?? "")}
                    </p>
                    <span
                      className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${chipClass(status)}`}
                    >
                      <Clock3 size={13} />
                      {statusText(status)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => open(row)}
                      aria-label={`تفاصيل الطلب المقدم من ${row.fullName}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-stroke px-3 py-2 text-xs font-semibold"
                    >
                      <Eye size={14} /> التفاصيل
                    </button>
                    {buttonsFor(row)}
                  </div>
                </div>
                {composingHere && noteForm(id)}
              </article>
            )
          })}
        </div>
      )}

      {selectedId !== null && selectedRow && (
        <div
          className="fixed inset-0 z-[1100] grid place-items-center bg-black/50 p-4"
          onClick={() => closeDialog(true)}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="تفاصيل المتقدم"
            className="max-h-[85dvh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-5 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-nuwa-base">تفاصيل الطلب</p>
                <h3 className="mt-1 text-xl font-bold">{nameOf(selectedRow)}</h3>
              </div>
              <button
                ref={closeButtonRef}
                onClick={() => closeDialog(true)}
                aria-label="إغلاق"
                className="rounded-lg p-2 hover:bg-neutral-100"
              >
                <X />
              </button>
            </div>

            {detailState === "loading" && (
              <div className="grid place-items-center py-12 text-ink-muted">
                <LoaderCircle className="animate-spin" />
                <span className="mt-2 text-sm">جارٍ تحميل التفاصيل</span>
              </div>
            )}

            {detailState === "error" && (
              <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                {detailError}{" "}
                <button onClick={() => void loadDetail(selectedId)} className="font-bold underline">
                  إعادة المحاولة
                </button>
              </div>
            )}

            {detailState === "ready" && detail && (
              <>
                {detail.image && (
                  <img
                    src={detail.image}
                    alt={`صورة ${detail.fullName}`}
                    className="mt-5 h-20 w-20 rounded-2xl object-cover"
                  />
                )}

                <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                  {detailFields
                    .filter(([, value]) => value !== null && value !== undefined && value !== "")
                    .map(([key, value]) => (
                      <div
                        key={key}
                        className={`rounded-xl bg-[#f6f8f6] p-3 ${
                          key === "bio" || key === "experience" ? "sm:col-span-2" : ""
                        }`}
                      >
                        <dt className="text-xs text-ink-muted">{labels[key] ?? key}</dt>
                        <dd className="mt-1 whitespace-pre-wrap break-words text-sm font-medium">
                          {fieldText(key, value)}
                        </dd>
                      </div>
                    ))}
                </dl>

                {error && detailState === "ready" && (
                  <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                    {error}
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stroke pt-4">
                  <span className="text-sm font-bold text-ink-muted">الإجراء:</span>
                  {buttonsFor(detail)}
                </div>
                {noteForm(selectedId)}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
