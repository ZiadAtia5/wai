import { ApiError, apiRequest, uploadToSignedUrl } from "./client"

export type ApiObject = Record<string, unknown>

export type QueryValue = string | number | boolean | undefined

export interface PageQuery extends Record<string, QueryValue> {
  page?: number

  pageSize?: number

  search?: string

  academicYear?: string | number

  teacherId?: string | number

  courseId?: string | number

  subjectId?: string | number

  price?: string | number
}

function queryString(query: Record<string, QueryValue> = {}): string {
  const params = new URLSearchParams()

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value))
  })

  const value = params.toString()

  return value ? `?${value}` : ""
}

function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  return apiRequest<T>(path, {
    method,

    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

function upload<T>(
  path: string,

  file: File,

  fields: Record<string, string> = {},
): Promise<T> {
  const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000

  const form = new FormData()

  form.append("file", file)

  Object.entries(fields).forEach(([key, value]) => form.append(key, value))

  return apiRequest<T>(path, { method: "POST", body: form }, UPLOAD_TIMEOUT_MS)
}

const get = <T>(path: string) => send<T>("GET", path)

const post = <T>(path: string, body?: unknown) => send<T>("POST", path, body)

const postWithoutAuth = <T>(path: string, body: unknown) =>
  apiRequest<T>(path, {
    method: "POST",

    body: JSON.stringify(body),

    skipAuth: true,
  })

const put = <T>(path: string, body?: unknown) => send<T>("PUT", path, body)

const del = <T>(path: string) => send<T>("DELETE", path)

const idPath = (id: string | number) => encodeURIComponent(String(id))

export const authApi = {
  submitTeacherApplication: (body: ApiObject) =>
    postWithoutAuth<unknown>("/teacher-applications", body),

  teacherApplicationStatus: (email: string) =>
    apiRequest<unknown>(`/teacher-applications/status${queryString({ email })}`, { method: "GET", skipAuth: true }),
  registerStudent: (body: ApiObject) =>
    postWithoutAuth<unknown>("/auth/register/student", body),

  login: (body: ApiObject) => postWithoutAuth<unknown>("/auth/login", body),

  changePassword: (body: ApiObject) =>
    post<void>("/auth/change-password", body),
}

export const adminApi = {
  teacherApplications: (query: PageQuery = {}) =>
    get<unknown>(`/admin/teacher-applications${queryString(query)}`),

  teacherApplication: (id: string | number) =>
    get<unknown>(`/admin/teacher-applications/${idPath(id)}`),

  reviewTeacherApplication: (id: string | number, body: ApiObject) =>
    put<unknown>(`/admin/teacher-applications/${idPath(id)}/review`, body),

  approveTeacherApplication: (id: string | number) =>
    put<unknown>(`/admin/teacher-applications/${idPath(id)}/approve`),

  rejectTeacherApplication: (id: string | number, body: ApiObject) =>
    put<unknown>(`/admin/teacher-applications/${idPath(id)}/reject`, body),
  me: () => get<unknown>("/admin/me"),

  updateMe: (body: ApiObject) => put<unknown>("/admin/me", body),

  uploadProfileImage: (file: File) =>
    upload<unknown>("/admin/me/profile-image", file),

  deleteProfileImage: () => del<unknown>("/admin/me/profile-image"),

  createTeacher: (body: ApiObject) => post<unknown>("/admin/teachers", body),

  teachers: (query: PageQuery = {}) =>
    get<unknown>(`/admin/teachers${queryString(query)}`),

  teacher: (id: string | number) =>
    get<unknown>(`/admin/teachers/${idPath(id)}`),

  updateTeacher: (id: string | number, body: ApiObject) =>
    put<unknown>(`/admin/teachers/${idPath(id)}`, body),

  /** The plain call answers 409 with what it would destroy; force deletes it all. */
  deleteTeacher: (id: string | number, force = false) =>
    del<void>(`/admin/teachers/${idPath(id)}${force ? "?force=true" : ""}`),

  disableTeacher: (id: string | number) =>
    put<unknown>(`/admin/teachers/${idPath(id)}/disable`),

  enableTeacher: (id: string | number) =>
    put<unknown>(`/admin/teachers/${idPath(id)}/enable`),

  students: (query: PageQuery = {}) =>
    get<unknown>(`/admin/students${queryString(query)}`),

  pendingStudents: (query: PageQuery = {}) =>
    get<unknown>(`/admin/students/pending${queryString(query)}`),

  approveStudent: (id: string | number) =>
    put<unknown>(`/admin/students/${idPath(id)}/approve`),

  rejectStudent: (id: string | number) =>
    del<void>(`/admin/students/${idPath(id)}/reject`),

  student: (id: string | number) =>
    get<unknown>(`/admin/students/${idPath(id)}`),

  subjects: () => get<unknown>("/admin/subjects"),

  approveSubject: (id: string | number) =>
    put<unknown>(`/admin/subjects/${idPath(id)}/approve`),

  createSubject: (body: ApiObject) => post<unknown>("/admin/subjects", body),

  updateSubject: (id: string | number, body: ApiObject) =>
    put<unknown>(`/admin/subjects/${idPath(id)}`, body),

  deleteSubject: (id: string | number) =>
    del<void>(`/admin/subjects/${idPath(id)}`),

  courses: (query: PageQuery = {}) =>
    get<unknown>(`/admin/courses${queryString(query)}`),

  publishCourse: (id: string | number) =>
    put<unknown>(`/admin/courses/${idPath(id)}/publish`),

  unpublishCourse: (id: string | number) =>
    put<unknown>(`/admin/courses/${idPath(id)}/unpublish`),

  stats: () => get<unknown>("/admin/stats"),
}

export const studentsApi = {
  me: () => get<unknown>("/students/me"),

  updateMe: (body: ApiObject) => put<unknown>("/students/me", body),

  uploadProfileImage: (file: File) =>
    upload<unknown>("/students/me/profile-image", file),

  deleteProfileImage: () => del<unknown>("/students/me/profile-image"),

  list: (query: PageQuery = {}) =>
    get<unknown>(`/students${queryString(query)}`),

  byId: (id: string | number) => get<unknown>(`/students/${idPath(id)}`),

  enrollments: (query: PageQuery = {}) =>
    get<unknown>(`/students/me/enrollments${queryString(query)}`),

  enrollment: (id: string | number) =>
    get<unknown>(`/students/me/enrollments/${idPath(id)}`),

  cancelEnrollment: (id: string | number) =>
    del<void>(`/students/me/enrollments/${idPath(id)}`),

  courseDetail: (courseId: string | number) =>
    get<unknown>(`/students/me/courses/${idPath(courseId)}`),

  courseProgress: (courseId: string | number) =>
    get<unknown>(`/students/me/courses/${idPath(courseId)}/progress`),

  updateLessonProgress: (lessonId: string | number, body: ApiObject) =>
    put<unknown>(`/students/me/lessons/${idPath(lessonId)}/progress`, body),
}

export const teachersApi = {
  list: (query: PageQuery = {}) =>
    get<unknown>(`/teachers${queryString(query)}`),

  byId: (id: string | number) => get<unknown>(`/teachers/${idPath(id)}`),

  publicById: (id: string | number) =>
    apiRequest<unknown>(`/teachers/${idPath(id)}`, {
      method: "GET",

      skipAuth: true,
    }),

  courses: (teacherId: string | number, query: PageQuery = {}) =>
    get<unknown>(`/teachers/${idPath(teacherId)}/courses${queryString(query)}`),

  me: () => get<unknown>("/teachers/me"),

  updateMe: (body: ApiObject) => put<unknown>("/teachers/me", body),

  uploadProfileImage: (file: File) =>
    upload<unknown>("/teachers/me/profile-image", file),

  deleteProfileImage: () => del<unknown>("/teachers/me/profile-image"),

  stats: () => get<unknown>("/teachers/me/stats"),

  coursesMine: (query: PageQuery = {}) =>
    get<unknown>(`/teachers/me/courses${queryString(query)}`),

  proposeSubject: (body: ApiObject) =>
    post<unknown>("/teachers/me/subjects", body),

  createCourse: (body: ApiObject) =>
    post<unknown>("/teachers/me/courses", body),

  course: (courseId: string | number) =>
    get<unknown>(`/teachers/me/courses/${idPath(courseId)}`),

  updateCourse: (courseId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/courses/${idPath(courseId)}`, body),

  deleteCourse: (courseId: string | number, force = false) =>
    del<void>(
      `/teachers/me/courses/${idPath(courseId)}${force ? "?force=true" : ""}`,
    ),

  publishCourse: (courseId: string | number) =>
    put<unknown>(`/teachers/me/courses/${idPath(courseId)}/publish`),

  unpublishCourse: (courseId: string | number) =>
    put<unknown>(`/teachers/me/courses/${idPath(courseId)}/unpublish`),

  uploadCourseCover: (courseId: string | number, file: File) =>
    upload<unknown>(`/teachers/me/courses/${idPath(courseId)}/cover`, file),

  deleteCourseCover: (courseId: string | number) =>
    del<unknown>(`/teachers/me/courses/${idPath(courseId)}/cover`),

  enrollmentRequests: (query: PageQuery = {}) =>
    get<unknown>(`/teachers/me/enrollment-requests${queryString(query)}`),

  approveEnrollment: (id: string | number) =>
    put<unknown>(`/teachers/me/enrollment-requests/${idPath(id)}/approve`),

  rejectEnrollment: (id: string | number) =>
    put<unknown>(`/teachers/me/enrollment-requests/${idPath(id)}/reject`),

  /** Puts an approved enrollment back on the waiting list; progress is kept. */
  returnEnrollmentToPending: (id: string | number) =>
    put<unknown>(`/teachers/me/enrollment-requests/${idPath(id)}/pending`),

  createModule: (courseId: string | number, body: ApiObject) =>
    post<unknown>(`/teachers/me/courses/${idPath(courseId)}/modules`, body),

  updateModule: (moduleId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/modules/${idPath(moduleId)}`, body),

  deleteModule: (moduleId: string | number) =>
    del<void>(`/teachers/me/modules/${idPath(moduleId)}`),

  reorderModules: (courseId: string | number, body: ApiObject) =>
    put<void>(`/teachers/me/courses/${idPath(courseId)}/modules/reorder`, body),

  createLesson: (moduleId: string | number, body: ApiObject) =>
    post<unknown>(`/teachers/me/modules/${idPath(moduleId)}/lessons`, body),

  updateLesson: (lessonId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/lessons/${idPath(lessonId)}`, body),

  deleteLesson: (lessonId: string | number) =>
    del<void>(`/teachers/me/lessons/${idPath(lessonId)}`),

  reorderLessons: (moduleId: string | number, body: ApiObject) =>
    put<void>(`/teachers/me/modules/${idPath(moduleId)}/lessons/reorder`, body),

  uploadLessonVideo: async (
    lessonId: string | number,
    file: File,
    onProgress?: (percent: number | null) => void,
  ) => {
    const path = `/teachers/me/lessons/${idPath(lessonId)}/video`
    const extension = file.name.split(".").pop()?.toLowerCase()
    const inferredContentType: Record<string, string> = {
      mp4: "video/mp4",
      m4v: "video/mp4",
      webm: "video/webm",
      mov: "video/quicktime",
      avi: "video/x-msvideo",
      mkv: "video/x-matroska",
    }
    const browserContentType = file.type.trim().toLowerCase()
    const contentType = browserContentType.startsWith("video/")
      ? browserContentType
      : (inferredContentType[extension ?? ""] ??
        (browserContentType && browserContentType !== "application/octet-stream"
          ? browserContentType
          : "application/octet-stream"))
    const directUpload = async () => {
      onProgress?.(null)
      const uploaded = await upload<unknown>(path, file)
      onProgress?.(100)
      return uploaded
    }

    let response: unknown
    try {
      response = await post<unknown>(`${path}/upload-url`, {
        fileName: file.name,
        contentType,
        sizeBytes: file.size,
      })
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        [404, 405, 501].includes(cause.status ?? 0)
      ) {
        return directUpload()
      }
      throw cause
    }
    const root =
      typeof response === "object" && response !== null
        ? response as ApiObject
        : {}
    const data =
      typeof root.data === "object" && root.data !== null
        ? root.data as ApiObject
        : root
    const uploadInfo =
      typeof data.upload === "object" && data.upload !== null
        ? data.upload as ApiObject
        : data
    const signedUrl = uploadInfo.url
    const storageKey = uploadInfo.storageKey
    const method = uploadInfo.method
    const headers = uploadInfo.headers
    const maxBytes = Number(uploadInfo.maxBytes)

    if (
      typeof signedUrl !== "string" ||
      !signedUrl.trim() ||
      typeof storageKey !== "string" ||
      !storageKey.trim()
    ) {
      throw new ApiError("لم يُعِد الخادم بيانات رفع الفيديو المطلوبة.")
    }
    if (Number.isFinite(maxBytes) && maxBytes > 0 && file.size > maxBytes) {
      const limitMb = (maxBytes / (1024 * 1024)).toFixed(0)
      throw new ApiError(
        `حجم الفيديو أكبر من الحد المسموح (${limitMb} ميجابايت).`,
      )
    }

    const uploadHeaders =
      typeof headers === "object" && headers !== null
        ? Object.fromEntries(
            Object.entries(headers).filter(
              ([, value]) => typeof value === "string",
            ),
          ) as Record<string, string>
        : {}

    try {
      await uploadToSignedUrl(
        signedUrl,
        file,
        typeof method === "string" && method.trim() ? method : "PUT",
        uploadHeaders,
        (percent) => onProgress?.(percent),
      )
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.status === undefined &&
        /انقطع الاتصال أثناء رفع الفيديو/.test(cause.message)
      ) {
        return directUpload()
      }
      throw cause
    }

    return apiRequest<unknown>(
      `${path}/confirm`,
      { method: "POST", body: JSON.stringify({ storageKey }) },
      120_000,
    )
  },

  uploadLessonVideoDirect: (lessonId: string | number, file: File) =>
    upload<unknown>(`/teachers/me/lessons/${idPath(lessonId)}/video`, file),

  setLessonYoutubeVideo: (lessonId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/lessons/${idPath(lessonId)}/video`, body),

  deleteLessonVideo: (lessonId: string | number) =>
    del<void>(`/teachers/me/lessons/${idPath(lessonId)}/video`),

  uploadLessonResource: (
    lessonId: string | number,

    file: File,

    name?: string,
  ) =>
    upload<unknown>(
      `/teachers/me/lessons/${idPath(lessonId)}/resources`,

      file,

      name ? { name } : {},
    ),

  addExternalLessonResource: (
    lessonId: string | number,

    name: string,

    externalUrl: string,
  ) => {
    const form = new FormData()

    form.set("name", name)

    form.set("externalUrl", externalUrl)

    return apiRequest<unknown>(
      `/teachers/me/lessons/${idPath(lessonId)}/resources`,

      { method: "POST", body: form },
    )
  },

  deleteResource: (resourceId: string | number) =>
    del<void>(`/teachers/me/resources/${idPath(resourceId)}`),
}

export const coursesApi = {
  list: (query: PageQuery = {}) =>
    get<unknown>(`/courses${queryString(query)}`),

  publicDetail: (courseId: string | number) =>
    apiRequest<unknown>(`/courses/${idPath(courseId)}`, {
      method: "GET",

      skipAuth: true,
    }),

  detail: (courseId: string | number) =>
    get<unknown>(`/courses/${idPath(courseId)}`),

  enroll: (courseId: string | number) =>
    post<unknown>(`/courses/${idPath(courseId)}/enroll`),
}

export const enrollmentsApi = {
  adminList: (query: PageQuery = {}) =>
    get<unknown>(`/admin/enrollments${queryString(query)}`),

  adminApprove: (id: string | number) =>
    put<unknown>(`/admin/enrollments/${idPath(id)}/approve`),

  adminReject: (id: string | number) =>
    put<unknown>(`/admin/enrollments/${idPath(id)}/reject`),
}

export const notificationsApi = {
  list: () => get<unknown>("/notifications"),

  markRead: (id: string | number) =>
    put<void>(`/notifications/${idPath(id)}/read`),

  markAllRead: () => put<void>("/notifications/read-all"),

  remove: (id: string | number) => del<void>(`/notifications/${idPath(id)}`),

  removeRead: () => del<void>("/notifications/read"),

  removeAll: () => del<void>("/notifications/all"),
}

export const quizzesApi = {
  createForLesson: (lessonId: string | number, body: ApiObject) =>
    post<unknown>(`/teachers/me/lessons/${idPath(lessonId)}/quiz`, body),

  forLesson: (lessonId: string | number) =>
    get<unknown>(`/lessons/${idPath(lessonId)}/quiz`),

  management: (quizId: string | number) =>
    get<unknown>(`/teachers/me/quizzes/${idPath(quizId)}`),

  update: (quizId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/quizzes/${idPath(quizId)}`, body),

  delete: (quizId: string | number) =>
    del<void>(`/teachers/me/quizzes/${idPath(quizId)}`),

  publish: (quizId: string | number) =>
    put<unknown>(`/teachers/me/quizzes/${idPath(quizId)}/publish`),

  unpublish: (quizId: string | number) =>
    put<unknown>(`/teachers/me/quizzes/${idPath(quizId)}/unpublish`),

  addQuestion: (quizId: string | number, body: ApiObject) =>
    post<unknown>(`/teachers/me/quizzes/${idPath(quizId)}/questions`, body),

  updateQuestion: (questionId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/questions/${idPath(questionId)}`, body),

  deleteQuestion: (questionId: string | number) =>
    del<void>(`/teachers/me/questions/${idPath(questionId)}`),

  reorderQuestions: (quizId: string | number, body: ApiObject) =>
    put<void>(`/teachers/me/quizzes/${idPath(quizId)}/questions/reorder`, body),

  addOption: (questionId: string | number, body: ApiObject) =>
    post<unknown>(`/teachers/me/questions/${idPath(questionId)}/options`, body),

  updateOption: (optionId: string | number, body: ApiObject) =>
    put<unknown>(`/teachers/me/options/${idPath(optionId)}`, body),

  deleteOption: (optionId: string | number) =>
    del<void>(`/teachers/me/options/${idPath(optionId)}`),

  submitAttempt: (quizId: string | number, body: ApiObject) =>
    post<unknown>(`/quizzes/${idPath(quizId)}/attempts`, body),

  attempts: (quizId: string | number) =>
    get<unknown>(`/quizzes/${idPath(quizId)}/attempts`),

  forTeacherLesson: (lessonId: string | number) =>
    get<unknown>(`/teachers/me/lessons/${idPath(lessonId)}/quiz`),

  teacherAttempts: (quizId: string | number) =>
    get<unknown>(`/teachers/me/quizzes/${idPath(quizId)}/attempts`),
}

export const subjectsApi = {
  list: (academicYear?: string | number) =>
    get<unknown>(`/subjects${queryString({ academicYear })}`),
}

export const academicYearsApi = { list: () => get<unknown>("/academic-years") }
