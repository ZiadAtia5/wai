import { useEffect, useState } from "react"

import { formatNumber } from "../../utils/format"

/**
 * Numbers and bars animate once, on mount. They used to wait for an
 * IntersectionObserver hit, so any metric that started below the fold rendered
 * as ٠ (and an empty bar) until it was scrolled into view, which made two
 * different values look identical.
 */
export function AnimatedNumber({
  value,
  className,
}: {
  value: string | number
  className?: string
}) {
  const raw = String(value)

  const normalized = raw
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/٬/g, ",")
    .replace(/٫/g, ".")

  const match = normalized.match(/-?\d[\d,.]*/)

  const target = match ? Number(match[0].replace(/,/g, "")) : null

  const prefix = match ? normalized.slice(0, match.index) : ""

  const suffix = match
    ? normalized.slice((match.index ?? 0) + match[0].length)
    : ""

  const [current, setCurrent] = useState<number | null>(null)

  useEffect(() => {
    if (target === null || !Number.isFinite(target)) return

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCurrent(target)

      return
    }

    let frame = 0

    let startTime = 0

    const duration = 900

    const animate = (time: number) => {
      if (!startTime) startTime = time

      const progress = Math.min((time - startTime) / duration, 1)

      const eased = 1 - Math.pow(1 - progress, 3)

      setCurrent(target * eased)

      if (progress < 1) frame = window.requestAnimationFrame(animate)
    }

    frame = window.requestAnimationFrame(animate)

    return () => window.cancelAnimationFrame(frame)
  }, [target])

  if (target === null || !Number.isFinite(target)) {
    return <span className={className}>{raw}</span>
  }

  const shown = Number.isInteger(target)
    ? Math.round(current ?? target)
    : Number((current ?? target).toFixed(1))

  return (
    <span className={className}>
      {prefix}
      {formatNumber(shown, {
        maximumFractionDigits: Number.isInteger(target) ? 0 : 1,
      })}
      {suffix}
    </span>
  )
}

export function AnimatedBar({
  value,
  className,
}: {
  value: number
  className: string
}) {
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches

  const [mounted, setMounted] = useState(reduceMotion)

  useEffect(() => {
    if (reduceMotion) {
      setMounted(true)

      return
    }

    const frame = window.requestAnimationFrame(() => setMounted(true))

    return () => window.cancelAnimationFrame(frame)
  }, [reduceMotion])

  return (
    <div
      className={className}
      style={{
        width: `${mounted ? Math.max(0, Math.min(value, 100)) : 0}%`,

        transition: reduceMotion
          ? "none"
          : "width 900ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    />
  )
}
