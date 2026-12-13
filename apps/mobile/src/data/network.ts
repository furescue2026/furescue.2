import * as Network from "expo-network";

/**
 * True when the radio reports a connection. `isInternetReachable` is
 * deliberately not required: Android often reports it as `false` (or leaves
 * it unresolved) while real requests still work, which previously blocked the
 * offline queue from ever draining. If the attempt fails, the request itself
 * reports NETWORK_ERROR and the queue simply waits.
 */
export async function isOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected !== false;
  } catch {
    // If the check itself fails, attempt the network call and let it decide.
    return true;
  }
}

/** Subscribes to connectivity changes. Returns an unsubscribe function. */
export function watchNetwork(
  listener: (online: boolean) => void,
): () => void {
  try {
    const subscription = Network.addNetworkStateListener((state) => {
      listener(state.isConnected !== false);
    });
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}
