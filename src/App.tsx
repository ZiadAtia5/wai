import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react"

import { AnimatePresence, MotionConfig } from "framer-motion"

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom"

import { getAuthToken } from "./api/client"

import { clearApiQueryCache } from "./hooks/useApiQuery"

import { clearPendingEnrollments } from "./utils/pendingEnrollments"

import type { NavigateFn, NavigateParams, View } from "./types"

import PublicNavbar from "./components/layout/PublicNavbar"
import NotFoundPage from "./pages/NotFoundPage"

import PlatformFooter from "./components/layout/PlatformFooter"

import PageTransition from "./components/motion/PageTransition"

import { PublicCatalogPageSkeleton } from "./components/loading/SkeletonLayouts"

import { LandingPageSkeleton } from "./pages/landing/components/LandingSkeletons"

const LandingPage = lazy(() => import("./pages/landing/LandingPage"))

const AuthPage = lazy(() => import("./pages/AuthPage"))

const PublicCoursesPage = lazy(() => import("./pages/PublicCoursesPage"))

const CourseDetailsPage = lazy(() => import("./pages/CourseDetailsPage"))

const PublicTeachersPage = lazy(() => import("./pages/PublicTeachersPage"))

const TeacherPlatformPage = lazy(() => import("./pages/TeacherPlatformPage"))

const DashboardPage = lazy(() => import("./pages/DashboardPage"))
import TeacherApplicationPage from "./pages/TeacherApplicationPage"

function PublicPageFallback({
  kind = "course",

  catalog = false,

  landing = false,
}: {
  kind?: "course" | "person"

  catalog?: boolean

  landing?: boolean
}) {
  if (landing) {
    return <LandingPageSkeleton />
  }

  if (catalog) {
    return <PublicCatalogPageSkeleton kind={kind} />
  }

  return null
}

function pageDirection(from: View, to: View): -1 | 0 | 1 {
  if (from === "public:courses" && to === "public:course-detail") return 1

  if (from === "public:course-detail" && to === "public:courses") return -1

  return 0
}

interface AppRoute {
  view: View

  courseId?: string

  teacherId?: string

  section?: string
}

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function appBasePath(): string {
  return new URL(
    import.meta.env.BASE_URL,

    window.location.origin,
  ).pathname.replace(/\/+$/, "")
}

function stripBasePath(pathname: string): string {
  const base = appBasePath()

  const withoutBase =
    base && pathname.toLowerCase().startsWith(base.toLowerCase())
      ? pathname.slice(base.length)
      : pathname

  return withoutBase.startsWith("/") ? withoutBase : `/${withoutBase}`
}

/** Reads the current screen out of the address bar. */
export function routeFromPath(pathname: string): AppRoute {
  const segments = stripBasePath(pathname)
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean)

  if (segments.length === 0) return { view: "landing" }

  const [first, second, third, fourth] = segments

  if (first === "login") return { view: "login" }

  if (first === "register") return { view: "register" }

  if (first === "courses") {
    return second
      ? { view: "public:course-detail", courseId: decodeSegment(second) }
      : { view: "public:courses" }
  }

  if (first === "teachers") {
    if (second === "apply") return { view: "teacher:application" }
    if (!second) return { view: "public:teachers" }

    if (third === "course" && fourth) {
      return {
        view: "public:course-detail",

        teacherId: decodeSegment(second),

        courseId: decodeSegment(fourth),
      }
    }

    return { view: "teacher:platform", teacherId: decodeSegment(second) }
  }

  if (first === "dashboard") {
    return {
      view: "dashboard",

      section: second ? decodeSegment(second) : undefined,
    }
  }

  return { view: "landing" }
}

function withSearch(path: string, search?: string): string {
  const value = search?.trim()

  return value ? `${path}?search=${encodeURIComponent(value)}` : path
}

