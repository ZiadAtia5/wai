import { Link } from "react-router-dom"

/**
 * Shown for any address the router has no route for, instead of sending the
 * person to the home page without a word.
 */
export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-[70vh] w-full max-w-7xl flex-col items-center justify-center px-5 py-16 text-center"
    >
      <p
        dir="ltr"
        className="text-7xl font-black tracking-tight text-nuwa-base sm:text-8xl"
      >
        404
      </p>
      <h1 className="mt-4 text-2xl font-bold text-ink sm:text-3xl">
        الصفحة غير موجودة
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-ink-muted">
        العنوان الذي فتحته لا يطابق أي صفحة في المنصة. ربما تغيّر رابط الصفحة
        أو حُذفت.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-nuwa-base px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-nuwa-deep"
        >
          العودة إلى الرئيسية
        </Link>
        <Link
          to="/courses"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-nuwa-base/30 bg-white px-5 py-2.5 text-sm font-bold text-nuwa-base transition hover:bg-nuwa-soft"
        >
          تصفح الدورات
        </Link>
      </div>
    </main>
  )
}
