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
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

/**
 * Computes the layered compact hidden-footer animation frame from normalized scroll progress [0..1]:
 * - Phase 1 (0–66%): Foreground section glides smoothly upward uncovering the footer underneath.
 *   Uses a C1 cubic Hermite curve (slope 1.0 at start -> 0.0 at 66%) so reveal >= progress everywhere
 *   (zero gap above or below the foreground section at any viewport size) while transitioning
 *   the footer from subtle recessed perspective into its resting plane with navigation parallax.
 * - Phase 2 (58–68%): Complete LOK wordmark rests visibly exposed as thin outlined typography (ink = 0).
 * - Phase 3 (68–97%): Stationary footer progressively fills all three LOK letters bottom-to-top with solid ink.
 * - Phase 4 (97–100%): Final solid, bold LOK wordmark sits settled cleanly in place.
 */
export const computeHiddenFooterFrame = (rawProgress: number): HiddenFooterFrame => {
  const progress = clamp(rawProgress);

  const revealT = clamp(progress / 0.66);
  const revealProgress =
    revealT >= 1 ? 1 : clamp(0.66 * revealT + revealT * revealT * (1.68 - 1.34 * revealT));
  const settleProgress = smooth(progress / 0.66);
  const ink = smooth((progress - 0.68) / 0.29);

  const scale = 0.94 + 0.06 * settleProgress;
  const rotation = 5.5 * (1 - settleProgress);
  const footerOffset = 16 * (1 - settleProgress);
  const wordmarkOffset = 18 * (1 - settleProgress);
  const navigationOffset = 12 * (1 - settleProgress);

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

/**
 * Timing curve for standalone document pages (Help & Legal) where the sticky footer
 * sits directly behind the scrollable article column.
 */
export const computeStandaloneFooterFrame = (rawProgress: number): HiddenFooterFrame => {
  const progress = clamp(rawProgress);
  const settleProgress = smooth(progress / 0.62);
  const ink = smooth((progress - 0.62) / 0.34);

  return {
    progress,
    revealProgress: settleProgress,
    settleProgress,
    ink,
    scale: 0.94 + 0.06 * settleProgress,
    rotation: 5.5 * (1 - settleProgress),
    footerOffset: 16 * (1 - settleProgress),
    wordmarkOffset: 18 * (1 - settleProgress),
    navigationOffset: 12 * (1 - settleProgress),
  };
};
