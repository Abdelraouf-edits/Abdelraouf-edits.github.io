/** True when the visitor asked their OS to reduce motion. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** GSAP matchMedia condition for "animations allowed". */
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
