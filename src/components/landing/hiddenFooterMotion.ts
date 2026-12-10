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

/** Matches the approved standalone LOK footer reference motion. */
export const computeHiddenFooterFrame = (rawProgress: number): HiddenFooterFrame => {
  const progress = clamp(rawProgress);
  const revealProgress = smooth(progress / 0.55);
  const ink = smooth((progress - 0.65) / 0.30);

  return {
    progress,
    revealProgress,
    settleProgress: revealProgress,
    ink,
    scale: 0.94 + 0.06 * revealProgress,
    rotation: 5 * (1 - revealProgress),
    footerOffset: 14 * (1 - revealProgress),
    wordmarkOffset: 0,
    navigationOffset: 8 * (1 - revealProgress),
  };
};