function pathFor(
  view: View,
  params: NavigateParams | undefined,
  route: AppRoute,
  requestedFrom: unknown,
): string {
  switch (view) {
    case "login":
      return "/login"

    case "register":
      return "/register"

    case "public:courses":
      return withSearch("/courses", params?.search)

    case "public:teachers":
      return withSearch("/teachers", params?.search)

    case "teacher:application":
      return "/teachers/apply"

    case "public:course-detail": {
      const courseId = params?.courseId ?? route.courseId

      const teacherId = params?.teacherId ?? route.teacherId

      if (!courseId) return "/courses"

      return teacherId
        ? `/teachers/${encodeURIComponent(teacherId)}/course/${encodeURIComponent(courseId)}`
        : `/courses/${encodeURIComponent(courseId)}`
    }

    case "teacher:platform": {
      const teacherId = params?.teacherId ?? route.teacherId

      return teacherId ? `/teachers/${encodeURIComponent(teacherId)}` : "/teachers"
    }

    case "dashboard": {
      const section = params?.section ?? route.section

      if (!section) {
        // A guarded screen the visitor asked for before signing in wins over
        // the dashboard's own default section.
        if (typeof requestedFrom === "string" && requestedFrom.startsWith("/dashboard"))
          return requestedFrom

        return "/dashboard"
      }

      return `/dashboard/${encodeURIComponent(section)}`
    }

    default:
      return "/"
  }
}

