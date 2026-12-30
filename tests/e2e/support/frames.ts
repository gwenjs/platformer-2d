/** A page whose time goes on frame by frame, at the rate of any screen: `page.clock` has 16 ms frames only. */
import type { Page } from "@playwright/test";

declare global {
  interface Window {
    /** Draws one frame, `ms` after the one before. */
    frame?: (ms: number) => void;
  }
}

/** Call it before the page is opened. */
export async function holdFrames(page: Page): Promise<void> {
  await page.addInitScript(() => {
    let now = 1000;
    let waiting = new Map<number, FrameRequestCallback>();
    let count = 0;
    performance.now = () => now;
    window.requestAnimationFrame = (callback) => {
      waiting.set((count += 1), callback);
      return count;
    };
    window.cancelAnimationFrame = (id) => void waiting.delete(id);
    window.frame = (ms) => {
      now += ms;
      const ready = waiting;
      waiting = new Map();
      for (const callback of ready.values()) callback(now);
    };
  });
}
export const frame = (page: Page, ms: number) => page.evaluate((time) => window.frame?.(time), ms);
