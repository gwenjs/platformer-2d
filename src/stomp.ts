import type { Contact2D } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import type { PlatformerMovement } from "./movement.js";

export interface StomperOptions {
  bounce?: number;
  onHurt?: (enemy: EntityId, contact: Contact2D) => void;
}

export function useStomper(_movement: PlatformerMovement, _options: StomperOptions = {}): void {}

export function useStompable(_onStomp?: (hero: EntityId) => void): void {}