function AppLayout() {
  const location = useLocation()

  const routerNavigate = useNavigate()

  const backgroundLocation = (location.state as { backgroundLocation?: typeof location } | null)?.backgroundLocation
  const isTeacherApplicationModal =
    location.pathname.replace(/\/+$/, "") === "/teachers/apply" &&
    Boolean(backgroundLocation)
  const pageLocation = isTeacherApplicationModal ? backgroundLocation! : location

  useLayoutEffect(() => {
    if (location.pathname === "/register" || location.pathname === "/login") {
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
      window.scrollTo({ top: 0, left: 0, behavior: "instant" })
    }
  }, [location.key, location.pathname])

  const route = useMemo(
    () => routeFromPath(pageLocation.pathname),
    [pageLocation.pathname],
  )

  const view = route.view

  const previousViewRef = useRef<View>(view)

  const direction = pageDirection(previousViewRef.current, view)

  useEffect(() => {
    previousViewRef.current = view
  }, [view])

  useEffect(() => {
    const canonicalUrl = new URL(
      window.location.pathname,

      window.location.origin,
    ).toString()

    const canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    )

    const openGraphUrl = document.querySelector<HTMLMetaElement>(
      'meta[property="og:url"]',
    )

    if (canonical) canonical.href = canonicalUrl

    if (openGraphUrl) openGraphUrl.content = canonicalUrl
  }, [location.pathname, location.search])

  useEffect(() => {
    const handleExpiredSession = () => {
      clearApiQueryCache()

      clearPendingEnrollments()

      routerNavigate("/login", { replace: true })
    }

    window.addEventListener("eduhub:auth-expired", handleExpiredSession)

    return () =>
      window.removeEventListener("eduhub:auth-expired", handleExpiredSession)
  }, [routerNavigate])

  const navigate: NavigateFn = (nextView, params) => {
    const target = pathFor(
      nextView,
      params,
      route,
      (location.state as { from?: unknown } | null)?.from,
    )

    if (params?.returnTo) {
      routerNavigate(target, { state: { from: params.returnTo } })

      return
    }

    if (nextView === "dashboard" && !getAuthToken()) {
      routerNavigate("/login", { state: { from: target } })

      return
    }

    if (target === `${location.pathname}${location.search}`) return

    if (nextView === "register" || nextView === "login") {
      window.scrollTo({ top: 0, behavior: "instant" })
    }

    routerNavigate(target, {
      replace: Boolean(params?.replace),
      state:
        nextView === "teacher:application"
          ? { backgroundLocation: location }
          : undefined,
    })
  }

  const requestedFrom =
    typeof (location.state as { from?: unknown } | null)?.from === "string"
      ? ((location.state as { from: string }).from as string)
      : undefined

  return (
    <div
      className="min-h-screen bg-canvas text-ink"
      style={{
        fontFamily:
          "'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, sans-serif",
      }}
    >
      {route.view !== "dashboard" && route.view !== "teacher:application" && (
        <PublicNavbar currentView={view} navigate={navigate} />
      )}
      <MotionConfig reducedMotion="user">
        <div className={route.view === "dashboard" || route.view === "teacher:application" ? undefined : "pt-24"}>
          <AnimatePresence
            mode="wait"
            initial={false}
            onExitComplete={() =>
              window.scrollTo({
                top: 0,
                left: 0,
                behavior:
                  window.location.pathname === "/login" ||
                  window.location.pathname === "/register"
                    ? "instant"
                    : view === "public:courses" ||
                        view === "public:teachers" ||
                        view === "public:course-detail"
                      ? "instant"
                      : "smooth",
              })
            }
          >
            <PageTransition
              key={view === "dashboard" ? "dashboard" : pageLocation.pathname}
              direction={direction}
              animatePage={
                view !== "dashboard" &&
                view !== "login" &&
                view !== "register" &&
                view !== "public:courses" &&
                view !== "public:teachers" &&
                view !== "public:course-detail"
              }
            >
              <div className={view === "landing" ? "-mt-24" : undefined}>
                <Suspense
                  fallback={
                    <PublicPageFallback
                      kind={view === "public:teachers" ? "person" : "course"}
                      catalog={
                        view === "public:courses" || view === "public:teachers"
                      }
                      landing={view === "landing"}
                    />
                  }
                >
                  <Routes location={pageLocation}>
                    <Route
                      path="/"
                      element={<LandingPage navigate={navigate} />}
                    />

                    <Route
                      path="/login"
                      element={
                        <AuthPage
                          mode="login"
                          navigate={navigate}
                          returnTo={requestedFrom}
                        />
                      }
                    />

                    <Route
                      path="/register"
                      element={
                        <AuthPage
                          mode="register"
                          navigate={navigate}
                          returnTo={requestedFrom}
                        />
                      }
                    />

                    <Route
                      path="/courses"
                      element={<PublicCoursesPage navigate={navigate} />}
                    />

                    <Route
                      path="/courses/:courseId"
                      element={<CourseDetailRoute navigate={navigate} />}
                    />

                    <Route
                      path="/teachers"
                      element={<PublicTeachersPage navigate={navigate} />}
                    />

                    <Route path="/teachers/apply" element={<TeacherApplicationPage />} />

                    <Route
                      path="/teachers/:teacherId"
                      element={<TeacherPlatformRoute navigate={navigate} />}
                    />

                    <Route
                      path="/teachers/:teacherId/course/:courseId"
                      element={<CourseDetailRoute navigate={navigate} />}
                    />

                    <Route
                      path="/dashboard"
                      element={
                        <DashboardRoute
                          navigate={navigate}
                          requestedFrom={requestedFrom}
                        />
                      }
                    />

                    <Route
                      path="/dashboard/:section"
                      element={
                        <DashboardRoute
                          navigate={navigate}
                          requestedFrom={requestedFrom}
                        />
                      }
                    />

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
                {route.view !== "dashboard" && route.view !== "teacher:application" && <PlatformFooter navigate={navigate} />}
              </div>
            </PageTransition>
          </AnimatePresence>
          {isTeacherApplicationModal && (
            <Suspense fallback={null}>
              <TeacherApplicationPage onClose={() => routerNavigate(-1)} />
            </Suspense>
          )}
        </div>
      </MotionConfig>
    </div>
  )
}

function CourseDetailRoute({ navigate }: { navigate: NavigateFn }) {
  const { courseId, teacherId } = useParams()

  if (!courseId) return <Navigate to="/courses" replace />

  return (
    <CourseDetailsPage
      courseId={courseId}
      teacherId={teacherId}
      navigate={navigate}
      onBack={
        teacherId
          ? () =>
              navigate("teacher:platform", {
                teacherId,
              })
          : undefined
      }
    />
  )
}

function TeacherPlatformRoute({ navigate }: { navigate: NavigateFn }) {
  const { teacherId } = useParams()

  if (!teacherId) return <Navigate to="/teachers" replace />

  return <TeacherPlatformPage teacherId={teacherId} navigate={navigate} />
}

function DashboardRoute({
  navigate,
  requestedFrom,
}: {
  navigate: NavigateFn
  requestedFrom?: string
}) {
  const location = useLocation()

  const { section } = useParams()

  if (!getAuthToken()) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: requestedFrom ?? location.pathname }}
      />
    )
  }

  return <DashboardPage navigate={navigate} section={section} />
}

export default function App() {
  return (
    <BrowserRouter basename={appBasePath() || "/"}>
      <AppLayout />
    </BrowserRouter>
  )
}
