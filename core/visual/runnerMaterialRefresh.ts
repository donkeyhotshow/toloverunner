/** Avoid traversing the full player scene graph on every rendered frame. */
export function shouldRefreshRunnerMaterials(
  appliedState: string,
  nextState: string,
  materialsReady: boolean,
): boolean {
  return !materialsReady || appliedState !== nextState;
}
