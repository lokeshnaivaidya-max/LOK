export interface HiddenFooterFrame {
  progress: number;
  reveal: number;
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

export const computeHiddenFooterFrame = (rawProgress: number): HiddenFooterFrame => {
  const progress = clamp(rawProgress);
  const reveal = smooth(progress / 0.8);
  const ink = smooth((progress - 0.26) / 0.74);

  const scale = 0.91 + 0.09 * reveal;
  const rotation = 7 * (1 - reveal);
  const footerOffset = 20 * (1 - reveal);
  const wordmarkOffset = 30 * (1 - reveal);
  const navigationOffset = 12 * (1 - reveal);

  return {
    progress,
    reveal,
    ink,
    scale,
    rotation,
    footerOffset,
    wordmarkOffset,
    navigationOffset,
  };
};
