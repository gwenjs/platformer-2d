import { emit } from "@gwenjs/core";
import { defineActor, useActor, useEntityId } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";
import { onUpdate } from "@gwenjs/core/system";
import { useScore } from "@gwenjs/platformer-2d";
import { useSpy } from "../spy";

/** A coin of the game itself: it says that it is taken, three times. */
const Fountain = defineActor("fountain", () => {
  const id = useEntityId();
  const score = useScore({ coin: 10 });
  let given = 0;
  onUpdate(() => {
    if (given < 3) emit("platformer:coin", id, id);
    given += 1;
    window.points = score.points;
  });
});

/** The score alone: no coin of the kit, no hero and no level. */
export const Score = defineScene("Score", () => {
  useSpy("Score");
  const fountain = useActor(Fountain);
  onEnter(() => void fountain.spawn());
});
