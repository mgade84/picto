import { useSyncExternalStore } from "react";

// The page's width without a scrollbar (clientWidth), so cards sized from it
// never cause horizontal scrolling. jsdom reports 0, hence the fallback.
function read() {
    return document.documentElement.clientWidth || window.innerWidth;
}

function subscribe(onChange) {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
}

/** The viewport's width in CSS pixels, updated on resize and rotation. */
export default function useViewportWidth() {
    return useSyncExternalStore(subscribe, read);
}
