// Draw just below the physics ground so avatar and obstacle feet stay visible.
export const ROAD_SURFACE_Y = -0.025;

// The road must share the same flat world space as pickups, hazards and the runner.
// Shader-only vertical bending makes distant coins float above or beside the road.
export const ROAD_CURVATURE = 0;

export function getTrackLayout(width: number) {
  const frontZ = -520;
  const backZ = 28;
  return {
    frontZ,
    backZ,
    centerZ: (frontZ + backZ) / 2,
    length: backZ - frontZ,
    wallX: width / 2 + 0.16,
    wallHeight: 0.78,
  };
}
