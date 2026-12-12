export function notifyDataChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("app-data-changed"));
  }
}
