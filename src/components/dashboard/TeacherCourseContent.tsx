import { useEffect, useRef, useState, type FormEvent } from "react"
import { createPortal } from "react-dom"

import {
  ChevronDown,
  Eye,
  ExternalLink,
  FileVideo2,
  FileText,
  Link2,
  LoaderCircle,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react"

import { ApiError, resolveApiAssetUrl } from "../../api/client"

import { useConfirmation } from "../ConfirmationProvider"
import { useDialogFocus } from "../../hooks/useDialogFocus";

import { QUESTION_TYPE_OPTIONS, questionTypeLabel } from "../../utils/questionTypes"

import { quizzesApi, teachersApi } from "../../api/endpoints"

import { Skeleton, SkeletonButton, SkeletonText } from "../Skeleton"

import LessonVideoPlayer, { youtubeVideoId } from "./LessonVideoPlayer"

import FileUploadField from "./FileUploadField"
import { countLabel, nounForms } from "../../utils/format"

type DataRecord = Record<string, unknown>

function record(value: unknown): DataRecord {
  return typeof value === "object" && value !== null ? value as DataRecord : {}
}

function records(value: unknown): DataRecord[] {
  if (!Array.isArray(value)) return []

  return value.filter(
    (item): item is DataRecord => typeof item === "object" && item !== null,
  )
}

function isVideoFile(file: File): boolean {
  return (
    file.type.toLowerCase().startsWith("video/") ||
    /\\.(mp4|m4v|webm|mov)$/i.test(file.name)
  )
}

function resourceUrl(resource: DataRecord): string {
  const file = record(
    resource.file ?? resource.attachment ?? resource.resourceFile,
  )

  const candidates = [
    resource.externalUrl,

    resource.externalLink,

    resource.fileUrl,

    resource.resourceFileUrl,

    resource.resourceUrl,

    resource.downloadUrl,

    resource.mediaUrl,

    resource.publicUrl,

    resource.storageUrl,

    resource.href,

    resource.filePath,

    resource.path,

    resource.url,

    typeof resource.file === "string" ? resource.file : undefined,

    file.downloadUrl,

    file.fileUrl,

    file.url,

    file.path,
  ]

  const value = candidates.find(
    (candidate): candidate is string =>
      typeof candidate === "string" && candidate.trim().length > 0,
  )

  return value?.trim() ?? ""
}

function unwrapRecord(value: unknown, key: string): DataRecord {
  const root = record(value)

  if (root[key] !== undefined) return record(root[key])

  const nestedData = record(root.data)

  if (nestedData[key] !== undefined) return record(nestedData[key])

  return record(root.data ?? root)
}

const control =
  "h-10 min-w-0 w-full rounded-lg border border-stroke bg-white px-3 text-sm text-ink"

const field = "grid min-w-0 gap-1 text-xs font-semibold text-ink-muted"

export default function TeacherCourseContent({
  courseId,

  onChanged,

  onFeedback,
}: {
  courseId: string

  onChanged: () => void

  onFeedback: (message: string) => void
}) {
  const confirm = useConfirmation()

  const [reload, setReload] = useState(0)

  const [course, setCourse] = useState<DataRecord | null>(null)

  const [courseLoading, setCourseLoading] = useState(true)

  const [courseError, setCourseError] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)

  const lastMutationError = useRef("")

  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(
    null,
  )

  const [openContentPanel, setOpenContentPanel] = useState<string | null>(null)

  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(
    () => new Set(),
  )

  const [videoInputModes, setVideoInputModes] =
    useState<Record<string, "upload" | "youtube" | null>>({})

  const [quizLessonId, setQuizLessonId] = useState<string | null>(null)

  const [quiz, setQuiz] = useState<DataRecord | null>(null)

  const [quizMissing, setQuizMissing] = useState(false)

  const [quizLoading, setQuizLoading] = useState(false)

  const [quizError, setQuizError] = useState("")

  const [quizModalOpen, setQuizModalOpen] = useState(false)
  const quizDialogRef = useRef<HTMLElement>(null)

  const [quizPreview, setQuizPreview] = useState<DataRecord | null>(null)

  const [quizDirty, setQuizDirty] = useState(false)

  const [addingQuestion, setAddingQuestion] = useState(false)

  const [dragQuestionIndex, setDragQuestionIndex] = useState<number | null>(
    null,
  )

  const [attempts, setAttempts] = useState<DataRecord[] | null>(null)

  useEffect(() => {
    let active = true

    setCourse(null)

    setCourseLoading(true)

    setCourseError(null)

    setQuizLessonId(null)

    setQuiz(null)

    setQuizMissing(false)

    setAddingQuestion(false)

    setAttempts(null)

    teachersApi

      .course(courseId)

      .then((result) => {
        if (active) {
          setCourse(unwrapRecord(result, "course"))

          setCourseLoading(false)
        }
      })

      .catch((cause: unknown) => {
        if (active) {
          setCourseError(
            cause instanceof Error ? cause.message : "تعذر تحميل محتوى الدورة.",
          )

          setCourseLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [courseId, reload])

  async function mutate(
    request: () => Promise<unknown>,

    message: string,

    reloadCourse = true,

    showSuccess = true,

    onSuccess?: (result: unknown) => void,
  ): Promise<boolean> {
    if (busy) return false

    setBusy(true)

    onFeedback("")

    try {
      const result = await request()

      if (showSuccess) onFeedback(message)

      if (reloadCourse) {
        setReload((value) => value + 1)

        onChanged()
      }

      onSuccess?.(result)

      return true
    } catch (cause) {
      const reason =
        cause instanceof Error && cause.message.trim()
          ? cause.message
          : "تعذر حفظ التغييرات."

      lastMutationError.current = reason

      onFeedback(reason)

      return false
    } finally {
      setBusy(false)
    }
  }

  function confirmMutation(
    title: string,

    message: string,

    request: () => Promise<unknown>,

    success: string,

    confirmText = "حذف",

    reloadCourse = true,

    showSuccess = true,

    onSuccess?: (result: unknown) => void,
  ) {
    return confirm({
      title,

      message,

      variant: "danger",

      confirmText,

      onConfirm: async () => {
        const saved = await mutate(
          request,
          success,
          reloadCourse,
          showSuccess,
          onSuccess,
        )

        if (!saved) throw new Error(lastMutationError.current || "تعذر إتمام العملية.")
      },
    })
  }

  async function createModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const formElement = event.currentTarget

    const form = new FormData(formElement)

    const body = {
      title: String(form.get("title") ?? "").trim(),

      order: Number(form.get("order")),
    }

    const saved = await mutate(
      () => teachersApi.createModule(courseId, body),

      "تمت إضافة الوحدة.",
    )

    if (saved) formElement.reset()
  }

  async function createLesson(
    moduleId: string,

    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const formElement = event.currentTarget

    const form = new FormData(formElement)

    const body = {
      title: String(form.get("title") ?? "").trim(),

      description: String(form.get("description") ?? "").trim(),

      order: Number(form.get("order")),
    }

    const saved = await mutate(
      () => teachersApi.createLesson(moduleId, body),

      "تمت إضافة الدرس.",
    )

    if (saved) formElement.reset()
  }

  async function updateModule(
    moduleId: string,

    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const title = String(
      new FormData(event.currentTarget).get("title") ?? "",
    ).trim()

    await mutate(
      () => teachersApi.updateModule(moduleId, { title }),

      "تم تحديث الوحدة.",
    )
  }

  async function updateLesson(
    lessonId: string,

    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    const body = {
      title: String(form.get("title") ?? "").trim(),

      description: String(form.get("description") ?? "").trim(),
    }

    await mutate(
      () => teachersApi.updateLesson(lessonId, body),

      "تم تحديث الدرس.",
    )
  }

  async function openQuiz(lessonId: string) {
    setQuizModalOpen(true)
    setQuizLessonId(lessonId)

    setQuiz(null)

    setQuizMissing(false)

    setQuizError("")

    setQuizLoading(true)

    try {
      const loadedQuiz = unwrapRecord(
        await quizzesApi.forTeacherLesson(lessonId),
        "quiz",
      )

      if (loadedQuiz.id === undefined && loadedQuiz.quizId === undefined) {
        setQuizMissing(true)
        return
      }

      setQuiz(loadedQuiz)
      setQuizMissing(false)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404) {
        setQuizMissing(true)
      } else {
        const message =
          cause instanceof Error ? cause.message : "تعذر تحميل الاختبار."
        setQuizMissing(false)
        setQuizError(message)
        onFeedback(message)
      }
    } finally {
      setQuizLoading(false)
    }
  }

  async function refreshQuizQuietly() {
    if (!quizLessonId) return
    const lessonId = quizLessonId
    try {
      const latest = unwrapRecord(
        await quizzesApi.forTeacherLesson(lessonId),
        "quiz",
      )
      if (
        lessonId === quizLessonId &&
        (latest.id !== undefined || latest.quizId !== undefined)
      ) {
        setQuiz(latest)
      }
    } catch {
      // Keep the in-memory quiz visible if the quiet refresh is unavailable.
    }
  }

  async function openLessonQuiz(lessonId: string) {
    setOpenContentPanel(`lesson-${lessonId}`)

    if (quizLessonId === lessonId && !quizLoading) {
      setQuizModalOpen(true)
      return
    }

    await openQuiz(lessonId)
  }

  useDialogFocus(quizDialogRef, quizModalOpen, () => setQuizModalOpen(false))

  // Unsaved quiz edits are confirmed before the tab is closed or reloaded.
  useEffect(() => {
    if (!quizDirty) return

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [quizDirty])

  async function createQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!quizLessonId) return

    if (quiz) {
      onFeedback(
        "يوجد اختبار بالفعل لهذا الدرس. لا يمكن إنشاء اختبار ثانٍ؛ يمكنك تعديل الاختبار الحالي.",
      )
      return
    }

    if (!quizMissing) {
      onFeedback("تحقق من وجود اختبار للدرس قبل بدء الإنشاء.")
      return
    }

    const form = new FormData(event.currentTarget)

    const title = String(form.get("title") ?? "").trim()

    const description = String(form.get("description") ?? "").trim()

    const passingScore = Number(form.get("passingScore"))

    const maxAttempts = Number(form.get("maxAttempts"))

    if (!title) {
      onFeedback("أدخل عنوان الاختبار.")

      return
    }

    if (!Number.isInteger(passingScore) || passingScore < 0) {
      onFeedback("أدخل درجة نجاح صحيحة كعدد صحيح لا يقل عن صفر.")

      return
    }

    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
      onFeedback("أدخل عدد محاولات صحيحًا لا يقل عن محاولة واحدة.")

      return
    }

    const body = {
      title,

      description,

      passingScore,

      maxAttempts,
    }

    if (
      await mutate(
        () =>
          quizzesApi
            .createForLesson(quizLessonId, body)
            .catch(async (cause) => {
              const mayBeDuplicate =
                cause instanceof ApiError &&
                (cause.status === 409 ||
                  cause.status === 403 ||
                  (cause.status === 400 &&
                    /quiz|اختبار|already|exists|موجود/i.test(cause.message)))

              if (mayBeDuplicate) {
                let existingQuizFound = false

                try {
                  const existingQuiz = unwrapRecord(
                    await quizzesApi.forTeacherLesson(quizLessonId),
                    "quiz",
                  )
                  existingQuizFound =
                    existingQuiz.id !== undefined ||
                    existingQuiz.quizId !== undefined
                } catch {
                  existingQuizFound = false
                }

                if (existingQuizFound) {
                  await openQuiz(quizLessonId)
                  throw new ApiError(
                    "يوجد اختبار بالفعل لهذا الدرس. تم فتح الاختبار الحالي لإدارته.",
                    409,
                  )
                }
              }

              throw cause
            }),

        "تم إنشاء الاختبار.",

        false,
      )
    ) {
      setQuizDirty(false)
      await openQuiz(quizLessonId)
    }
  }

  async function updateQuiz(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!quiz || quiz.id === undefined) return

    const form = new FormData(event.currentTarget)

    const title = String(form.get("title") ?? "").trim()
    const description = String(form.get("description") ?? "").trim()
    const passingScore = Number(form.get("passingScore"))
    const maxAttempts = Number(form.get("maxAttempts"))

    if (!title) {
      onFeedback("أدخل عنوان الاختبار.")
      return
    }

    if (!Number.isInteger(passingScore) || passingScore < 0) {
      onFeedback("أدخل درجة نجاح صحيحة كعدد صحيح لا يقل عن صفر.")
      return
    }

    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
      onFeedback("أدخل عدد محاولات صحيحًا لا يقل عن محاولة واحدة.")
      return
    }

    const body = { title, description, passingScore, maxAttempts }

    if (
      await mutate(
        () => quizzesApi.update(String(quiz.id), body),

        "تم تحديث الاختبار.",

        false,
      )
    ) {
      await openQuiz(String(quizLessonId))
    }
  }

  async function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!quiz || quiz.id === undefined) return

    const formElement = event.currentTarget

    const form = new FormData(formElement)

    const body = {
      text: String(form.get("text") ?? "").trim(),

      type: Number(form.get("type")),

      points: Number(form.get("points")),

      order: Number(form.get("order")),
    }

    if (
      await mutate(
        () => quizzesApi.addQuestion(String(quiz.id), body),

        "تمت إضافة السؤال.",

        false,

        false,

        (response) => {
          const created = unwrapRecord(response, "question")
          const hasServerId =
            created.id !== undefined || created.questionId !== undefined
          setQuiz((current) =>
            current
              ? {
                  ...current,
                  questions: [
                    ...records(current.questions),
                    {
                      ...body,
                      ...created,
                      id:
                        created.id ??
                        created.questionId ??
                        `pending-${Date.now()}`,
                    },
                  ],
                }
              : current,
          )
          if (!hasServerId) void refreshQuizQuietly()
        },
      )
    ) {
      formElement.reset()

      window.requestAnimationFrame(() => {
        document
          .querySelector<HTMLInputElement>(
            "#quiz-question-form input[name='text']",
          )
          ?.focus()
      })
    }
  }

  async function addOption(
    questionId: string,

    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    const formElement = event.currentTarget

    const form = new FormData(formElement)

    const body = {
      text: String(form.get("text") ?? "").trim(),

      isCorrect: form.get("isCorrect") === "on",

      order: Number(form.get("order")),
    }

    if (
      await mutate(
        () => quizzesApi.addOption(questionId, body),

        "تمت إضافة الاختيار.",

        false,

        false,

        (response) => {
          const created = unwrapRecord(response, "option")
          const hasServerId =
            created.id !== undefined || created.optionId !== undefined
          setQuiz((current) =>
            current
              ? {
                  ...current,
                  questions: records(current.questions).map((question) =>
                    String(question.id) === questionId
                      ? {
                          ...question,
                          options: [
                            ...records(question.options),
                            {
                              ...body,
                              ...created,
                              id:
                                created.id ??
                                created.optionId ??
                                `pending-${Date.now()}`,
                            },
                          ],
                        }
                      : question,
                  ),
                }
              : current,
          )
          if (!hasServerId) void refreshQuizQuietly()
        },
      )
    ) {
      formElement.reset()

      window.requestAnimationFrame(() => {
        const nextOption = document.querySelector<HTMLInputElement>(
          `#quiz-option-form-${CSS.escape(questionId)} input[name='text']`,
        )
        nextOption?.closest(".quiz-question-card")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        })
        nextOption?.focus({ preventScroll: true })
      })
    }
  }

  async function moveModule(
    modules: DataRecord[],

    index: number,

    offset: number,
  ) {
    const target = index + offset

    if (target < 0 || target >= modules.length) return

    const reordered = [...modules]
    ;[reordered[index], reordered[target]] = [
      reordered[target],

      reordered[index],
    ]

    await mutate(
      () =>
        teachersApi.reorderModules(courseId, {
          orderedIds: reordered.map((item) => Number(item.id)),
        }),

      "تم تحديث ترتيب الوحدات.",
    )
  }

  async function moveLesson(
    moduleId: string,

    lessons: DataRecord[],

    index: number,

    offset: number,
  ) {
    const target = index + offset

    if (target < 0 || target >= lessons.length) return

    const reordered = [...lessons]
    ;[reordered[index], reordered[target]] = [
      reordered[target],

      reordered[index],
    ]

    await mutate(
      () =>
        teachersApi.reorderLessons(moduleId, {
          orderedIds: reordered.map((item) => Number(item.id)),
        }),

      "تم تحديث ترتيب الدروس.",
    )
  }

  async function moveQuestion(
    questions: DataRecord[],

    quizId: string,

    index: number,

    offset: number,
  ) {
    const target = index + offset

    if (target < 0 || target >= questions.length) return

    const reordered = [...questions]
    ;[reordered[index], reordered[target]] = [
      reordered[target],

      reordered[index],
    ]

    if (
      await mutate(
        () =>
          quizzesApi.reorderQuestions(quizId, {
            orderedIds: reordered.map((item) => Number(item.id)),
          }),

        "تم تحديث ترتيب الأسئلة.",

        false,

        false,

        () =>
          setQuiz((current) =>
            current ? { ...current, questions: reordered } : current,
          ),
      )
    )
      return
  }

  async function duplicateQuestion(
    question: DataRecord,
    questions: DataRecord[],
  ) {
    if (!quiz || quiz.id === undefined) return
    const body = {
      text: `${String(question.text ?? "سؤال")} (نسخة)`,
      type: Number(question.type ?? 0),
      points: Number(question.points ?? 1),
      order: questions.length + 1,
    }
    await mutate(
      () => quizzesApi.addQuestion(String(quiz.id), body),
      "تم تكرار السؤال. أضف الاختيارات إلى النسخة الجديدة.",

      false,

      false,

      (response) => {
        const duplicate = unwrapRecord(response, "question")
        const hasServerId =
          duplicate.id !== undefined || duplicate.questionId !== undefined
        setQuiz((current) =>
          current
            ? {
                ...current,
                questions: [
                  ...records(current.questions),
                  {
                    ...body,
                    ...duplicate,
                    id:
                      duplicate.id ??
                      duplicate.questionId ??
                      `pending-${Date.now()}`,
                  },
                ],
              }
            : current,
        )
        if (!hasServerId) void refreshQuizQuietly()
      },
    )
  }

  async function dropQuestion(targetIndex: number) {
    if (
      !quiz ||
      quiz.id === undefined ||
      dragQuestionIndex === null ||
      dragQuestionIndex === targetIndex
    )
      return
    const questions = records(quiz.questions)
    const reordered = [...questions]
    const [dragged] = reordered.splice(dragQuestionIndex, 1)
    reordered.splice(targetIndex, 0, dragged)
    setDragQuestionIndex(null)
    if (
      await mutate(
        () =>
          quizzesApi.reorderQuestions(String(quiz.id), {
            orderedIds: reordered.map((question) => Number(question.id)),
          }),
        "تم تحديث ترتيب الأسئلة.",

        false,

        false,

        () =>
          setQuiz((current) =>
            current ? { ...current, questions: reordered } : current,
          ),
      )
    )
      return
  }

  async function updateQuestion(questionId: string, body: DataRecord) {
    if (
      await mutate(
        () => quizzesApi.updateQuestion(questionId, body),

        "تم تحديث السؤال.",

        false,

        false,

        () =>
          setQuiz((current) =>
            current
              ? {
                  ...current,
                  questions: records(current.questions).map((question) =>
                    String(question.id) === questionId
                      ? { ...question, ...body }
                      : question,
                  ),
                }
              : current,
          ),
      )
    )
      return
  }

  async function updateOption(optionId: string, body: DataRecord) {
    if (
      await mutate(
        () => quizzesApi.updateOption(optionId, body),

        "تم تحديث الاختيار.",

        false,

        false,

        () =>
          setQuiz((current) =>
            current
              ? {
                  ...current,
                  questions: records(current.questions).map((question) => ({
                    ...question,
                    options: records(question.options).map((option) =>
                      String(option.id) === optionId
                        ? { ...option, ...body }
                        : option,
                    ),
                  })),
                }
              : current,
          ),
      )
    )
      return
  }

  async function loadAttempts() {
    if (!quiz || quiz.id === undefined) return

    try {
      const result = await quizzesApi.teacherAttempts(String(quiz.id))

      setAttempts(
        Array.isArray(result) ? records(result) : records(record(result).items),
      )
    } catch (cause) {
      onFeedback(
        cause instanceof Error ? cause.message : "تعذر تحميل المحاولات.",
      )
    }
  }

  async function toggleQuizPublish() {
    if (!quiz || quiz.id === undefined) return

    const publish = !Boolean(quiz.isPublished)

    if (publish) {
      const questions = records(quiz.questions)

      if (!questions.length) {
        onFeedback("أضف سؤالًا واحدًا على الأقل قبل نشر الاختبار.")

        return
      }

      const incompleteQuestion = questions.find((question) => {
        const options = records(question.options)

        return !options.length || !options.some((option) => option.isCorrect)
      })

      if (incompleteQuestion) {
        onFeedback("أضف اختيارات وحدد إجابة صحيحة لكل سؤال قبل نشر الاختبار.")

        return
      }
    }

    if (
      await mutate(
        () =>
          publish
            ? quizzesApi.publish(String(quiz.id))
            : quizzesApi.unpublish(String(quiz.id)),

        publish ? "تم نشر الاختبار." : "تم إلغاء نشر الاختبار.",

        false,
      )
    ) {
      await openQuiz(String(quizLessonId))
    }
  }

  async function deleteQuiz() {
    if (!quiz || quiz.id === undefined || !quizLessonId) return

    const confirmed = await confirmMutation(
      "حذف الاختبار وأسئلته؟",

      "سيتم حذف الاختبار وجميع أسئلته ومحاولات الطلاب المرتبطة به.",

      () => quizzesApi.delete(String(quiz.id)),

      "تم حذف الاختبار.",

      "حذف الاختبار",

      false,
    )

    if (confirmed) {
      setQuiz(null)

      setQuizMissing(true)

      setAttempts(null)
    }
  }

  if (courseLoading)
    return (
      <section
        aria-busy="true"
        aria-label="جارٍ تحميل محتوى الدورة"
        className="mt-5 min-w-0 max-w-full rounded-2xl border border-nuwa-base/15 bg-gradient-to-b from-nuwa-ice to-white p-3 shadow-sm sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="mb-5 grid gap-3 rounded-2xl border border-stroke bg-white p-4 sm:grid-cols-[1fr_140px_auto] sm:items-end">
          <div>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-10 w-full rounded-lg" />
          </div>
          <div>
            <Skeleton className="h-4 w-20" />
            <Skeleton className="mt-2 h-10 w-full rounded-lg" />
          </div>
          <SkeletonButton className="w-full sm:w-28" />
        </div>
        <div className="space-y-3">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-stroke bg-white p-4 shadow-sm sm:p-5"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="mt-2 h-5 w-2/3" />
                </div>
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
              <SkeletonText className="mt-4" lines={2} />
            </div>
          ))}
        </div>
      </section>
    )

  if (courseError || !course)
    return (
      <div
        className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
        role="alert"
      >
        <p>{courseError ?? "لا تتوفر تفاصيل لهذه الدورة."}</p>
        <button
          type="button"
          onClick={() => setReload((value) => value + 1)}
          className="mt-3 rounded-lg border border-danger/30 px-3 py-2 font-semibold"
        >
          إعادة المحاولة
        </button>
      </div>
    )

  const modules = records(course.modules)

  return (
    <section className="mt-5 min-w-0 max-w-full rounded-2xl border border-[#d5ded8] bg-[#f1f4f2] p-3 shadow-sm sm:p-6">
      <div className="mb-5 flex min-w-0 flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <h3 className="min-w-0 break-words text-base font-bold text-ink">
          محتوى: {String(course.title ?? `الدورة ${courseId}`)}
        </h3>
        <span className="text-xs text-ink-muted">
          {countLabel(modules.length, nounForms.module)}
        </span>
      </div>
      <details
        name="teacher-course-content"
        open={openContentPanel === "add-module"}
        onToggle={(event) => {
          if (event.currentTarget.open) setOpenContentPanel("add-module")
          else
            setOpenContentPanel((current) =>
              current === "add-module" ? null : current,
            )
        }}
        className="mb-6 rounded-2xl border border-[#cbd5ce] bg-white shadow-sm"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl bg-[#dce7e0] p-4 text-lg font-bold text-nuwa-deep transition-colors hover:bg-[#d2e0d7] [&::-webkit-details-marker]:hidden">
          <span>إضافة وحدة جديدة</span>
          <ChevronDown size={20} aria-hidden="true" />
        </summary>
        <form
          onSubmit={(event) => void createModule(event)}
          className="grid min-w-0 gap-3 border-t border-stroke p-4 sm:grid-cols-[minmax(0,1fr)_140px_auto] sm:items-end"
        >
          <label className={field}>
            عنوان الوحدة
            <input
              name="title"
              required
              placeholder="مثال: الوحدة الأولى — أساسيات المادة"
              className={control}
            />
          </label>
          <label className={field}>
            الترتيب
            <input
              name="order"
              type="number"
              min="1"
              required
              defaultValue={modules.length + 1}
              className={control}
            />
          </label>
          <button
            disabled={busy}
            className="h-11 w-full rounded-lg bg-nuwa-base px-4 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
          >
            إضافة وحدة
          </button>
        </form>
      </details>
      {modules.length === 0 ? (
        <p className="rounded-lg bg-white p-4 text-sm text-ink-muted">
          لا توجد وحدات بعد. أضف أول وحدة للبدء.
        </p>
      ) : (
        <div className="space-y-4">
          {modules.map((module, moduleIndex) => {
            const moduleId = String(module.id ?? module.moduleId)

            const lessons = records(module.lessons)

            return (
              <article
                key={moduleId}
                className="min-w-0 rounded-2xl border border-[#cbd5ce] bg-white p-3 shadow-md sm:p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d2ded6] bg-[#e8efea] p-3 sm:p-4">
                  <h4 className="break-words text-xl font-bold text-nuwa-deep sm:text-2xl">
                  الوحدة {moduleIndex + 1}
                </h4>
                <button
                  type="button"
                  aria-expanded={expandedModuleIds.has(moduleId)}
                  aria-controls={`module-lessons-${moduleId}`}
                  onClick={() => setExpandedModuleIds((current) => {
                    const next = new Set(current)
                    if (next.has(moduleId)) next.delete(moduleId)
                    else next.add(moduleId)
                    return next
                  })}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#b8cdbf] bg-white px-3 py-2 text-xs font-semibold text-nuwa-deep transition hover:bg-[#f5f8f6]"
                >
                  {expandedModuleIds.has(moduleId) ? "إخفاء الدروس" : "عرض الدروس"}
                  <ChevronDown size={16} className={`transition-transform ${expandedModuleIds.has(moduleId) ? "rotate-180" : ""}`} />
                </button>
                <div className="grid w-full min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start sm:gap-3">
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      disabled={busy || moduleIndex === 0}
                      aria-label="رفع ترتيب الوحدة"
                      onClick={() => void moveModule(modules, moduleIndex, -1)}
                      className="grid size-10 place-items-center rounded-lg border border-stroke text-xs disabled:opacity-40"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={busy || moduleIndex === modules.length - 1}
                      aria-label="خفض ترتيب الوحدة"
                      onClick={() => void moveModule(modules, moduleIndex, 1)}
                      className="grid size-10 place-items-center rounded-lg border border-stroke text-xs disabled:opacity-40"
                    >
                      ↓
                    </button>
                  </div>
                  <form
                    onSubmit={(event) => void updateModule(moduleId, event)}
                    className="col-span-2 grid min-w-0 gap-2 sm:col-span-1 sm:grid-cols-[minmax(0,1fr)_auto]"
                  >
                    <input
                      name="title"
                      required
                      defaultValue={String(module.title ?? "")}
                      aria-label="عنوان الوحدة"
                      className={`${control} text-base font-bold`}
                    />
                    <button
                      disabled={busy}
                      className="min-h-10 rounded-lg border border-stroke px-3 text-xs font-semibold text-ink disabled:opacity-50"
                    >
                      حفظ الاسم
                    </button>
                  </form>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void confirmMutation(
                        "حذف الوحدة ومحتواها؟",

                        "سيؤدي حذف الوحدة إلى حذف دروسها ومواردها المرتبطة بها.",

                        () => teachersApi.deleteModule(moduleId),

                        "تم حذف الوحدة.",

                        "حذف الوحدة",
                      )
                    }}
                    className="col-span-2 min-h-10 justify-self-start rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger disabled:opacity-50 sm:col-span-1 sm:col-start-3"
                  >
                    حذف الوحدة
                  </button>
                  </div>
                </div>
                {expandedModuleIds.has(moduleId) && (
                  <>
                  <ul id={`module-lessons-${moduleId}`} className="mt-3 min-w-0 space-y-3">
                  {lessons.map((lesson, lessonIndex) => {
                    const lessonId = String(lesson.id ?? lesson.lessonId)

                    const video = record(lesson.video)

                    const resources = records(lesson.resources)

                    return (
                      <li
                        key={lessonId}
                        className="min-w-0 rounded-xl border border-[#d4ddd7] bg-white shadow-sm"
                      >
                        <details
                          name="teacher-course-content"
                          open={openContentPanel === `lesson-${lessonId}`}
                          onToggle={(event) => {
                            if (event.currentTarget.open)
                              setOpenContentPanel(`lesson-${lessonId}`)
                            else
                              setOpenContentPanel((current) =>
                                current === `lesson-${lessonId}`
                                  ? null
                                  : current,
                              )
                          }}
                        >
                          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl bg-[#f0f4f1] p-4 text-base font-bold text-ink transition-colors hover:bg-[#e6eee9] [&::-webkit-details-marker]:hidden sm:text-lg">
                            <span className="min-w-0">
                              <span className="text-nuwa-base">
                                الدرس {lessonIndex + 1}:
                              </span>{" "}
                              {String(lesson.title ?? "درس بدون عنوان")}
                              {Boolean(lesson.description) && (
                                <span className="mt-1 block truncate text-sm font-normal text-ink-muted">
                                  {String(lesson.description)}
                                </span>
                              )}
                            </span>
                            <ChevronDown
                              className="shrink-0 text-nuwa-base"
                              size={20}
                              aria-hidden="true"
                            />
                          </summary>
                          <div className="border-t border-[#d4ddd7] bg-[#fafcfb] p-3 sm:p-5">
                            <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-2 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-start sm:gap-3">
                              <div className="flex shrink-0 gap-1">
                                <button
                                  type="button"
                                  disabled={busy || lessonIndex === 0}
                                  aria-label="رفع ترتيب الدرس"
                                  onClick={() =>
                                    void moveLesson(
                                      moduleId,

                                      lessons,

                                      lessonIndex,

                                      -1,
                                    )
                                  }
                                  className="grid size-10 place-items-center rounded-lg border border-stroke text-xs disabled:opacity-40"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    busy || lessonIndex === lessons.length - 1
                                  }
                                  aria-label="خفض ترتيب الدرس"
                                  onClick={() =>
                                    void moveLesson(
                                      moduleId,

                                      lessons,

                                      lessonIndex,

                                      1,
                                    )
                                  }
                                  className="grid size-10 place-items-center rounded-lg border border-stroke text-xs disabled:opacity-40"
                                >
                                  ↓
                                </button>
                              </div>
                              <form
                                onSubmit={(event) =>
                                  void updateLesson(lessonId, event)
                                }
                                className="col-span-2 grid min-w-0 gap-2 sm:col-span-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]"
                              >
                                <label className={field}>
                                  عنوان الدرس
                                  <input
                                    name="title"
                                    required
                                    defaultValue={String(lesson.title ?? "")}
                                    placeholder="اكتب عنوانًا واضحًا"
                                    className={control}
                                  />
                                </label>
                                <label className={field}>
                                  وصف مختصر
                                  <input
                                    name="description"
                                    defaultValue={String(
                                      lesson.description ?? "",
                                    )}
                                    placeholder="ما الذي سيتعلمه الطالب؟"
                                    className={control}
                                  />
                                </label>
                                <button
                                  disabled={busy}
                                  className="min-h-10 rounded-lg border border-stroke px-3 text-xs font-semibold text-ink disabled:opacity-50"
                                >
                                  حفظ الدرس
                                </button>
                              </form>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  void confirmMutation(
                                    "حذف الدرس؟",

                                    "سيتم حذف الدرس ومحتواه المرتبط به من الدورة.",

                                    () => teachersApi.deleteLesson(lessonId),

                                    "تم حذف الدرس.",

                                    "حذف الدرس",
                                  )
                                }}
                                className="col-span-2 min-h-10 justify-self-start rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger disabled:opacity-50 sm:col-span-1 sm:col-start-3"
                              >
                                حذف الدرس
                              </button>
                            </div>
                            <div className="mt-5 grid min-w-0 gap-3">
                              {Boolean(
                                video.videoUrl || video.providerVideoId,
                              ) && (
                                <LessonVideoPlayer
                                  video={video}
                                  title={String(
                                    lesson.title ?? "معاينة فيديو الدرس",
                                  )}
                                />
                              )}
                              {Boolean(video.videoUrl) && (
                                <a
                                  href={resolveApiAssetUrl(
                                    String(video.videoUrl),
                                  )}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex min-h-10 w-fit items-center gap-2 rounded-xl border border-nuwa-base/20 bg-nuwa-soft/50 px-3 text-xs font-semibold text-nuwa-deep transition hover:bg-nuwa-soft"
                                >
                                  عرض الفيديو الحالي
                                  <ExternalLink size={14} aria-hidden="true" />
                                </a>
                              )}
                              {resources.length > 0 && (
                                <section className="overflow-hidden rounded-2xl border border-stroke bg-slate-50/80">
                                  <header className="flex items-center justify-between gap-3 border-b border-stroke bg-white px-4 py-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-nuwa-soft text-nuwa-base">
                                        <FileText
                                          size={19}
                                          aria-hidden="true"
                                        />
                                      </span>
                                      <div className="min-w-0">
                                        <h4 className="truncate text-sm font-bold text-ink">
                                          ملفات ومواد الدرس
                                        </h4>
                                        <p className="mt-0.5 text-xs text-ink-muted">
                                          مرفقات هذا الدرس التي يستطيع الطلاب
                                          فتحها.
                                        </p>
                                      </div>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-nuwa-soft px-2.5 py-1 text-xs font-bold text-nuwa-deep">
                                      {countLabel(resources.length, nounForms.file)}
                                    </span>
                                  </header>
                                  <div className="grid gap-2 p-3 sm:grid-cols-2">
                                    {resources.map((resource) => {
                                      const url = resourceUrl(resource)

                                      const resourceName = String(
                                        resource.name ?? "مورد",
                                      )

                                      return (
                                        <span
                                          key={String(resource.id)}
                                          className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-stroke bg-white p-3 shadow-sm transition hover:border-nuwa-base/30 hover:shadow-nuwa"
                                        >
                                          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-canvas text-nuwa-base">
                                            <FileText
                                              size={17}
                                              aria-hidden="true"
                                            />
                                          </span>
                                          {url ? (
                                            <a
                                              href={resolveApiAssetUrl(url)}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="inline-flex min-w-0 flex-1 items-center gap-2 font-semibold text-ink transition hover:text-nuwa-base"
                                              title={resourceName}
                                            >
                                              <span className="truncate">
                                                {resourceName}
                                              </span>
                                              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-nuwa-soft px-2.5 py-1.5 text-xs font-bold text-nuwa-deep">
                                                فتح <ExternalLink size={13} />
                                              </span>
                                            </a>
                                          ) : (
                                            <span
                                              className="min-w-0 flex-1 truncate text-xs text-ink-muted"
                                              title={resourceName}
                                            >
                                              {resourceName} — الرابط غير متاح
                                            </span>
                                          )}
                                          <button
                                            type="button"
                                            aria-label="حذف المورد"
                                            title="حذف الملف من الدرس"
                                            onClick={() => {
                                              void confirmMutation(
                                                "حذف المورد؟",

                                                `سيتم حذف المورد «${resourceName}» من الدرس.`,

                                                () =>
                                                  teachersApi.deleteResource(
                                                    String(resource.id),
                                                  ),

                                                "تم حذف المورد.",

                                                "حذف المورد",
                                              )
                                            }}
                                            className="grid size-9 shrink-0 place-items-center rounded-lg text-danger transition hover:bg-danger-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40"
                                          >
                                            <Trash2
                                              size={16}
                                              aria-hidden="true"
                                            />
                                          </button>
                                        </span>
                                      )
                                    })}
                                  </div>
                                </section>
                              )}
                            </div>
                            <section className="mt-4 rounded-2xl border border-stroke bg-white p-4 shadow-sm">
                              <div className="flex items-start gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-nuwa-soft text-nuwa-base">
                                  <FileVideo2 size={19} />
                                </span>
                                <div>
                                  <h5 className="text-sm font-bold text-ink">
                                    فيديو الدرس
                                  </h5>
                                  <p className="mt-1 text-xs leading-5 text-ink-muted">
                                    اختر طريقة عرض الفيديو. سيظهر الحقل المناسب
                                    بعد الاختيار.
                                  </p>
                                </div>
                              </div>
                              {Boolean(
                                video.id !== undefined ||
                                  video.videoUrl ||
                                  video.providerVideoId,
                              ) && (
                                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                                  رفع فيديو أو ربط YouTube من هنا سيستبدل فيديو
                                  الدرس الحالي. لإضافة فيديو إضافي، ارفعه من قسم
                                  ملفات ومواد الدرس.
                                </p>
                              )}
                              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                {([
                                  {
                                    mode: "youtube",

                                    title: "رابط من YouTube",

                                    description:
                                      "أضف رابط فيديو ليعمل داخل صفحة الدرس.",

                                    Icon: Link2,
                                  },

                                  {
                                    mode: "upload",

                                    title: "رفع فيديو من الجهاز",

                                    description:
                                      "اختر ملف فيديو محفوظًا على جهازك.",

                                    Icon: Upload,
                                  },
                                ] as const).map(
                                  ({ mode, title, description, Icon }) => (
                                    <button
                                      key={mode}
                                      type="button"
                                      aria-pressed={
                                        videoInputModes[lessonId] === mode
                                      }
                                      onClick={() =>
                                        setVideoInputModes((current) => ({
                                          ...current,

                                          [lessonId]: mode,
                                        }))
                                      }
                                      className={`flex min-h-20 items-center gap-3 rounded-xl border p-3 text-start transition ${
                                        videoInputModes[lessonId] === mode
                                          ? "border-nuwa-base bg-nuwa-soft/70 text-nuwa-deep ring-2 ring-nuwa-base/10"
                                          : "border-stroke bg-canvas/60 text-ink hover:border-nuwa-base/40 hover:bg-white"
                                      }`}
                                    >
                                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white text-nuwa-base shadow-sm">
                                        <Icon size={19} />
                                      </span>
                                      <span className="min-w-0">
                                        <span className="block text-sm font-bold">
                                          {title}
                                        </span>
                                        <span className="mt-1 block text-xs leading-5 text-ink-muted">
                                          {description}
                                        </span>
                                      </span>
                                    </button>
                                  ),
                                )}
                              </div>
                            </section>
                            <div className="mt-3 grid gap-3 xl:grid-cols-2">
                              {videoInputModes[lessonId] === "upload" && (
                                <form
                                  onSubmit={async (event) => {
                                    event.preventDefault()

                                    const form = event.currentTarget

                                    const file = new FormData(form).get("file")

                                    if (file instanceof File) {
                                      if (file.size === 0) {
                                        onFeedback("ملف الفيديو فارغ.")
                                        return
                                      }

                                      if (!isVideoFile(file)) {
                                        onFeedback("اختر ملف فيديو صالحًا.")
                                        return
                                      }

                                      setVideoUploadProgress(0)

                                      try {
                                        const saved = await mutate(
                                          () =>
                                            teachersApi.uploadLessonVideo(
                                              lessonId,
                                              file,
                                              setVideoUploadProgress,
                                            ),
                                          "تم رفع فيديو الدرس وتأكيده على الخادم.",
                                        )

                                        if (saved) form.reset()
                                      } finally {
                                        setVideoUploadProgress(null)
                                      }
                                    }
                                  }}
                                  className="flex flex-wrap items-end gap-3 rounded-2xl border border-stroke bg-canvas p-4 shadow-sm"
                                >
                                  <div className="w-full min-w-0">
                                    <FileUploadField
                                      name="file"
                                      title="اختيار فيديو الدرس"
                                      helperText="اختر ملف فيديو من جهازك"
                                      accept="video/*"
                                      required
                                      disabled={busy}
                                    />
                                  </div>
                                  {videoUploadProgress !== null && (
                                    <div
                                      className="w-full rounded-xl border border-nuwa-base/15 bg-white p-3"
                                      role="status"
                                      aria-live="polite"
                                    >
                                      <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-ink">
                                        <span>
                                          {videoUploadProgress >= 100
                                            ? "اكتمل الرفع، جارٍ تأكيد الفيديو…"
                                            : `جارٍ رفع الفيديو ${videoUploadProgress}٪`}
                                        </span>
                                        <span className="text-ink-muted">
                                          لا تغلق الصفحة أثناء الرفع
                                        </span>
                                      </div>
                                      <div
                                        className="h-2 overflow-hidden rounded-full bg-nuwa-soft"
                                        role="progressbar"
                                        aria-label="تقدم رفع الفيديو"
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={videoUploadProgress}
                                      >
                                        <div
                                          className="h-full rounded-full bg-nuwa-base transition-[width]"
                                          style={{
                                            width: `${videoUploadProgress}%`,
                                          }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                  <button
                                    disabled={busy}
                                    className="inline-flex items-center gap-2 rounded-lg bg-nuwa-base px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                  >
                                    {busy && (
                                      <LoaderCircle
                                        size={14}
                                        className="animate-spin"
                                      />
                                    )}
                                    {busy
                                      ? videoUploadProgress !== null &&
                                        videoUploadProgress < 100
                                        ? `رفع ${videoUploadProgress}٪`
                                        : "جارٍ رفع الفيديو…"
                                      : "رفع الفيديو"}
                                  </button>
                                </form>
                              )}
                              {videoInputModes[lessonId] === "youtube" && (
                                <form
                                  onSubmit={async (event) => {
                                    event.preventDefault()

                                    const form = event.currentTarget

                                    const url = String(
                                      new FormData(form).get("youTubeUrl") ??
                                        "",
                                    ).trim()

                                    if (!youtubeVideoId(url)) {
                                      onFeedback(
                                        "أدخل رابط فيديو صحيحًا من YouTube.",
                                      )

                                      return
                                    }

                                    const saved = await mutate(
                                      () =>
                                        teachersApi.setLessonYoutubeVideo(
                                          lessonId,

                                          { youTubeUrl: url },
                                        ),

                                      "تم ربط فيديو YouTube.",
                                    )

                                    if (saved) form.reset()
                                  }}
                                  className="flex flex-wrap items-end gap-3 rounded-2xl border border-stroke bg-canvas p-4 shadow-sm"
                                >
                                  <label className={`${field} w-full min-w-0`}>
                                    رابط YouTube
                                    <input
                                      name="youTubeUrl"
                                      type="url"
                                      required
                                      placeholder="https://www.youtube.com/watch?v=..."
                                      className={control}
                                    />
                                  </label>
                                  <button
                                    disabled={busy}
                                    className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink disabled:opacity-50"
                                  >
                                    حفظ الرابط
                                  </button>
                                  {video.id !== undefined && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        void confirmMutation(
                                          "حذف فيديو الدرس؟",

                                          "سيتم إزالة الفيديو الحالي من هذا الدرس.",

                                          () =>
                                            teachersApi.deleteLessonVideo(
                                              lessonId,
                                            ),

                                          "تم حذف الفيديو.",

                                          "حذف الفيديو",
                                        )
                                      }}
                                      className="rounded-lg px-3 py-2 text-xs font-semibold text-danger disabled:opacity-50"
                                    >
                                      حذف الفيديو
                                    </button>
                                  )}
                                </form>
                              )}
                            </div>
                            {video.id !== undefined &&
                              videoInputModes[lessonId] !== "youtube" && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    void confirmMutation(
                                      "حذف فيديو الدرس؟",

                                      "سيتم إزالة الفيديو الحالي من هذا الدرس.",

                                      () =>
                                        teachersApi.deleteLessonVideo(lessonId),

                                      "تم حذف الفيديو.",

                                      "حذف الفيديو",
                                    )
                                  }}
                                  className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  حذف فيديو الدرس
                                </button>
                              )}
                            <div className="mt-5 border-t border-stroke pt-4">
                              <h5 className="text-sm font-bold text-ink">
                                ملفات وروابط مساعدة للدرس
                              </h5>
                              <p className="mt-1 text-xs text-ink-muted">
                                أضف ملفًا قابلًا للتنزيل أو رابطًا خارجيًا مرتبطًا
                                بهذا الدرس.
                              </p>
                              <div className="mt-3 grid gap-3 xl:grid-cols-2">
                                <form
                                  onSubmit={async (event) => {
                                    event.preventDefault()

                                    const formElement = event.currentTarget

                                    const form = new FormData(formElement)

                                    const file = form.get("file")

                                    if (file instanceof File && file.size) {
                                      const saved = await mutate(
                                        () =>
                                          teachersApi.uploadLessonResource(
                                            lessonId,

                                            file,

                                            String(
                                              form.get("name") ?? "",
                                            ).trim(),
                                          ),

                                        "تم رفع المورد.",
                                      )

                                      if (saved) formElement.reset()
                                    }
                                  }}
                                  className="grid min-w-0 gap-3 rounded-2xl border border-stroke bg-canvas p-4 sm:grid-cols-2"
                                >
                                  <label className={field}>
                                    اسم المورد
                                    <input
                                      name="name"
                                      required
                                      className={control}
                                    />
                                  </label>
                                  <FileUploadField
                                    name="file"
                                    title="اختيار ملف المورد"
                                    required
                                    disabled={busy}
                                  />
                                  <button
                                    disabled={busy}
                                    className="inline-flex items-center gap-2 rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink disabled:opacity-50"
                                  >
                                    {busy && (
                                      <LoaderCircle
                                        size={14}
                                        className="animate-spin"
                                      />
                                    )}
                                    {busy ? "جارٍ رفع المورد…" : "رفع مورد"}
                                  </button>
                                </form>
                                <form
                                  onSubmit={async (event) => {
                                    event.preventDefault()

                                    const formElement = event.currentTarget

                                    const form = new FormData(formElement)

                                    const saved = await mutate(
                                      () =>
                                        teachersApi.addExternalLessonResource(
                                          lessonId,

                                          String(form.get("name") ?? "").trim(),

                                          String(
                                            form.get("externalUrl") ?? "",
                                          ).trim(),
                                        ),

                                      "تمت إضافة الرابط.",
                                    )

                                    if (saved) formElement.reset()
                                  }}
                                  className="grid min-w-0 gap-3 rounded-2xl border border-stroke bg-canvas p-4 sm:grid-cols-2"
                                >
                                  <label className={field}>
                                    اسم الرابط
                                    <input
                                      name="name"
                                      required
                                      className={control}
                                    />
                                  </label>
                                  <label className={field}>
                                    الرابط
                                    <input
                                      name="externalUrl"
                                      type="url"
                                      required
                                      className={control}
                                    />
                                  </label>
                                  <button
                                    disabled={busy}
                                    className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink disabled:opacity-50"
                                  >
                                    إضافة مورد خارجي
                                  </button>
                                </form>
                              </div>
                            </div>
                            <div>
                              {quizLessonId === lessonId &&
                                createPortal(
                                  <div
                                    className={
                                      quizModalOpen
                                        ? "quiz-modal-backdrop"
                                        : "hidden"
                                    }
                                    onMouseDown={(event) => {
                                      if (event.target === event.currentTarget)
                                        setQuizModalOpen(false)
                                    }}
                                  >
                                    <section
                                      ref={quizDialogRef}
                                      tabIndex={-1}
                                      role="dialog"
                                      aria-modal="true"
                                      aria-label="إدارة الاختبار"
                                      className="quiz-modal-panel"
                                    >
                                      <header className="quiz-modal-header">
                                        <div className="flex min-w-0 items-center gap-3">
                                          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-nuwa-soft text-nuwa-base">
                                            <FileText size={20} />
                                          </span>
                                          <div className="min-w-0">
                                            <p className="text-xs font-semibold text-nuwa-base">
                                              إدارة تقييم الدرس
                                            </p>
                                            <h2 className="truncate text-lg font-bold text-ink">
                                              {quiz
                                                ? String(
                                                    quiz.title ?? "الاختبار",
                                                  )
                                                : "إنشاء اختبار جديد"}
                                            </h2>
                                            <p className="text-xs text-ink-muted">
                                              {String(course.title ?? "الدورة")}{" "}
                                              ·{" "}
                                              {String(lesson.title ?? "الدرس")}
                                            </p>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          aria-label="إغلاق"
                                          onClick={() =>
                                            setQuizModalOpen(false)
                                          }
                                          className="quiz-close-button"
                                        >
                                          ×
                                        </button>
                                      </header>
                                      <div className="quiz-modal-content">
                                        {quizLoading && (
                                          <div
                                            role="status"
                                            className="flex items-center gap-2 py-3 text-xs font-medium text-ink-muted"
                                          >
                                            <LoaderCircle
                                              size={16}
                                              className="animate-spin text-nuwa-base"
                                            />
                                            جارٍ تحميل تفاصيل الاختبار…
                                          </div>
                                        )}
                                        {quizError && !quizLoading && (
                                          <div
                                            role="alert"
                                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/20 bg-danger-light p-3 text-xs text-danger"
                                          >
                                            <span>{quizError}</span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void openQuiz(lessonId)
                                              }
                                              className="font-bold underline"
                                            >
                                              إعادة المحاولة
                                            </button>
                                          </div>
                                        )}
                                        {quizMissing && (
                                          <section className="quiz-builder-basics overflow-hidden rounded-2xl border border-nuwa-base/15 shadow-sm">
                                            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-nuwa-base/10 px-4 py-4 sm:px-5">
                                              <div className="flex min-w-0 items-start gap-3">
                                                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-nuwa-soft text-nuwa-base">
                                                  <FileText
                                                    size={19}
                                                    aria-hidden="true"
                                                  />
                                                </span>
                                                <div>
                                                  <h4 className="text-sm font-bold text-ink">
                                                    إنشاء اختبار للدرس
                                                  </h4>
                                                  <p className="mt-1 text-xs leading-5 text-ink-muted">
                                                    أعدّ إعداداته الأساسية، ثم
                                                    أضف الأسئلة والاختيارات قبل
                                                    النشر.
                                                  </p>
                                                </div>
                                              </div>
                                              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800">
                                                يُنشأ كمسودة
                                              </span>
                                            </div>
                                            <form
                                              id="quiz-create-form"
                                              onChange={() =>
                                                setQuizDirty(true)
                                              }
                                              onSubmit={(event) =>
                                                void createQuiz(event)
                                              }
                                              aria-busy={busy}
                                              className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5"
                                            >
                                              <div className="quiz-builder-subheading sm:col-span-2">
                                                <span>١</span>
                                                <div>
                                                  <strong>
                                                    المعلومات الأساسية
                                                  </strong>
                                                  <small>
                                                    عرّف الاختبار وحدد الدرس الذي
                                                    يرتبط به.
                                                  </small>
                                                </div>
                                              </div>
                                              <label
                                                className={`${field} sm:col-span-2`}
                                              >
                                                عنوان الاختبار
                                                <input
                                                  name="title"
                                                  required
                                                  maxLength={200}
                                                  autoComplete="off"
                                                  placeholder="مثال: اختبار الوحدة الأولى"
                                                  className={control}
                                                />
                                              </label>
                                              <label
                                                className={`${field} sm:col-span-2`}
                                              >
                                                وصف الاختبار
                                                <textarea
                                                  name="description"
                                                  rows={3}
                                                  maxLength={2000}
                                                  placeholder="اكتب للطلاب نبذة قصيرة عن الاختبار."
                                                  className={`${control} h-auto min-h-24 py-2.5`}
                                                />
                                              </label>
                                              <div className="quiz-builder-settings-title sm:col-span-2">
                                                إعدادات الاختبار
                                              </div>
                                              <label
                                                className={`${field} quiz-setting-field`}
                                              >
                                                درجة النجاح
                                                <input
                                                  name="passingScore"
                                                  type="number"
                                                  min="0"
                                                  max="2147483647"
                                                  step="1"
                                                  required
                                                  inputMode="decimal"
                                                  placeholder="مثال: 10"
                                                  className={control}
                                                />
                                                <span className="font-normal leading-5">
                                                  الدرجة المطلوبة لاجتياز
                                                  الاختبار.
                                                </span>
                                              </label>
                                              <label
                                                className={`${field} quiz-setting-field`}
                                              >
                                                عدد المحاولات لكل طالب
                                                <input
                                                  name="maxAttempts"
                                                  type="number"
                                                  min="1"
                                                  max="2147483647"
                                                  step="1"
                                                  required
                                                  defaultValue="1"
                                                  inputMode="numeric"
                                                  className={control}
                                                />
                                                <span className="font-normal leading-5">
                                                  يمكنك زيادة العدد حسب الحاجة.
                                                </span>
                                              </label>
                                              <div className="flex flex-col-reverse gap-3 border-t border-stroke pt-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
                                                <p className="text-[11px] leading-5 text-ink-muted">
                                                  لن يظهر الاختبار للطلاب حتى
                                                  تضيف الأسئلة وتنشره.
                                                </p>
                                                <button
                                                  disabled={busy}
                                                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-nuwa-base px-5 text-sm font-bold text-white transition hover:bg-nuwa-deep disabled:cursor-wait disabled:opacity-60 sm:w-auto"
                                                >
                                                  {busy && (
                                                    <LoaderCircle
                                                      size={16}
                                                      className="animate-spin"
                                                      aria-hidden="true"
                                                    />
                                                  )}
                                                  {busy
                                                    ? "جارٍ إنشاء الاختبار…"
                                                    : "إنشاء الاختبار"}
                                                </button>
                                              </div>
                                            </form>
                                          </section>
                                        )}
                                        {quiz && !quizLoading && (
                                          <div className="space-y-4">
                                            <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-semibold leading-6 text-sky-900">
                                              يوجد اختبار بالفعل لهذا الدرس. لا
                                              يمكن إنشاء اختبار ثانٍ؛ يمكنك إدارة
                                              الأسئلة والإعدادات من هنا.
                                            </p>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                              <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                  <p className="text-sm font-semibold text-ink">
                                                    {String(quiz.title)}
                                                  </p>
                                                  <span
                                                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                                      quiz.isPublished
                                                        ? "bg-emerald-50 text-emerald-800"
                                                        : "bg-amber-50 text-amber-800"
                                                    }`}
                                                  >
                                                    {quiz.isPublished
                                                      ? "منشور للطلاب"
                                                      : "مسودة · غير ظاهر للطلاب"}
                                                  </span>
                                                </div>
                                                <p className="mt-1 text-[11px] text-ink-muted">
                                                  {
                                                    records(quiz.questions)
                                                      .length
                                                  }{" "}
                                                  سؤال ·{" "}
                                                  {records(
                                                    quiz.questions,
                                                  ).reduce(
                                                    (total, question) =>
                                                      total +
                                                      (Number(
                                                        question.points,
                                                      ) || 0),

                                                    0,
                                                  )}{" "}
                                                  نقطة إجمالية · درجة النجاح{" "}
                                                  {String(
                                                    quiz.passingScore ?? 0,
                                                  )}{" "}
                                                  ·{" "}
                                                  {String(
                                                    quiz.maxAttempts ?? 1,
                                                  )}{" "}
                                                  محاولات لكل طالب
                                                </p>
                                              </div>
                                              <div className="flex flex-wrap gap-2">
                                                <button
                                                  type="button"
                                                  disabled={busy}
                                                  onClick={() =>
                                                    void toggleQuizPublish()
                                                  }
                                                  className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink disabled:opacity-50"
                                                >
                                                  {quiz.isPublished
                                                    ? "إلغاء النشر"
                                                    : "نشر الاختبار"}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    void loadAttempts()
                                                  }
                                                  className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink"
                                                >
                                                  محاولات الطلاب
                                                </button>
                                                <button
                                                  type="button"
                                                  disabled={busy}
                                                  onClick={() =>
                                                    void deleteQuiz()
                                                  }
                                                  className="rounded-lg border border-danger/30 px-3 py-2 text-xs font-semibold text-danger disabled:opacity-50"
                                                >
                                                  حذف الاختبار
                                                </button>
                                              </div>
                                            </div>
                                            <form
                                              onSubmit={(event) =>
                                                void updateQuiz(event)
                                              }
                                              className="quiz-builder-settings grid gap-3 rounded-2xl border border-stroke p-4 sm:grid-cols-2"
                                            >
                                              <div className="quiz-builder-settings-title sm:col-span-2">
                                                إعدادات الاختبار
                                              </div>
                                              <label className={field}>
                                                عنوان الاختبار
                                                <input
                                                  name="title"
                                                  required
                                                  defaultValue={String(
                                                    quiz.title ?? "",
                                                  )}
                                                  className={control}
                                                />
                                              </label>
                                              <label className={field}>
                                                الوصف
                                                <textarea
                                                  name="description"
                                                  required
                                                  rows={3}
                                                  defaultValue={String(
                                                    quiz.description ?? "",
                                                  )}
                                                  className={`${control} h-auto py-2`}
                                                />
                                              </label>
                                              <label className={field}>
                                                درجة النجاح
                                                <input
                                                  name="passingScore"
                                                  type="number"
                                                  min="0"
                                                  max="2147483647"
                                                  step="1"
                                                  required
                                                  defaultValue={String(
                                                    quiz.passingScore ?? 0,
                                                  )}
                                                  className={control}
                                                />
                                              </label>
                                              <label className={field}>
                                                عدد المحاولات المسموح بها لكل
                                                طالب
                                                <input
                                                  name="maxAttempts"
                                                  type="number"
                                                  min="1"
                                                  max="2147483647"
                                                  step="1"
                                                  required
                                                  defaultValue={String(
                                                    quiz.maxAttempts ?? 1,
                                                  )}
                                                  className={control}
                                                />
                                              </label>
                                              <button
                                                disabled={busy}
                                                className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink disabled:opacity-50"
                                              >
                                                حفظ إعدادات الاختبار
                                              </button>
                                            </form>
                                            <section className="quiz-builder-questions">
                                              <div className="quiz-section-heading">
                                                <div>
                                                  <h3>بناء الأسئلة</h3>
                                                  <p>
                                                    أضف الأسئلة ورتبها، ثم أضف
                                                    الاختيارات وحدد الإجابة
                                                    الصحيحة.
                                                  </p>
                                                </div>
                                                <span>
                                                  {
                                                    records(quiz.questions)
                                                      .length
                                                  }{" "}
                                                  سؤال ·{" "}
                                                  {records(
                                                    quiz.questions,
                                                  ).reduce(
                                                    (sum, item) =>
                                                      sum +
                                                      (Number(item.points) ||
                                                        0),
                                                    0,
                                                  )}{" "}
                                                  درجة
                                                </span>
                                              </div>
                                              <div className="space-y-3">
                                                {records(quiz.questions).map(
                                                  (question, questionIndex) => (
                                                    <article
                                                      key={String(question.id)}
                                                      draggable
                                                      onDragStart={() =>
                                                        setDragQuestionIndex(
                                                          questionIndex,
                                                        )
                                                      }
                                                      onDragOver={(event) =>
                                                        event.preventDefault()
                                                      }
                                                      onDrop={() =>
                                                        void dropQuestion(
                                                          questionIndex,
                                                        )
                                                      }
                                                      onDragEnd={() =>
                                                        setDragQuestionIndex(
                                                          null,
                                                        )
                                                      }
                                                      className={`quiz-question-card rounded-xl border border-stroke bg-white p-4 transition ${
                                                        dragQuestionIndex ===
                                                        questionIndex
                                                          ? "opacity-50"
                                                          : "hover:border-nuwa-bright/50"
                                                      }`}
                                                    >
                                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <p className="text-sm font-semibold text-ink">
                                                          {String(
                                                            question.text,
                                                          )}{" "}
                                                          ·{" "}
                                                          {questionTypeLabel(
                                                            question.type,
                                                          )}{" "}
                                                          ·{" "}
                                                          {String(
                                                            question.points,
                                                          )}{" "}
                                                          نقطة
                                                        </p>
                                                        <div className="flex gap-2">
                                                          <button
                                                            type="button"
                                                            disabled={
                                                              busy ||
                                                              questionIndex ===
                                                                0
                                                            }
                                                            aria-label="رفع ترتيب السؤال"
                                                            onClick={() =>
                                                              void moveQuestion(
                                                                records(
                                                                  quiz.questions,
                                                                ),

                                                                String(quiz.id),

                                                                questionIndex,

                                                                -1,
                                                              )
                                                            }
                                                            className="rounded border border-stroke px-2 py-1 text-xs disabled:opacity-40"
                                                          >
                                                            ↑
                                                          </button>
                                                          <button
                                                            type="button"
                                                            disabled={
                                                              busy ||
                                                              questionIndex ===
                                                                records(
                                                                  quiz.questions,
                                                                ).length -
                                                                  1
                                                            }
                                                            aria-label="خفض ترتيب السؤال"
                                                            onClick={() =>
                                                              void moveQuestion(
                                                                records(
                                                                  quiz.questions,
                                                                ),

                                                                String(quiz.id),

                                                                questionIndex,

                                                                1,
                                                              )
                                                            }
                                                            className="rounded border border-stroke px-2 py-1 text-xs disabled:opacity-40"
                                                          >
                                                            ↓
                                                          </button>
                                                          <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() =>
                                                              void duplicateQuestion(
                                                                question,
                                                                records(
                                                                  quiz.questions,
                                                                ),
                                                              )
                                                            }
                                                            className="quiz-question-action quiz-question-duplicate disabled:opacity-50"
                                                          >
                                                            تكرار
                                                          </button>
                                                          <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => {
                                                              void confirmMutation(
                                                                "حذف السؤال؟",

                                                                "سيتم حذف السؤال وإزالته من الاختبار.",

                                                                () =>
                                                                  quizzesApi.deleteQuestion(
                                                                    String(
                                                                      question.id,
                                                                    ),
                                                                  ),

                                                                "تم حذف السؤال.",

                                                                "حذف السؤال",

                                                                false,

                                                                false,

                                                                () =>
                                                                  setQuiz(
                                                                    (
                                                                      current,
                                                                    ) =>
                                                                      current
                                                                        ? {
                                                                            ...current,
                                                                            questions:
                                                                              records(
                                                                                current.questions,
                                                                              ).filter(
                                                                                (
                                                                                  item,
                                                                                ) =>
                                                                                  String(
                                                                                    item.id,
                                                                                  ) !==
                                                                                  String(
                                                                                    question.id,
                                                                                  ),
                                                                              ),
                                                                          }
                                                                        : current,
                                                                  ),
                                                              )
                                                            }}
                                                            className="quiz-question-action quiz-question-delete disabled:opacity-50"
                                                          >
                                                            حذف السؤال
                                                          </button>
                                                        </div>
                                                      </div>
                                                      <details className="mt-2">
                                                        <summary className="cursor-pointer text-xs font-semibold text-nuwa-base">
                                                          تعديل السؤال
                                                        </summary>
                                                        <form
                                                          onSubmit={(event) => {
                                                            event.preventDefault()

                                                            const form =
                                                              new FormData(
                                                                event.currentTarget,
                                                              )

                                                            const body = {
                                                              text: String(
                                                                form.get(
                                                                  "text",
                                                                ) ?? "",
                                                              ).trim(),

                                                              type: Number(
                                                                form.get(
                                                                  "type",
                                                                ),
                                                              ),

                                                              points: Number(
                                                                form.get(
                                                                  "points",
                                                                ),
                                                              ),

                                                              order: Number(
                                                                form.get(
                                                                  "order",
                                                                ),
                                                              ),
                                                            }

                                                            void updateQuestion(
                                                              String(
                                                                question.id,
                                                              ),

                                                              body,
                                                            )
                                                          }}
                                                          className="mt-2 grid min-w-0 gap-2 xl:grid-cols-[minmax(0,1fr)_repeat(3,minmax(72px,100px))_auto] xl:items-end"
                                                        >
                                                          <label
                                                            className={field}
                                                          >
                                                            نص السؤال
                                                            <input
                                                              name="text"
                                                              required
                                                              defaultValue={String(
                                                                question.text ??
                                                                  "",
                                                              )}
                                                              className={
                                                                control
                                                              }
                                                            />
                                                          </label>
                                                          <label
                                                            className={field}
                                                          >
                                                            النوع
                                                            <select
                                                              name="type"
                                                              defaultValue={String(
                                                                question.type ??
                                                                  0,
                                                              )}
                                                              className={
                                                                control
                                                              }
                                                            >
                                                              {QUESTION_TYPE_OPTIONS.map(
                                                                (option) => (
                                                                  <option
                                                                    key={
                                                                      option.value
                                                                    }
                                                                    value={
                                                                      option.value
                                                                    }
                                                                  >
                                                                    {
                                                                      option.label
                                                                    }
                                                                  </option>
                                                                ),
                                                              )}
                                                            </select>
                                                          </label>
                                                          <label
                                                            className={field}
                                                          >
                                                            النقاط
                                                            <input
                                                              name="points"
                                                              type="number"
                                                              min="0"
                                                              required
                                                              defaultValue={String(
                                                                question.points ??
                                                                  0,
                                                              )}
                                                              className={
                                                                control
                                                              }
                                                            />
                                                          </label>
                                                          <label
                                                            className={field}
                                                          >
                                                            الترتيب
                                                            <input
                                                              name="order"
                                                              type="number"
                                                              min="1"
                                                              required
                                                              defaultValue={String(
                                                                question.order ??
                                                                  questionIndex +
                                                                    1,
                                                              )}
                                                              className={
                                                                control
                                                              }
                                                            />
                                                          </label>
                                                          <button
                                                            disabled={busy}
                                                            className="h-10 rounded-lg border border-stroke px-3 text-xs font-semibold text-ink disabled:opacity-50"
                                                          >
                                                            حفظ
                                                          </button>
                                                        </form>
                                                      </details>
                                                      <ul className="mt-2 space-y-1 text-xs text-ink-muted">
                                                        {records(
                                                          question.options,
                                                        ).map((option) => (
                                                          <li
                                                            key={String(
                                                              option.id,
                                                            )}
                                                            className="quiz-option-row flex flex-wrap items-center justify-between gap-2"
                                                          >
                                                            <details className="min-w-0 flex-1">
                                                              <summary className="cursor-pointer">
                                                                {String(
                                                                  option.text,
                                                                )}
                                                                {option.isCorrect
                                                                  ? " · إجابة صحيحة"
                                                                  : ""}
                                                              </summary>
                                                              <form
                                                                onSubmit={(
                                                                  event,
                                                                ) => {
                                                                  event.preventDefault()

                                                                  const form =
                                                                    new FormData(
                                                                      event.currentTarget,
                                                                    )

                                                                  void updateOption(
                                                                    String(
                                                                      option.id,
                                                                    ),

                                                                    {
                                                                      text: String(
                                                                        form.get(
                                                                          "text",
                                                                        ) ?? "",
                                                                      ).trim(),

                                                                      isCorrect:
                                                                        form.get(
                                                                          "isCorrect",
                                                                        ) ===
                                                                        "on",

                                                                      order:
                                                                        Number(
                                                                          form.get(
                                                                            "order",
                                                                          ),
                                                                        ),
                                                                    },
                                                                  )
                                                                }}
                                                                className="mt-2 flex flex-wrap items-end gap-2"
                                                              >
                                                                <label
                                                                  className={
                                                                    field
                                                                  }
                                                                >
                                                                  نص الاختيار
                                                                  <input
                                                                    name="text"
                                                                    required
                                                                    defaultValue={String(
                                                                      option.text ??
                                                                        "",
                                                                    )}
                                                                    className={
                                                                      control
                                                                    }
                                                                  />
                                                                </label>
                                                                <label className="flex h-10 items-center gap-2 text-xs text-ink">
                                                                  <input
                                                                    name="isCorrect"
                                                                    type="checkbox"
                                                                    defaultChecked={
                                                                      option.isCorrect ===
                                                                      true
                                                                    }
                                                                  />{" "}
                                                                  صحيح
                                                                </label>
                                                                <label
                                                                  className={
                                                                    field
                                                                  }
                                                                >
                                                                  الترتيب
                                                                  <input
                                                                    name="order"
                                                                    type="number"
                                                                    min="1"
                                                                    required
                                                                    defaultValue={String(
                                                                      option.order ??
                                                                        1,
                                                                    )}
                                                                    className={
                                                                      control
                                                                    }
                                                                  />
                                                                </label>
                                                                <button
                                                                  disabled={
                                                                    busy
                                                                  }
                                                                  className="rounded-lg border border-stroke px-3 py-2 text-xs font-semibold text-ink disabled:opacity-50"
                                                                >
                                                                  حفظ
                                                                </button>
                                                              </form>
                                                            </details>
                                                            <button
                                                              type="button"
                                                              disabled={busy}
                                                              onClick={() => {
                                                                void confirmMutation(
                                                                  "حذف الاختيار؟",

                                                                  "سيتم حذف هذا الاختيار من السؤال.",

                                                                  () =>
                                                                    quizzesApi.deleteOption(
                                                                      String(
                                                                        option.id,
                                                                      ),
                                                                    ),

                                                                  "تم حذف الاختيار.",

                                                                  "حذف الاختيار",

                                                                  false,

                                                                  false,

                                                                  () =>
                                                                    setQuiz(
                                                                      (
                                                                        current,
                                                                      ) =>
                                                                        current
                                                                          ? {
                                                                              ...current,
                                                                              questions:
                                                                                records(
                                                                                  current.questions,
                                                                                ).map(
                                                                                  (
                                                                                    item,
                                                                                  ) => ({
                                                                                    ...item,
                                                                                    options:
                                                                                      records(
                                                                                        item.options,
                                                                                      ).filter(
                                                                                        (
                                                                                          entry,
                                                                                        ) =>
                                                                                          String(
                                                                                            entry.id,
                                                                                          ) !==
                                                                                          String(
                                                                                            option.id,
                                                                                          ),
                                                                                      ),
                                                                                  }),
                                                                                ),
                                                                            }
                                                                          : current,
                                                                    ),
                                                                )
                                                              }}
                                                              className="quiz-option-delete disabled:opacity-50"
                                                            >
                                                              حذف
                                                            </button>
                                                          </li>
                                                        ))}
                                                      </ul>
                                                      <form
                                                        id={`quiz-option-form-${String(question.id)}`}
                                                        onSubmit={(event) =>
                                                          void addOption(
                                                            String(question.id),

                                                            event,
                                                          )
                                                        }
                                                        className="mt-3 grid min-w-0 gap-2 xl:grid-cols-[minmax(0,1fr)_90px_auto_auto] xl:items-end"
                                                      >
                                                        <label
                                                          className={field}
                                                        >
                                                          إضافة اختيار
                                                          <input
                                                            name="text"
                                                            required
                                                            className={control}
                                                          />
                                                        </label>
                                                        <label className="flex h-10 items-center gap-2 text-xs text-ink">
                                                          <input
                                                            name="isCorrect"
                                                            type="checkbox"
                                                          />{" "}
                                                          صحيح
                                                        </label>
                                                        <label
                                                          className={field}
                                                        >
                                                          الترتيب
                                                          <input
                                                            name="order"
                                                            type="number"
                                                            min="1"
                                                            required
                                                            defaultValue={
                                                              records(
                                                                question.options,
                                                              ).length + 1
                                                            }
                                                            className={control}
                                                          />
                                                        </label>
                                                        <button
                                                          disabled={busy}
                                                          className="quiz-option-add disabled:opacity-50"
                                                        >
                                                          إضافة اختيار
                                                        </button>
                                                      </form>
                                                    </article>
                                                  ),
                                                )}
                                              </div>
                                            </section>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const opening = !addingQuestion
                                                setAddingQuestion(opening)
                                                if (opening)
                                                  window.setTimeout(
                                                    () =>
                                                      document
                                                        .getElementById(
                                                          "quiz-question-form",
                                                        )
                                                        ?.scrollIntoView({
                                                          behavior: "smooth",
                                                          block: "center",
                                                        }),
                                                    50,
                                                  )
                                              }}
                                              className="quiz-add-question-button"
                                            >
                                              <Plus
                                                size={16}
                                                aria-hidden="true"
                                              />
                                              {addingQuestion
                                                ? "إخفاء نموذج السؤال"
                                                : "إضافة سؤال"}
                                            </button>
                                            {addingQuestion && (
                                              <form
                                                id="quiz-question-form"
                                                onSubmit={(event) =>
                                                  void addQuestion(event)
                                                }
                                                className="grid gap-2 rounded-lg bg-canvas p-3 sm:grid-cols-2"
                                              >
                                                <label className={field}>
                                                  نص السؤال
                                                  <input
                                                    name="text"
                                                    required
                                                    className={control}
                                                  />
                                                </label>
                                                <label className={field}>
                                                  نوع السؤال
                                                  <select
                                                    name="type"
                                                    required
                                                    defaultValue="0"
                                                    className={control}
                                                  >
                                                    {QUESTION_TYPE_OPTIONS.map(
                                                      (option) => (
                                                        <option
                                                          key={option.value}
                                                          value={option.value}
                                                        >
                                                          {option.label}
                                                        </option>
                                                      ),
                                                    )}
                                                  </select>
                                                </label>
                                                <label className={field}>
                                                  النقاط
                                                  <input
                                                    name="points"
                                                    type="number"
                                                    min="0"
                                                    required
                                                    defaultValue="1"
                                                    className={control}
                                                  />
                                                </label>
                                                <label className={field}>
                                                  الترتيب
                                                  <input
                                                    name="order"
                                                    type="number"
                                                    min="1"
                                                    required
                                                    defaultValue={
                                                      records(quiz.questions)
                                                        .length + 1
                                                    }
                                                    className={control}
                                                  />
                                                </label>
                                                <button
                                                  disabled={busy}
                                                  className="rounded-lg bg-nuwa-base px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                                >
                                                  حفظ السؤال
                                                </button>
                                              </form>
                                            )}
                                            {attempts && (
                                              <ul className="rounded-lg bg-canvas p-3 text-xs text-ink-muted">
                                                {attempts.length
                                                  ? attempts.map((attempt) => (
                                                      <li
                                                        key={String(attempt.id)}
                                                        className="py-1"
                                                      >
                                                        محاولة{" "}
                                                        {String(attempt.id)} ·
                                                        النتيجة{" "}
                                                        {String(
                                                          attempt.score ?? "—",
                                                        )}{" "}
                                                        /{" "}
                                                        {String(
                                                          attempt.totalPoints ??
                                                            "—",
                                                        )}{" "}
                                                        ·{" "}
                                                        {attempt.passed
                                                          ? "اجتاز"
                                                          : "لم يجتز"}
                                                      </li>
                                                    ))
                                                  : "لا توجد محاولات مسجلة."}
                                              </ul>
                                            )}
                                          </div>
                                        )}
                                        {quizPreview && (
                                          <section
                                            className="mx-4 mb-4 rounded-2xl border border-nuwa-base/15 bg-nuwa-ice p-5 sm:mx-6"
                                            aria-label="معاينة الاختبار"
                                          >
                                            <p className="text-xs font-bold text-nuwa-base">
                                              معاينة الطالب
                                            </p>
                                            <h3 className="mt-2 text-lg font-bold text-ink">
                                              {String(
                                                quizPreview.title ||
                                                  "اختبار بدون عنوان",
                                              )}
                                            </h3>
                                            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-muted">
                                              {String(
                                                quizPreview.description ||
                                                  "لا يوجد وصف",
                                              )}
                                            </p>
                                            <div className="mt-4 flex flex-wrap gap-2 text-xs">
                                              <span className="rounded-full bg-white px-3 py-1.5">
                                                درجة النجاح:{" "}
                                                {String(
                                                  quizPreview.passingScore ||
                                                    "—",
                                                )}
                                              </span>
                                              <span className="rounded-full bg-white px-3 py-1.5">
                                                المحاولات:{" "}
                                                {String(
                                                  quizPreview.maxAttempts ||
                                                    "1",
                                                )}
                                              </span>
                                              <span className="rounded-full bg-white px-3 py-1.5">
                                                {
                                                  records(quiz?.questions)
                                                    .length
                                                }{" "}
                                                سؤال
                                              </span>
                                            </div>
                                            {records(quiz?.questions).map(
                                              (question, index) => (
                                                <article
                                                  key={String(
                                                    question.id ?? index,
                                                  )}
                                                  className="mt-3 rounded-xl border border-stroke bg-white p-4"
                                                >
                                                  <p className="text-sm font-semibold">
                                                    {index + 1}.{" "}
                                                    {String(
                                                      question.text ?? "سؤال",
                                                    )}
                                                  </p>
                                                  <p className="mt-1 text-xs text-ink-muted">
                                                    {String(
                                                      question.points ?? 0,
                                                    )}{" "}
                                                    درجة
                                                  </p>
                                                  {records(
                                                    question.options,
                                                  ).map(
                                                    (option, optionIndex) => (
                                                      <p
                                                        key={String(
                                                          option.id ??
                                                            optionIndex,
                                                        )}
                                                        className="mt-2 text-sm text-ink-muted"
                                                      >
                                                        ◯{" "}
                                                        {String(
                                                          option.text ?? "",
                                                        )}
                                                      </p>
                                                    ),
                                                  )}
                                                </article>
                                              ),
                                            )}
                                          </section>
                                        )}
                                      </div>
                                      <footer className="quiz-modal-footer">
                                        <span className="text-xs text-ink-muted">
                                          {busy
                                            ? "جارٍ حفظ التغييرات…"
                                            : quizDirty
                                              ? "لديك تغييرات لم تُحفظ بعد"
                                              : "تُحفظ التغييرات مباشرة عند تنفيذها"}
                                        </span>
                                        <div className="flex flex-wrap items-center gap-2">
                                          <button
                                            type="button"
                                            disabled={busy || quizLoading}
                                            onClick={() => {
                                              const form =
                                                document.getElementById(
                                                  "quiz-create-form",
                                                ) as HTMLFormElement | null
                                              const values = form
                                                ? new FormData(form)
                                                : new FormData()
                                              setQuizPreview({
                                                title: String(
                                                  values.get("title") ??
                                                    quiz?.title ??
                                                    "",
                                                ),
                                                description: String(
                                                  values.get("description") ??
                                                    quiz?.description ??
                                                    "",
                                                ),
                                                passingScore: String(
                                                  values.get("passingScore") ??
                                                    quiz?.passingScore ??
                                                    "",
                                                ),
                                                maxAttempts: String(
                                                  values.get("maxAttempts") ??
                                                    quiz?.maxAttempts ??
                                                    "1",
                                                ),
                                              })
                                              document
                                                .querySelector(
                                                  ".quiz-modal-content",
                                                )
                                                ?.scrollTo({
                                                  top: document.querySelector(
                                                    ".quiz-modal-content",
                                                  )?.scrollHeight,
                                                  behavior: "smooth",
                                                })
                                            }}
                                            className="quiz-action-button quiz-action-preview"
                                          >
                                            <Eye size={17} aria-hidden="true" />
                                            معاينة الاختبار
                                          </button>
                                          {quiz ? (
                                            <button
                                              type="button"
                                              disabled={busy}
                                              onClick={() =>
                                                void toggleQuizPublish()
                                              }
                                              className={`quiz-action-button disabled:cursor-wait disabled:opacity-50 ${
                                                quiz.isPublished
                                                  ? "quiz-action-unpublish"
                                                  : "quiz-action-publish"
                                              }`}
                                            >
                                              <Send
                                                size={16}
                                                aria-hidden="true"
                                              />
                                              {quiz.isPublished
                                                ? "إلغاء النشر"
                                                : "نشر الاختبار"}
                                            </button>
                                          ) : (
                                            <button
                                              type="submit"
                                              form="quiz-create-form"
                                              disabled={busy || quizLoading}
                                              className="quiz-action-button quiz-action-save disabled:cursor-wait disabled:opacity-50"
                                            >
                                              <Save
                                                size={16}
                                                aria-hidden="true"
                                              />
                                              {busy
                                                ? "جارٍ الحفظ…"
                                                : "حفظ كمسودة"}
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setQuizModalOpen(false)
                                            }
                                            className="quiz-action-button quiz-action-cancel"
                                          >
                                            <X size={16} aria-hidden="true" />
                                            إلغاء
                                          </button>
                                        </div>
                                      </footer>
                                    </section>
                                  </div>,
                                  document.body,
                                )}
                            </div>
                          </div>
                        </details>
                        <button
                          type="button"
                          disabled={quizLoading}
                          onClick={() => void openLessonQuiz(lessonId)}
                          aria-expanded={
                            openContentPanel === `lesson-${lessonId}`
                          }
                          className="mx-3 mb-3 mt-0 inline-flex min-h-11 w-[calc(100%-1.5rem)] items-center justify-center gap-2 rounded-xl bg-nuwa-base px-4 text-sm font-bold text-white shadow-sm transition hover:bg-nuwa-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nuwa-bright focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 sm:mx-4 sm:mb-4 sm:w-auto"
                        >
                          {quizLoading && quizLessonId === lessonId ? (
                            <>
                              <LoaderCircle
                                size={17}
                                className="animate-spin"
                                aria-hidden="true"
                              />
                              جارٍ تحميل الاختبار…
                            </>
                          ) : (
                            <>
                              <FileText size={17} aria-hidden="true" />
                              {lesson.hasQuiz === true || (quizLessonId === lessonId && quiz)
                                ? "إدارة اختبار الدرس"
                                : "إنشاء اختبار للدرس"}
                            </>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <details
                  name="teacher-course-content"
                  open={openContentPanel === `add-lesson-${moduleId}`}
                  onToggle={(event) => {
                    if (event.currentTarget.open)
                      setOpenContentPanel(`add-lesson-${moduleId}`)
                    else
                      setOpenContentPanel((current) =>
                        current === `add-lesson-${moduleId}` ? null : current,
                      )
                  }}
                  className="mt-4 rounded-xl border border-dashed border-[#abc7b5] bg-[#edf3ef]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl bg-[#e0e9e3] p-4 text-base font-bold text-nuwa-deep transition-colors hover:bg-[#d5e2da] [&::-webkit-details-marker]:hidden">
                    <span>
                      إضافة درس إلى: {String(module.title ?? "هذه الوحدة")}
                    </span>
                    <ChevronDown size={20} aria-hidden="true" />
                  </summary>
                  <form
                    onSubmit={(event) => void createLesson(moduleId, event)}
                    className="grid min-w-0 gap-3 border-t border-[#cbdcd1] bg-[#f8faf8] p-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_100px_auto] xl:items-end"
                  >
                    <label className={field}>
                      العنوان
                      <input
                        name="title"
                        required
                        placeholder="مثال: مقدمة الدرس"
                        className={control}
                      />
                    </label>
                    <label className={field}>
                      الوصف
                      <input
                        name="description"
                        required
                        placeholder="الموضوعات أو المهارة التي يغطيها الدرس"
                        className={control}
                      />
                    </label>
                    <label className={field}>
                      الترتيب
                      <input
                        name="order"
                        type="number"
                        min="1"
                        required
                        defaultValue={lessons.length + 1}
                        className={control}
                      />
                    </label>
                    <button
                      disabled={busy}
                      className="h-10 rounded-lg border border-stroke px-3 text-xs font-semibold text-ink disabled:opacity-50"
                    >
                      إضافة درس
                    </button>
                  </form>
                </details>
                </>)}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
