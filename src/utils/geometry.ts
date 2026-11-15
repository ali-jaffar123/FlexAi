export type LM = { x: number; y: number; v: number }; // normalized x,y in [0,1], visibility in [0,1]

/** Angle at b (degrees) formed by a-b-c. `aspect` = frameWidth/frameHeight, undoes the squashed 256x256 resize. */
export function angleDeg(a: LM, b: LM, c: LM, aspect: number): number {
  const abx = (a.x - b.x) * aspect, aby = a.y - b.y;
  const cbx = (c.x - b.x) * aspect, cby = c.y - b.y;
  const m = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (m === 0) return 0;
  const cos = Math.max(-1, Math.min(1, (abx * cbx + aby * cby) / m));
  return (Math.acos(cos) * 180) / Math.PI;
}
