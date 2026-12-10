import { formatNumber } from "./format"

/**
 * EGP amounts in one shape: Western digits, no forced decimals, and the
 * currency word after the number inside a first-strong isolate. The isolate is
 * what keeps the amount together in an RTL paragraph, so the currency word can
 * no longer jump to the wrong side of the digits.
 */
export function formatEgp(value: unknown): string {
  const amount = Number(value)

  if (!Number.isFinite(amount) || amount <= 0) return "مجانية"

  const formatted = formatNumber(amount, {
    minimumFractionDigits: 0,

    maximumFractionDigits: 2,
  })

  return `\u2068${formatted} ج.م.\u2069`
}
