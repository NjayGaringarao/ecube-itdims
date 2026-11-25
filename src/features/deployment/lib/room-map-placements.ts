import type { DeploymentState } from "./deployment-state";
import type { MapPlacement } from "./types";

export function roomMapPlacements(
  state: DeploymentState,
  roomId: string,
): MapPlacement[] {
  const bundlesByPlacement = new Map(
    state.bundles.map((bundle) => [bundle.deployment_id, bundle]),
  );
  return state.deployments
    .filter((placement) => placement.room_id === roomId)
    .map((placement) => {
      const bundle = bundlesByPlacement.get(placement.id);
      if (!bundle) return placement;
      const members = new Set(
        state.userBundles
          .filter((link) => link.bundle_id === bundle.id)
          .map((link) => link.user_id),
      );
      return {
        ...placement,
        label: {
          bundle: bundle.name,
          deployment: placement.name,
          members: state.users
            .filter((user) => members.has(user.id))
            .map((user) => user.name)
            .filter(Boolean)
            .join(", "),
        },
      };
    });
}
