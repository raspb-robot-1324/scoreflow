"use client";

import { useSyncExternalStore } from "react";
import { Toaster as Sonner } from "sonner";
import { PixelIcon } from "./pixel-icon";

const PHONE = "(max-width: 767px)";

function subscribe(listener: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** By the clock on a computer. On top on a phone, clear of the buttons below. */
export function Toaster() {
  const phone = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
  return (
    <Sonner
      position={phone ? "top-center" : "bottom-right"}
      offset={{ bottom: 74, right: 18 }}
      mobileOffset={{ top: 58, left: 14, right: 14 }}
      icons={{
        success: <PixelIcon name="check" className="mt-1 text-go" />,
        error: <PixelIcon name="warn" className="mt-0.5 text-stop" />,
        info: <PixelIcon name="dot" className="mt-1.5 text-blue" />,
      }}
      toastOptions={{ unstyled: true, classNames: { toast: "toast" } }}
    />
  );
}
