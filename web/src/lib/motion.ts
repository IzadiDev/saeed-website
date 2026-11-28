export const prefersReducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const canHover = () => typeof matchMedia !== "undefined" && matchMedia("(hover: hover)").matches;
