/** where a finger moves the screen: 'up' shows what is below, 'left' what is to the right */
export type SwipeWay = 'up' | 'down' | 'left' | 'right';

/** how long one swipe takes (ms) - slow enough to scroll, not a fling */
export const SWIPE_MS = 300;

/** the finger's line for a swipe on a screen of w x h pixels: [x1, y1, x2, y2], from 70% to 30% across its middle */
export function swipeLine(way: SwipeWay, w: number, h: number): [number, number, number, number] {
  const [x, y] = [Math.round(w / 2), Math.round(h / 2)];
  const [lowY, highY, rightX, leftX] = [Math.round(h * 0.7), Math.round(h * 0.3), Math.round(w * 0.7), Math.round(w * 0.3)];
  if (way === 'up') return [x, lowY, x, highY];
  if (way === 'down') return [x, highY, x, lowY];
  return way === 'left' ? [rightX, y, leftX, y] : [leftX, y, rightX, y];
}
