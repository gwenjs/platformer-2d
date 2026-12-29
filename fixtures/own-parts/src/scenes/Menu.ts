import { useBox } from "#gwen/visual";
import { defineActor, useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter } from "@gwenjs/core/scene";

const Title = defineActor("title", () => void useBox({ w: 80, h: 40, color: "#6a4c93" }));

/** A scene with no camera: it shows the start of the world, and not the place of the hero. */
export const Menu = defineScene("Menu", () => {
  const title = useActor(Title);
  onEnter(() => void title.spawn({ at: [100, 100] }));
});
