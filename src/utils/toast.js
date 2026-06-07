export const APP_TOAST_EVENT = "app:toast";

export function showToast({ type = "info", title = "", message = "" }) {
  window.dispatchEvent(
    new CustomEvent(APP_TOAST_EVENT, {
      detail: {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type,
        title,
        message,
      },
    }),
  );
}
