import { getPublicTeachers } from "../api/catalog"

import { teachersApi } from "../api/endpoints"

import PublicCatalogPage from "./PublicCatalogPage"

import type { NavigateFn } from "../types"
import { UserPlus } from "lucide-react"

export default function PublicTeachersPage({
  navigate,
}: {
  navigate: NavigateFn
}) {
  return (
    <>
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => navigate("teacher:application")}
          className="inline-flex items-center gap-2 rounded-xl bg-nuwa-base px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-nuwa-deep active:scale-[0.98]"
        >
          <UserPlus size={18} /> انضم كمعلم
        </button>
      </div>
    </div>
    <PublicCatalogPage
      title="المعلمون"
      description="تعرّف على معلمي منصة وَعي واستكشف دوراتهم التعليمية."
      emptyMessage="لا توجد ملفات معلمين متاحة حالياً."
      load={getPublicTeachers}
      loadRelated={(id) => teachersApi.courses(id)}
      personCards
      navigate={navigate}
    />
    </>
  )
}
