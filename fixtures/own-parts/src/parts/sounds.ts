import type { PlatformerSounds } from "@gwenjs/platformer-2d";
import { Howl } from "howler";
import coin from "../art/coin.wav";
import jump from "../art/jump.wav";

/** The sounds of the game, played by Howler. */
const sounds: PlatformerSounds = {
  jump: new Howl({ src: jump }),
  coin: new Howl({ src: coin }),
};
export const useSounds = () => sounds;
