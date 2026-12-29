import type { PlatformerSounds } from "@gwenjs/platformer-2d";
import coin from "./art/coin.wav";
import door from "./art/door.wav";
import fall from "./art/fall.wav";
import hurt from "./art/hurt.wav";
import jump from "./art/jump.wav";
import stomp from "./art/stomp.wav";

/** The sound of each thing that happens. What you remove from here makes no sound. */
export const sounds: PlatformerSounds = {
  jump: new Audio(jump),
  stomp: new Audio(stomp),
  coin: new Audio(coin),
  hurt: new Audio(hurt),
  fall: new Audio(fall),
  door: new Audio(door),
};
