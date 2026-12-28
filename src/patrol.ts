import { useKinematicBody } from "@gwenjs/physics2d";
import type { KinematicBodyHandle } from "@gwenjs/physics2d";

export interface PatrolOptions {
  readonly from: number;
  readonly to: number;
  readonly speed: number;
  readonly vertical?: boolean;
}

export function usePatrol(_options: PatrolOptions): KinematicBodyHandle {
  return useKinematicBody({ fixedRotation: true });
}
