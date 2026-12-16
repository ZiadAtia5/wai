export type View =
  | "landing"
  | "login"
  | "register"
  | "public:courses"
  | "public:course-detail"
  | "public:teachers"
  | "teacher:application"
  | "teacher:platform"
  | "dashboard";

export interface NavigateParams {
  courseId?: string;
  teacherId?: string;
  search?: string;
  section?: string;
  /** Where to send the person back after signing in. */
  returnTo?: string;
  replace?: boolean;
}

export interface NavigateFn {
  (view: View, params?: NavigateParams): void;
}
