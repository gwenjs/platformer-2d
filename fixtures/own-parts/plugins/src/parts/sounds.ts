import { defineAsset, useAsset } from "@gwenjs/assets";
import { useSound } from "@gwenjs/audio";
import type { PlatformerSounds } from "@gwenjs/platformer-2d";

const jump = defineAsset("audio", new URL("../art/jump.wav", import.meta.url));
const coin = defineAsset("audio", new URL("../art/coin.wav", import.meta.url));

/** The sounds of the game, played by `@gwenjs/audio`. The scene loads them before it starts. */
export function useSounds(): PlatformerSounds {
  useAsset(jump);
  useAsset(coin);
  return { jump: useSound(jump), coin: useSound(coin) };
}
