import { useState, type FormEvent } from "react";

import { Eye, EyeOff, KeyRound, LoaderCircle } from "lucide-react";

import { authApi } from "../../api/endpoints";

import { notifyError, notifySuccess } from "../../utils/notifications";

const field = "grid gap-1.5 text-sm font-semibold text-ink";

const control =
  "h-11 w-full !rounded-xl border border-stroke bg-white py-2 pe-11 ps-3 text-sm font-normal text-ink outline-none transition-all duration-200 ease-in-out focus:!rounded-xl focus:border-nuwa-base focus:outline-none focus:ring-0 focus-visible:!rounded-xl focus-visible:ring-0";

function PasswordField({
  name,
  autoComplete,
  minLength,
}: {
  name: string;
  autoComplete: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  const [blurred, setBlurred] = useState(false);

  function toggleVisibility() {
    setBlurred(true);
    setVisible((value) => !value);
    window.setTimeout(() => setBlurred(false), 16);
  }

  return (
    <span className="relative block">
      <input
        name={name}
        type={visible ? "text" : "password"}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        className={`${control} transition-[filter] duration-150 ease-out ${blurred ? "blur-[2px]" : "blur-0"}`}
      />
      <button
        type="button"
        onClick={toggleVisibility}
        aria-label={visible ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        aria-pressed={visible}
        className="absolute left-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-canvas hover:text-nuwa-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nuwa-base"
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </span>
  );
}

export default function ChangePasswordSection() {
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [done, setDone] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formElement = event.currentTarget;

    const form = new FormData(formElement);

    const currentPassword = String(form.get("currentPassword") ?? "");

    const newPassword = String(form.get("newPassword") ?? "");

    const confirmNewPassword = String(form.get("confirmNewPassword") ?? "");

    setError("");

    setDone("");

    if (newPassword !== confirmNewPassword) {
      setError("كلمتا المرور الجديدتان غير متطابقتين.");

      return;
    }

    setBusy(true);

    try {
      await authApi.changePassword({
        currentPassword,

        newPassword,

        confirmNewPassword,
      });

      formElement.reset();

      setDone("تم تغيير كلمة المرور بنجاح.");

      notifySuccess("تم تغيير كلمة المرور بنجاح.");
    } catch (cause) {
      // The API says exactly what is wrong (wrong current password, weak new
      // one), so that reason is what people see.
      const message =
        cause instanceof Error && cause.message.trim()
          ? cause.message
          : "تعذر تغيير كلمة المرور. حاول مرة أخرى.";

      setError(message);

      notifyError(cause, "تعذر تغيير كلمة المرور. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-stroke bg-white shadow-nuwa">
      <div className="border-b border-stroke/70 px-5 py-4 sm:px-7">
        <h3 className="flex items-center gap-2 text-base font-bold text-ink">
          <KeyRound size={18} className="text-nuwa-base" aria-hidden="true" />
          تغيير كلمة المرور
        </h3>
        <p className="mt-1 text-sm text-ink-muted">
          أدخل كلمة المرور الحالية ثم كلمة المرور الجديدة مرتين.
        </p>
      </div>
      <form
        onSubmit={handleSubmit}
        className="grid gap-4 px-5 py-5 sm:grid-cols-3 sm:px-7"
      >
        <label className={field}>
          كلمة المرور الحالية
          <PasswordField
            name="currentPassword"
            autoComplete="current-password"
          />
        </label>
        <label className={field}>
          كلمة المرور الجديدة
          <PasswordField
            name="newPassword"
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        <label className={field}>
          تأكيد كلمة المرور الجديدة
          <PasswordField
            name="confirmNewPassword"
            minLength={8}
            autoComplete="new-password"
          />
        </label>
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-3"
          >
            {error}
          </p>
        )}
        {done && !error && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:col-span-3"
          >
            {done}
          </p>
        )}
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-nuwa-base px-5 text-sm font-bold text-white transition hover:bg-nuwa-deep disabled:cursor-wait disabled:opacity-60"
          >
            {busy && <LoaderCircle size={16} className="animate-spin" />}
            حفظ كلمة المرور
          </button>
        </div>
      </form>
    </section>
  );
}
