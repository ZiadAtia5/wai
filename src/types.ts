export type View =
  | "landing"
  | "login"
  | "register"
  | "public:courses"
  | "public:course-detail"
  | "public:teachers"
  | "teacher:platform"
  | "dashboard";

export interface NavigateParams {
  courseId?: string;
  teacherId?: string;
  search?: string;
  section?: string;
  replace?: boolean;
}

export interface NavigateFn {
  (view: View, params?: NavigateParams): void;
}
