export const LIQUID_TOGGLE_TRACK_WIDTH = 76;
export const LIQUID_TOGGLE_TRACK_HEIGHT = 38;
export const LIQUID_TOGGLE_THUMB_SIZE = 30;
export const LIQUID_TOGGLE_PAD =
  (LIQUID_TOGGLE_TRACK_HEIGHT - LIQUID_TOGGLE_THUMB_SIZE) / 2;

export const LIQUID_TOGGLE_SHUT_X = LIQUID_TOGGLE_PAD;
export const LIQUID_TOGGLE_OPEN_X =
  LIQUID_TOGGLE_TRACK_WIDTH - LIQUID_TOGGLE_THUMB_SIZE - LIQUID_TOGGLE_PAD;
export const LIQUID_TOGGLE_MID_X =
  (LIQUID_TOGGLE_SHUT_X + LIQUID_TOGGLE_OPEN_X) / 2;

export const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));
