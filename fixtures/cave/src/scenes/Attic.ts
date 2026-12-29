import { useActor } from "@gwenjs/core/actor";
import { defineScene, onEnter, useSystem } from "@gwenjs/core/scene";
import { use2DCamera } from "@gwenjs/camera2d";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { Hero } from "@gwenjs/platformer-2d/player";
import { image } from "@gwenjs/sprite";
import stone from "../art/stone.png";
import { attic, loft } from "../levels/attic";
import { Spy } from "../spy";

export const Attic = defineScene("Attic", () => {
  usePlatformerLooks({ block: image(stone, { repeat: [20, 20], pixelated: true }) });
  const { hero, bounds } = usePlatformerLevel(attic, { hero: Hero, block: Block });
  usePlatformerLevel(loft, { hero: Hero, block: Block });
  // A floor of the game, on the left and under the two levels: they do not know it.
  const cellar = useActor(Block);
  const boxes = [{ w: 600, h: 40, offsetX: 0, offsetY: 0 }];
  onEnter(() => void cellar.spawn({ boxes }, { at: [-700, 620] }));
  // The top of the level is a ceiling for the view.
  const camera = use2DCamera({ bounds });
  useSystem(Spy(hero));
  onEnter(() => camera.follow(hero.entityId, { lerp: 1 }));
});
