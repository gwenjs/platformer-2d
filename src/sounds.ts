import { useEngine, useHook } from "#gwen/core";

/** Anything that plays: a sound of `@gwenjs/audio`, a `Howl`, an `Audio` element, or your own object. */
export interface Playable {
  play(): unknown;
}

/** Options of {@link usePlatformerSounds}: a sound for each thing that happens. */
export interface PlatformerSounds {
  /** The hero jumps, from the ground or in the air. */
  jump?: Playable;
  /** The hero touches the ground again. */
  land?: Playable;
  /** The hero lands on an enemy. */
  stomp?: Playable;
  /** The hero is hurt by an enemy. */
  hurt?: Playable;
  /** The hero takes a coin. */
  coin?: Playable;
  /** The hero fell out of its level. */
  fall?: Playable;
  /** The hero touches a respawn point. */
  respawnPoint?: Playable;
  /** The hero is back at its respawn point, or at the start of its level. */
  respawn?: Playable;
  /** The hero goes through a door. */
  door?: Playable;
}

/**
 * Plays a sound at each event of the kit, until the scene ends. It knows no package of sounds: give
 * it anything with a `play()`.
 *
 * @example
 * ```ts
 * usePlatformerSounds({ jump: new Audio("/jump.wav"), coin: new Audio("/coin.wav") });
 * ```
 */
export function usePlatformerSounds(sounds: PlatformerSounds): void {
  useEngine("usePlatformerSounds");
  useHook("platformer:jump", () => void sounds.jump?.play());
  useHook("platformer:land", () => void sounds.land?.play());
  useHook("platformer:stomp", () => void sounds.stomp?.play());
  useHook("platformer:hurt", () => void sounds.hurt?.play());
  useHook("platformer:coin", () => void sounds.coin?.play());
  useHook("platformer:fall", () => void sounds.fall?.play());
  useHook("platformer:respawn-point", () => void sounds.respawnPoint?.play());
  useHook("platformer:respawn", () => void sounds.respawn?.play());
  useHook("platformer:door", () => void sounds.door?.play());
}
