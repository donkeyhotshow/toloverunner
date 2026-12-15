/** The track stays in view while the framing moves with the runner. */
export function chaseFraming(x: number, y: number, sliding: boolean, reduced: boolean) {
  const lane = Math.min(3, Math.max(-3, Number.isFinite(x) ? x : 0));
  const air = Math.min(4, Math.max(0, Number.isFinite(y) ? y : 0));
  return {
    cameraX: lane * (reduced ? .32 : .55),
    cameraLift: air * (reduced ? .18 : .39),
    aimX: lane * (reduced ? .43 : .70),
    aimLift: air * (reduced ? .16 : .32) - (sliding && !reduced ? .10 : 0),
  };
}
