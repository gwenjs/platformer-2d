// What loses a hero that falls, said to the author of the game. Dev only.
import { useLogger } from "@gwenjs/kit";

/** Says it: the margin, then the place where the hero comes back. */
export function useFallChecks(margin: number): (limit: number, at?: readonly number[]) => void {
  const logger = useLogger();
  if (!(margin >= 0))
    logger.warn(`The margin of \`useFallLimit\` is ${margin}. Give 0 or more world units.`);
  return (limit, at = []) => {
    if ((at[1] ?? limit) > limit)
      logger.warn(
        `The hero comes back at [${at.join(", ")}], under the limit of its level: ${limit}. It falls for ever. Put that place higher, or give a larger margin.`,
      );
  };
}
