import { GwenError } from "@gwenjs/schema";

/** An error of the kit: its page is in the docs of the kit. */
export class PlatformerError extends GwenError {
  static readonly docsBase = "https://gwenjs.github.io/platformer-2d";
}
