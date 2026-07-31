import { debounce, throttle } from "../lib/throttle";
import { redactText } from "@neoflo/shared";
import type { PortMessage } from "../lib/messaging";

export type EmitFn = (msg: PortMessage) => void;

function simpleHash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function elementDescriptor(el: Element) {
  const html = el as HTMLElement;
  const path: string[] = [];
  let cur: Element | null = el;
  let depth = 0;
  while (cur && depth < 6) {
    const tag = cur.tagName.toLowerCase();
    const id = cur.id ? `#${cur.id}` : "";
    path.unshift(`${tag}${id}`);
    cur = cur.parentElement;
    depth++;
  }
  const rawLabel =
    html.getAttribute("aria-label") ||
    (html as HTMLInputElement).name ||
    html.textContent?.trim().slice(0, 80) ||
    undefined;
  const label = rawLabel ? redactText(rawLabel).text.slice(0, 120) : undefined;
  const rect = html.getBoundingClientRect?.();
  return {
    role: html.getAttribute("role") ?? undefined,
    tag: el.tagName.toLowerCase(),
    label,
    selectorHash: simpleHash(path.join(">")),
    boundingBox: rect
      ? { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
      : undefined,
  };
}

/** Wire DOM activity signals → emit over port. */
export function installSignals(emit: EmitFn): () => void {
  const onClick = (ev: MouseEvent) => {
    const t = ev.target;
    if (!(t instanceof Element)) return;
    emit({
      type: "dom_signal",
      payload: {
        kind: "click",
        element: elementDescriptor(t),
        href: location.href,
        title: document.title,
      },
    });
  };

  const onScrollStop = debounce(() => {
    emit({
      type: "dom_signal",
      payload: {
        kind: "scroll_stop",
        href: location.href,
        title: document.title,
        scrollY: window.scrollY,
      },
    });
  }, 400);

  const onFocus = (ev: FocusEvent) => {
    const t = ev.target;
    emit({
      type: "dom_signal",
      payload: {
        kind: "focus_change",
        phase: "focus",
        element: t instanceof Element ? elementDescriptor(t) : undefined,
        href: location.href,
      },
    });
  };

  const onBlur = () => {
    emit({
      type: "dom_signal",
      payload: { kind: "focus_change", phase: "blur", href: location.href },
    });
  };

  const onVisibility = () => {
    emit({
      type: "dom_signal",
      payload: {
        kind: "visibility_change",
        state: document.visibilityState,
        href: location.href,
      },
    });
  };

  const onSubmit = (ev: Event) => {
    const t = ev.target;
    emit({
      type: "dom_signal",
      payload: {
        kind: "form_submit",
        element: t instanceof Element ? elementDescriptor(t) : undefined,
        href: location.href,
      },
    });
  };

  // Event only — never clipboard contents
  const onCopy = () =>
    emit({ type: "dom_signal", payload: { kind: "copy", href: location.href } });
  const onPaste = () =>
    emit({ type: "dom_signal", payload: { kind: "paste", href: location.href } });

  const onMutationBurst = throttle(() => {
    emit({
      type: "dom_signal",
      payload: { kind: "dom_mutation_burst", href: location.href },
    });
  }, 2000);

  const mo = new MutationObserver(() => onMutationBurst());
  mo.observe(document.documentElement, { childList: true, subtree: true, attributes: false });

  document.addEventListener("click", onClick, true);
  window.addEventListener("scroll", onScrollStop, { passive: true });
  window.addEventListener("focus", onFocus, true);
  window.addEventListener("blur", onBlur, true);
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("submit", onSubmit, true);
  document.addEventListener("copy", onCopy);
  document.addEventListener("paste", onPaste);

  return () => {
    mo.disconnect();
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("scroll", onScrollStop);
    window.removeEventListener("focus", onFocus, true);
    window.removeEventListener("blur", onBlur, true);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("submit", onSubmit, true);
    document.removeEventListener("copy", onCopy);
    document.removeEventListener("paste", onPaste);
  };
}
