import { defineActor } from "#gwen/actor";
import { useHudText } from "#gwen/hud";
import { onRender } from "#gwen/system";
import { useScore } from "../score.js";

/** The points of the scene, at the top left of the screen. It counts them too, and needs no physics. */
export const ScoreText = /* @__PURE__ */ defineActor("platformer:score-text", () => {
  const score = useScore();
  const text = useHudText("score", "top-left");
  let shown = Number.NaN;
  // The last phase of a frame: every point of this frame is counted, whatever sent it.
  onRender(() => {
    if (score.points === shown) return;
    shown = score.points;
    text.set(`SCORE ${shown}`);
  });
});
