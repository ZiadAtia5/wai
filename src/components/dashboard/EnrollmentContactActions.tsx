import {
  CheckCircle2,
  LoaderCircle,
  MessageCircle,
  Phone,
  Send,
  X,
} from "lucide-react"

function whatsappPhone(phone: string): string {
  let digits = phone.replace(/\D/g, "")

  if (digits.startsWith("00")) digits = digits.slice(2)

  if (digits.startsWith("0")) digits = `20${digits.slice(1)}`

  return digits
}

export default function EnrollmentContactActions({
  phone,

  loading,

  error,

  onRetry,

  onPrimaryAction,

  primaryLabel,

  primaryLoading = false,

  primaryDisabled = false,

  pending = false,

  complete = false,

  whatsappMessage,
}: {
  phone: string

  loading: boolean

  error?: string

  onRetry?: () => void

  onPrimaryAction: () => void

  primaryLabel: string

  primaryLoading?: boolean

  primaryDisabled?: boolean

  pending?: boolean

  complete?: boolean

  whatsappMessage: string
}) {
  const normalizedPhone = whatsappPhone(phone)

  return (
    <>
      {loading ? (
        <div
          aria-live="polite"
          className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-stroke bg-canvas/60 text-sm font-semibold text-ink-muted"
        >
          <LoaderCircle size={17} className="animate-spin" />
          جارٍ تحميل رقم التواصل...
        </div>
      ) : phone ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-900/10 bg-emerald-50/70 px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-ink-muted">
            <Phone size={15} className="shrink-0 text-nuwa-base" />
            رقم المعلم
          </span>
          <a
            href={`tel:${phone.replace(/[^\d+]/g, "")}`}
            dir="ltr"
            className="truncate text-sm font-bold tabular-nums text-ink transition hover:text-nuwa-base"
          >
            {phone}
          </a>
        </div>
      ) : (
        <div
          role={error ? "alert" : "status"}
          className={`rounded-xl border p-3 text-xs leading-5 ${
            error
              ? "border-danger/20 bg-danger-light text-danger"
              : "border-warning/25 bg-warning-light text-ink"
          }`}
        >
          {error ||
            "لم يضف المعلم رقم واتساب للتواصل بعد. يرجى المحاولة لاحقاً أو التواصل مع إدارة المنصة."}
          {error && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="ms-2 font-bold underline"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={onPrimaryAction}
          disabled={primaryDisabled || primaryLoading}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold transition duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
            pending
              ? "border-danger/20 bg-danger-light text-danger hover:bg-danger/10 focus-visible:ring-danger/30"
              : "border-nuwa-base bg-nuwa-base text-white shadow-sm shadow-nuwa-base/15 hover:bg-nuwa-deep focus-visible:ring-nuwa-bright"
          }`}
        >
          {primaryLoading ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : pending ? (
            <X size={16} />
          ) : complete ? (
            <CheckCircle2 size={16} />
          ) : (
            <Send size={15} />
          )}
          {primaryLabel}
        </button>

        {phone && normalizedPhone ? (
          <a
            href={`https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#25d366]/45 bg-[#effcf3] px-3 py-2 text-sm font-bold text-[#087443] transition duration-200 hover:-translate-y-0.5 hover:border-[#25d366] hover:bg-[#e2f8e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25d366] focus-visible:ring-offset-2"
          >
            <MessageCircle size={17} className="text-[#128c4b]" />
            تواصل عبر واتساب
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-stroke bg-canvas/60 px-3 py-2 text-sm font-bold text-ink-muted opacity-80"
          >
            <MessageCircle size={17} />
            واتساب غير متاح
          </button>
        )}
      </div>
    </>
  )
}
