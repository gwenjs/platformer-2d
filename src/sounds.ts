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
}

export function usePlatformerSounds(_sounds: PlatformerSounds): void {}
