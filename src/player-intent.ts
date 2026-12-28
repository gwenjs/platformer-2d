import type { PlatformerIntent } from "./motion.js";

export const usePlayerIntent =
  (_player = 0) =>
  (): PlatformerIntent => ({
    x: 0,
    jumpPressed: false,
    jumpHeld: false,
  });
