// The name of a group's own room in one game. Games that use it are never given the group's key, so nothing they show or share, such as a QR code,
// can lead back to the group's names or records. The name cannot be turned back into the key, and every game gets a different one.
// Used by the page and by the server.
export async function roomOf(game, key) {
  const sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`j-games-library ${game} room ${key}`));
  return Array.from(new Uint8Array(sum, 0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}
// A group's mark: three characters, so that games.js can name the groups that see a card (onlyFor) without holding a key. One key in about 4,000
// has the same mark, so it says nothing useful about the key and opens nothing. Used by the page only.
export const markOf = async (key) => (await roomOf("card", key)).slice(0, 3);
