import toast from "react-hot-toast"

/**
 * The API explains every 400/409 in its own `message` field, and that reason is
 * the only thing that tells people what to fix. Surface it as-is and keep the
 * generic sentence for the case where the response carried no message at all.
 */
export function arabicErrorMessage(
  error: unknown,

  fallback = "تعذر إتمام العملية. حاول مرة أخرى.",
) {
  const message =
    typeof error === "string"
      ? error.trim()
      : error instanceof Error
        ? error.message.trim()
        : ""

  return message || fallback
}

export function notifySuccess(message: string) {
  toast.success(message)
}

export function notifyError(error: unknown, fallback?: string) {
  toast.error(arabicErrorMessage(error, fallback))
}
