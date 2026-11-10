"use client";

import { useEffect, useState } from "react";

/**
 * Subscribes to a CSS media query.
 *
 * Was hand-rolled in three places -- the request card, the conversation pane and the
 * management container -- each with its own useState/useEffect/addEventListener triple
 * and its own subtly different cleanup.
 *
 * `fallback` is what the hook returns on the server and for the first client render,
 * before matchMedia can be consulted. It matters: the docked request card passes `true`
 * so it renders expanded rather than flashing collapsed on every load.
 */
export function useMediaQuery(query: string, fallback = false) {
  const [matches, setMatches] = useState(fallback);

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const sync = () => setMatches(mediaQuery.matches);

    sync();
    mediaQuery.addEventListener("change", sync);
    return () => mediaQuery.removeEventListener("change", sync);
  }, [query]);

  return matches;
}
