// The rules of the genre. No renderer, no input and no sound: a game brings its own.
export { Groups } from "./groups.js";
export { PlatformerHooks } from "./events.js";
export { useDash } from "./dash.js";
export type { DashOptions, DashSettings } from "./dash.js";
export { useDoubleJump } from "./double-jump.js";
export type { DoubleJumpSettings } from "./double-jump.js";
export type { PlatformerMove } from "./moves.js";
export { useWallSlide } from "./wall-slide.js";
export type { WallSlideSettings } from "./wall-slide.js";
export { useLadder } from "./ladder.js";
export type { LadderSettings } from "./ladder.js";
export { createPlatformerMotion } from "./motion.js";
export type {
  PlatformerIntent,
  PlatformerMotion,
  PlatformerMotionSettings,
  PlatformerRule,
  PlatformerStep,
} from "./motion.js";
export { PlatformerPlugin } from "./plugin.js";
export { usePlatformerMovement } from "./movement.js";
export type { PlatformerMovement, PlatformerMovementOptions } from "./movement.js";
export { useHeroSubject } from "./hero-subject.js";
export type { HeroState, HeroSubjectOptions } from "./hero-subject.js";
export type { Look, LookSubject } from "@gwenjs/schema";
export { useFallLimit } from "./fall.js";
export { useRespawnPoint } from "./respawn-point.js";
export { useCoin } from "./coin.js";
export type { CoinOptions } from "./coin.js";
export { Score, useScore } from "./score.js";
export type { ScoreOptions } from "./score.js";
export { usePlatformerSounds } from "./sounds.js";
export type { Playable, PlatformerSounds } from "./sounds.js";
export { useStompable, useStomper } from "./stomp.js";
export type { StomperOptions } from "./stomp.js";
export type {
  BlockProps,
  EnemyProps,
  HeroProps,
  PlacedLevel,
  PlatformerLevel,
  PlatformProps,
  RespawnPointProps,
} from "./level-data.js";
export { platformerLevel } from "./level-define.js";
export { usePlatformerLevel } from "./level.js";
export type { PlatformerActors } from "./level.js";
export { usePatrol } from "./patrol.js";
export type { PatrolOptions } from "./patrol.js";
