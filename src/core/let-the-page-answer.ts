/**
 * Gives the browser a turn, for whatever has come in meanwhile. The island takes seven seconds and more to build. Built
 * in one go, the page answered nothing for as long, and a phone's browser offers to close a page that does so.
 *
 * Nothing is drawn yet, and no finger, key or button is listened to: the player and the page's controls are made after
 * the last of these turns, in one go. What can happen in one is that the graphics context is lost (lost-context.ts).
 */
export function letThePageAnswer(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve);
  });
}
