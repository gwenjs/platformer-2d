/** The controls of the game, written by hand: the keys that are down. */
const down = new Set<string>();
addEventListener("keydown", (event) => down.add(event.code));
addEventListener("keyup", (event) => down.delete(event.code));

export const keys = {
  get right(): boolean {
    return down.has("KeyD");
  },
  get jump(): boolean {
    return down.has("KeyW");
  },
};
