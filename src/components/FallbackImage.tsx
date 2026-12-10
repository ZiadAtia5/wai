import { useEffect, useState, type ReactNode } from "react"

interface FallbackImageProps {
  src: string
  alt?: string
  className?: string
  width?: number
  height?: number
  loading?: "lazy" | "eager"
  fetchPriority?: "high" | "low" | "auto"
  /** What to show when the file is missing or the request fails. */
  fallback: ReactNode
}

/**
 * An <img> that never shows the browser's broken-image glyph: when the file is
 * gone (a stale /uploads URL after a redeploy) it renders the caller's
 * placeholder instead. Kept in one place so every card behaves the same.
 */
export default function FallbackImage({
  src,
  alt = "",
  className,
  width,
  height,
  loading = "lazy",
  fetchPriority,
  fallback,
}: FallbackImageProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => setFailed(false), [src])

  if (!src || failed) return <>{fallback}</>

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={() => setFailed(true)}
    />
  )
}
