/**
 * Types one key into a field as a browser would: a cancelable `beforeinput`, then, if nobody
 * cancelled it, the browser's own insertion and an `input` event.
 */
export function typeKey(element: HTMLInputElement | HTMLTextAreaElement, key: string): void {
  const view = element.ownerDocument.defaultView!;
  const event = new view.InputEvent("beforeinput", {
    bubbles: true,
    cancelable: true,
    inputType: "insertText",
    data: key,
  });
  if (!element.dispatchEvent(event)) return;
  element.setRangeText(key, element.selectionStart ?? 0, element.selectionEnd ?? 0, "end");
  element.dispatchEvent(
    new view.InputEvent("input", { bubbles: true, inputType: "insertText", data: key }),
  );
}

/** Types each character of `text` in turn. */
export function typeText(element: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  for (const key of text) typeKey(element, key);
}
