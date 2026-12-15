// Draw just below the physics ground so avatar and obstacle feet stay visible.
export const ROAD_SURFACE_Y = -0.025;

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
