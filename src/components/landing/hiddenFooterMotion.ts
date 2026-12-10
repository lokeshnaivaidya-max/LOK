export interface HiddenFooterFrame {
  progress: number;
  revealProgress: number;
  settleProgress: number;
  ink: number;
  scale: number;
  rotation: number;
  footerOffset: number;
  wordmarkOffset: number;
  navigationOffset: number;
}

export const clamp = (x: number): number => Math.max(0, Math.min(1, x));

export const smooth = (x: number): number => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};

/**
 * Computes the compact scroll-driven hidden-footer animation frame from normalized
 * uncover progress [0..1] = clamp((viewportHeight - footerTop) / footerHeight):
 * - 0.00–0.46: Preceding section rises, physically uncovering the complete outlined LOK
 *   wordmark at the bottom of the footer while recessed perspective begins to flatten.
 * - 0.46–0.58: Full outlined LOK wordmark rests visibly in crisp thin outline as the
 *   footer and parallax navigation continue settling into place.
 * - 0.58–0.96: Footer finishes uncovering and settling upright while solid ink fills
 *   all three LOK letters smoothly from bottom to top.
 * - 0.96–1.00: Fully revealed, flat, bold solid LOK wordmark.
 */
export const computeHiddenFooterFrame = (rawProgress: number): HiddenFooterFrame => {
  const progress = clamp(rawProgress);

  const revealProgress = smooth(progress / 0.56);
  const settleProgress = smooth(progress / 0.78);
  const navParallaxProgress = smooth(progress / 0.88);
  const wordmarkParallaxProgress = smooth(progress / 0.56);
  const ink = smooth((progress - 0.58) / 0.38);

  const scale = 0.93 + 0.07 * settleProgress;
  const rotation = 6 * (1 - settleProgress);
  const footerOffset = 18 * (1 - settleProgress);
  const wordmarkOffset = 12 * (1 - wordmarkParallaxProgress);
  const navigationOffset = 22 * (1 - navParallaxProgress);

  return {
    progress,
    revealProgress,
    settleProgress,
    ink,
    scale,
    rotation,
    footerOffset,
    wordmarkOffset,
    navigationOffset,
  };
};
