import { useSyncExternalStore, type ComponentProps } from "react";

const listen = (fn: () => void) => {
  window.addEventListener("popstate", fn);
  return () => window.removeEventListener("popstate", fn);
};
export const usePath = () => useSyncExternalStore(listen, () => location.pathname);

export function Link({ href, ...rest }: ComponentProps<"a"> & { href: string }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // open in new tab as usual
        e.preventDefault();
        history.pushState(null, "", href);
        window.dispatchEvent(new PopStateEvent("popstate"));
        window.scrollTo(0, 0);
      }}
      {...rest}
    />
  );
}
