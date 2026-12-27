export class ApiError extends Error {
  constructor(
    message: string,

    readonly status?: number,
  ) {
    super(message)

    this.name = "ApiError"
  }
}

const REQUEST_TIMEOUT_MS = 15_000

const AUTH_TOKEN_KEY = "eduhub.auth.token"
export type AuthMetadataKey = "eduhub.auth.role" | "eduhub.auth.name" | "eduhub.auth.image"

export function setAuthMetadata(key: AuthMetadataKey, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Persistent metadata is optional.
  }
  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // Metadata is a convenience; it should never block sign-in.
  }
}

export function clearAuthMetadata(key: AuthMetadataKey): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Continue clearing session storage when persistent storage is unavailable.
  }
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Continue clearing the in-memory session when storage is unavailable.
  }
}

function tokenIsExpired(token: string): boolean {
  const payload = token.split(".")[1]
  if (!payload) return false

  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/")
    const decoded = JSON.parse(atob(normalized)) as { exp?: unknown }
    return typeof decoded.exp === "number" && decoded.exp * 1000 <= Date.now()
  } catch {
    return false
  }
}

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null

  try {
    const stored =
      window.localStorage.getItem(AUTH_TOKEN_KEY) ??
      window.sessionStorage.getItem(AUTH_TOKEN_KEY)
    if (!stored) return null
    if (tokenIsExpired(stored)) {
      window.localStorage.removeItem(AUTH_TOKEN_KEY)
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
      return null
    }
    window.localStorage.setItem(AUTH_TOKEN_KEY, stored)
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
    return stored
  } catch {
    return null
  }
}

let authToken: string | null = readStoredToken()

if (typeof window !== "undefined") {
  try {
    for (const key of [
      "eduhub.auth.role",
      "eduhub.auth.name",
      "eduhub.auth.image",
    ]) {
      const value =
        window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key)
      if (value) {
        window.localStorage.setItem(key, value)
        window.sessionStorage.setItem(key, value)
      }
    }
  } catch {
    // Keep the in-memory session usable when browser storage is unavailable.
  }
}

type ApiRequestOptions = RequestInit & { skipAuth?: boolean }

export function getAuthToken(): string | null {
  return authToken
}

export function setAuthToken(token: string): void {
  const normalizedToken = token.trim()

  if (!normalizedToken) {
    throw new ApiError("لم يرسل الخادم رمز جلسة صالحاً.")
  }

  authToken = normalizedToken
  try {
    window.localStorage.setItem(AUTH_TOKEN_KEY, normalizedToken)
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // Keep the current tab signed in if persistent storage is blocked.
  }
}

export function clearAuthToken(): void {
  authToken = null

  try {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // The in-memory token is still cleared if browser storage is unavailable.
  }
}

function getApiBaseUrl(): string {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL
  const migratedUrl = configuredUrl?.replace(
    /^https:\/\/manhaghub\.runasp\.net(?=\/|$)/i,
    "https://manhaghub2.runasp.net",
  )
  const baseUrl = (migratedUrl || "https://manhaghub2.runasp.net/api")
    .trim()
    .replace(/\/+$/, "")

  try {
    const parsedUrl = new URL(baseUrl)

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error("Unsupported API protocol")
    }

    return baseUrl
  } catch {
    throw new ApiError("إعداد عنوان الخادم غير صالح.")
  }
}

export function resolveApiAssetUrl(path: string): string {
  const trimmedPath = path.trim()

  if (/^(?:data:image\/|blob:)/i.test(trimmedPath)) return trimmedPath

  let url: URL

  try {
    const apiUrl = new URL(getApiBaseUrl())

    const baseUrl = `${apiUrl.origin}/`

    url = new URL(trimmedPath, baseUrl)
  } catch {
    throw new ApiError("مسار ملف الخادم غير صالح.")
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiError("بروتوكول ملف الخادم غير مدعوم.")
  }

  return url.toString()
}

