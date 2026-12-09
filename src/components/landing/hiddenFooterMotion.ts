export interface HiddenFooterFrame {
  progress: number;
  curtainProgress: number;
  settleProgress: number;
  ink: number;
  foregroundTranslatePercent: number;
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
 * Computes the 5-phase layered hidden-footer animation frame from normalized scroll progress [0..1]:
 * - Phase 1 (0–15%): Footer sits behind the foreground section in recessed perspective (0.91 scale, 7deg tilt).
 * - Phase 2 (15–55%): Foreground glides physically upward (-104%), uncovering the footer as it flattens (0.91->1, 7deg->0deg).
 * - Phase 3 (55–65%): Entire LOK wordmark rests visibly exposed as thin outlined typography (ink stays 0).
 * - Phase 4 (65–95%): Footer stays stationary while all three LOK letters fill smoothly from bottom to top.
 * - Phase 5 (95–100%): Final solid, bold composition settles in place before max scroll.
 */
export const computeHiddenFooterFrame = (rawProgress: number): HiddenFooterFrame => {
  const progress = clamp(rawProgress);

  const curtainProgress = smooth((progress - 0.12) / 0.43);
  const settleProgress = smooth((progress - 0.15) / 0.4);
  const ink = smooth((progress - 0.65) / 0.3);

  const foregroundTranslatePercent = curtainProgress === 0 ? 0 : -104 * curtainProgress;
  const scale = 0.91 + 0.09 * settleProgress;
  const rotation = 7 * (1 - settleProgress);
  const footerOffset = 20 * (1 - settleProgress);
  const wordmarkOffset = 28 * (1 - settleProgress);
  const navigationOffset = 14 * (1 - settleProgress);

  return {
    progress,
    curtainProgress,
    settleProgress,
    ink,
    foregroundTranslatePercent,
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
  const settleProgress = smooth(progress / 0.65);
  const ink = smooth((progress - 0.52) / 0.44);

  return {
    progress,
    curtainProgress: settleProgress,
    settleProgress,
    ink,
    foregroundTranslatePercent: 0,
    scale: 0.91 + 0.09 * settleProgress,
    rotation: 7 * (1 - settleProgress),
    footerOffset: 20 * (1 - settleProgress),
    wordmarkOffset: 28 * (1 - settleProgress),
    navigationOffset: 12 * (1 - settleProgress),
  };
};
