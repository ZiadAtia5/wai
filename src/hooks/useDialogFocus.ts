import { useEffect, useRef, type RefObject } from "react"

/** Everything a keyboard can reach inside a dialog, in document order. */
const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

/** The overlays that are open right now; the last one is the one the keyboard belongs to. */
const openDialogs: symbol[] = []

/**
 * For an overlay with its own keyboard handling that sits on top of everything
 * (the confirmation dialog): while `open`, the dialog underneath stops trapping
 * Tab and stops closing on Escape, so the top one gets the keyboard.
 */
export function useTopmostOverlay(open: boolean): void {
  useEffect(() => {
    if (!open) return

    const token = Symbol("overlay")
    openDialogs.push(token)

    return () => {
      const index = openDialogs.indexOf(token)

      if (index >= 0) openDialogs.splice(index, 1)
    }
  }, [open])
}

function focusableInside(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => element.tabIndex >= 0 && element.getClientRects().length > 0,
  )
}

/**
 * Gives the focus back to the control that opened a dialog once it has closed.
 * A control that is disabled at that moment (its row is busy reloading) takes no
 * focus, so the attempt is repeated on the following frames while the focus is
 * nowhere, for a short while only. A control that already holds the focus is
 * never overridden.
 */
/**
 * The last control that received the focus. A dialog is often opened from a
 * control that is disabled a moment later while its data loads (the lesson
 * buttons while a quiz is loading); a disabled control holds no focus, so the
 * page itself would be remembered as the opener. The control stays known here.
 */
let lastFocused: HTMLElement | null = null

if (typeof document !== "undefined") {
  document.addEventListener("focusin", (event) => {
    if (event.target instanceof HTMLElement) lastFocused = event.target
  })
}

/**
 * Gives the focus back to the control that opened a dialog once it has closed.
 * A control that is disabled at that moment (its row is busy reloading) takes
 * no focus, so the attempt is repeated on the following frames while the focus
 * is nowhere, for a short while only. A control that already holds the focus
 * is never overridden.
 */
function returnFocus(
  opener: HTMLElement | null,
  dialog: HTMLElement | null,
  frames = 180,
): void {
  if (!opener?.isConnected) return

  const active = document.activeElement
  // the focus is still on the dialog that has just closed, or nowhere
  const released =
    !active ||
    !active.isConnected ||
    active === document.body ||
    active === opener ||
    (dialog !== null && dialog.contains(active))

  // the focus already went somewhere on purpose (another dialog, the page behind): it stays there
  if (!released) return

  opener.focus()

  if (document.activeElement !== document.body || frames <= 1) return

  requestAnimationFrame(() => returnFocus(opener, dialog, frames - 1))
}

/**
 * Hides everything around the dialog from the keyboard, the pointer and screen
 * readers while it is open. Only the elements marked here are ever unmarked, so a
 * dialog opened from another dialog leaves the outer one's work in place.
 */
function makeSurroundingsInert(dialog: HTMLElement): () => void {
  const marked: HTMLElement[] = []

  let node: HTMLElement | null = dialog

  while (node && node.parentElement && node !== document.body) {
    let sibling: Element | null = node.parentElement.firstElementChild

    while (sibling) {
      // a live region (the toasts) stays reachable so it can still announce,
      // and a backdrop stays clickable because clicking it closes the dialog
      if (
        sibling !== node &&
        sibling instanceof HTMLElement &&
        !sibling.hasAttribute("inert") &&
        !sibling.hasAttribute("aria-live") &&
        !sibling.hasAttribute("data-dialog-backdrop")
      ) {
        sibling.setAttribute("inert", "")
        marked.push(sibling)
      }

      sibling = sibling.nextElementSibling
    }

    node = node.parentElement
  }

  return () => {
    marked.forEach((element) => element.removeAttribute("inert"))
  }
}

/**
 * The focus behaviour every overlay needs: the page stops scrolling, focus moves
 * into the dialog, Tab and Shift+Tab stay inside it, Escape closes it, and the
 * control that opened it gets its focus back when it closes.
 *
 * `dialogRef` points at the `role="dialog"` element and `open` says whether it
 * is showing, so an overlay that stays mounted (a drawer, a sidebar) can use
 * the hook once. `initialFocus` names the control to focus first; without it the
 * first focusable control is used.
 */
export function useDialogFocus(
  dialogRef: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
  initialFocus?: RefObject<HTMLElement | null>,
): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return

    const token = Symbol("dialog")
    openDialogs.push(token)

    // the focus left inside the dialog belongs to the dialog, not to an opener
    const focused =
      document.activeElement instanceof HTMLElement &&
      !dialog.contains(document.activeElement)
        ? document.activeElement
        : null
    // The control that was clicked is disabled by the same update (its data is loading), so it
    // holds no focus any more; it was the last control to receive the focus.
    const clicked = lastFocused?.matches(":disabled") ? lastFocused : null
    const opener = focused && focused !== document.body ? focused : clicked
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const releaseInert = makeSurroundingsInert(dialog)

    const focusFirst = () => {
      const target = initialFocus?.current ?? focusableInside(dialog)[0] ?? dialog
      target.focus()
    }

    focusFirst()

    // Tab is handled on the way down, so a field that stops the event cannot
    // let focus leave the dialog.
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || openDialogs[openDialogs.length - 1] !== token) {
        return
      }

      const focusable = focusableInside(dialog)

      if (!focusable.length) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const current = document.activeElement
      const outside = !dialog.contains(current)

      if (event.shiftKey && (outside || current === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (outside || current === last)) {
        event.preventDefault()
        first.focus()
      }
    }

    // Escape is handled on the way up, so a control that already dealt with it
    // (preventDefault) is left alone.
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return
      if (openDialogs[openDialogs.length - 1] !== token) return

      event.preventDefault()
      onCloseRef.current()
    }

    document.addEventListener("keydown", handleTab, true)
    document.addEventListener("keydown", handleEscape)

    return () => {
      document.removeEventListener("keydown", handleTab, true)
      document.removeEventListener("keydown", handleEscape)
      openDialogs.splice(openDialogs.indexOf(token), 1)
      releaseInert()
      document.body.style.overflow = previousOverflow

      returnFocus(opener, dialog)
    }
  }, [open, dialogRef, initialFocus])
}