export function uploadToSignedUrl(
  signedUrl: string,
  file: File,
  method: string,
  headers: Record<string, string>,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let target: URL
    try {
      const apiOrigin = `${new URL(getApiBaseUrl()).origin}/`
      target = new URL(signedUrl, apiOrigin)
    } catch {
      reject(new ApiError("رابط رفع الفيديو الذي أرسله الخادم غير صالح."))
      return
    }

    if (target.protocol !== "https:" || target.username || target.password) {
      reject(new ApiError("رابط تخزين الفيديو غير آمن أو غير مدعوم."))
      return
    }

    const request = new XMLHttpRequest()
    request.open(method.toUpperCase(), target.toString())
    request.timeout = 20 * 60 * 1000

    Object.entries(headers).forEach(([name, value]) => {
      request.setRequestHeader(name, value)
    })

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(
          Math.min(99, Math.round((event.loaded / event.total) * 100)),
        )
      }
    }

    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onProgress?.(100)
        resolve()
      } else if (request.status === 0) {
        reject(new ApiError("انقطع الاتصال أثناء رفع الفيديو. حاول مرة أخرى."))
      } else {
        reject(
          new ApiError(
            `تعذر رفع الفيديو إلى التخزين (HTTP ${request.status}).`,
            request.status,
          ),
        )
      }
    }

    request.onerror = () =>
      reject(new ApiError("انقطع الاتصال أثناء رفع الفيديو. حاول مرة أخرى."))
    request.ontimeout = () =>
      reject(new ApiError("استغرق رفع الفيديو وقتًا طويلًا وانتهت المهلة."))
    request.onabort = () => reject(new ApiError("تم إيقاف رفع الفيديو."))
    request.send(file)
  })
}

export function resolveApiImageUrl(path: string, width = 1280): string {
  // A record without a picture carries an empty path. Resolving it would ask the
  // API root for an image, fail, and only then show the caller's fallback.
  if (!path.trim()) return "";

  const resolvedUrl = resolveApiAssetUrl(path)

  try {
    const url = new URL(resolvedUrl)

    if (
      url.hostname !== "res.cloudinary.com" ||
      !url.pathname.includes("/image/upload/") ||
      url.searchParams.has("signature") ||
      url.searchParams.has("__cld_token__")
    ) {
      return resolvedUrl
    }

    const segments = url.pathname.split("/")

    const uploadIndex = segments.indexOf("upload")

    if (uploadIndex < 0) return resolvedUrl

    const remainingSegments = segments.slice(uploadIndex + 1)

    if (remainingSegments.some((segment) => segment.startsWith("s--"))) {
      return resolvedUrl
    }

    const existingOptions = remainingSegments.flatMap((segment) =>
      segment.split(","),
    )

    const safeWidth = Math.min(2400, Math.max(64, Math.round(width)))

    const transformations = [
      existingOptions.includes("f_auto") ? null : "f_auto",

      existingOptions.includes("q_auto") ? null : "q_auto",

      existingOptions.some((option) => /^w_\d+$/.test(option))
        ? null
        : `w_${safeWidth}`,

      existingOptions.some((option) => option.startsWith("c_"))
        ? null
        : "c_limit",
    ].filter((option): option is string => option !== null)

    if (transformations.length) {
      segments.splice(uploadIndex + 1, 0, transformations.join(","))

      url.pathname = segments.join("/")
    }

    if (url.protocol === "http:") url.protocol = "https:"

    return url.toString()
  } catch {
    return resolvedUrl
  }
}

export function isSecureApiConfigured(): boolean {
  try {
    return new URL(getApiBaseUrl()).protocol === "https:"
  } catch {
    return false
  }
}

