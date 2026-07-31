import { debounce } from "../lib/throttle";

/**
 * SPA navigation fires no webNavigation onCommitted for pushState.
 * Patch history.pushState/replaceState and listen to popstate; debounce 250ms.
 */
export function installSpaRouter(onRoute: (url: string) => void): () => void {
  const notify = debounce(() => onRoute(location.href), 250);

  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);

  history.pushState = function (...args) {
    const r = origPush(...args);
    notify();
    return r;
  };
  history.replaceState = function (...args) {
    const r = origReplace(...args);
    notify();
    return r;
  };

  const onPop = () => notify();
  window.addEventListener("popstate", onPop);

  return () => {
    history.pushState = origPush;
    history.replaceState = origReplace;
    window.removeEventListener("popstate", onPop);
  };
}