export async function apiRequest<T>(
  path: string,

  options: ApiRequestOptions = {},

  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const { skipAuth = false, ...requestOptions } = options

  const baseUrl = getApiBaseUrl()

  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new ApiError("مسار الطلب غير صالح.")
  }

  const apiUrlObject = new URL(baseUrl)

  // التحقق مما إذا كان سيرفر الـ API نفسه شغال على اللوكل

  const isApiLocalhost =
    apiUrlObject.hostname === "localhost" ||
    apiUrlObject.hostname === "127.0.0.1"

  if (isApiLocalhost && import.meta.env.PROD) {
    throw new ApiError("إعداد الخادم المحلي غير مسموح في بيئة الإنتاج.")
  }

  // لا تسمح بإرسال أي بيانات أو رموز جلسات إلى API خارجي عبر اتصال غير مشفر.

  if (apiUrlObject.protocol !== "https:" && !isApiLocalhost) {
    throw new ApiError("تم إيقاف الاتصال لأن اتصال الخادم غير مشفر.")
  }

  const controller = new AbortController()

  const timeout = window.setTimeout(
    () => controller.abort(),

    timeoutMs,
  )

  const headers = new Headers(requestOptions.headers)

  const token = getAuthToken()

  if (!skipAuth && token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`)
  }

  if (
    requestOptions.body &&
    !(requestOptions.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json")
  }

  headers.set("Accept", "application/json")

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...requestOptions,

      headers,

      signal: controller.signal,

      mode: "cors",

      credentials: "omit",
    })

    if (!response.ok) {
      if (response.status === 401 && !skipAuth) {
        clearAuthToken()

        for (const key of [
          "eduhub.auth.role",
          "eduhub.auth.name",
          "eduhub.auth.image",
        ] as const)
          clearAuthMetadata(key)

        window.dispatchEvent(new Event("eduhub:auth-expired"))
      }

      let message = getHttpErrorMessage(response.status)

      try {
        const payload: unknown = await response.json()

        if (typeof payload === "object" && payload !== null) {
          const body = payload as Record<string, unknown>

          const candidate =
            body.message ?? body.detail ?? body.title ?? body.error

          if (
            typeof candidate === "string" &&
            candidate.trim() &&
            !(
              response.status === 403 &&
              /^(forbidden|access denied|not authorized)$/i.test(
                candidate.trim(),
              )
            )
          ) {
            message = candidate
          } else if (body.errors && typeof body.errors === "object") {
            const details = Object.values(
              body.errors as Record<string, unknown>,
            )
              .flatMap((value) => (Array.isArray(value) ? value : [value]))
              .filter((value): value is string => typeof value === "string")
            if (details.length) message = details.join(" ")
          }
        }
      } catch {
        // Keep the status-specific message when the API has no JSON error body.
      }

      throw new ApiError(message, response.status)
    }

    if (response.status === 204) return undefined as T

    const responseText = await response.text()

    if (!responseText) return undefined as T

    try {
      return JSON.parse(responseText) as T
    } catch {
      throw new ApiError("استجابة الخادم ليست بصيغة JSON متوقعة.")
    }
  } catch (error) {
    if (error instanceof ApiError) throw error

    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("انتهت مهلة الاتصال بالخادم.")
    }

    throw new ApiError("تعذر الاتصال بالخادم. تحقق من الاتصال وحاول مجدداً.")
  } finally {
    window.clearTimeout(timeout)
  }
}

function getHttpErrorMessage(status: number): string {
  if (status === 401) return "يلزم تسجيل الدخول للوصول إلى هذه البيانات."

  if (status === 403)
    return "حسابك الحالي لا يملك صلاحية هذا الإجراء. تأكد من تسجيل الدخول بالحساب الصحيح وأن الدرس أو الدورة تابعان له."

  if (status === 404) return "المورد المطلوب غير موجود."

  if (status === 422) return "تحقق من البيانات المدخلة ثم حاول مجدداً."

  if (status === 429) return "طلبات كثيرة. انتظر قليلاً ثم حاول مجدداً."

  if (status >= 500) return "حدث خطأ في الخادم. حاول مجدداً لاحقاً."

  return "تعذر إكمال الطلب إلى الخادم."
}
