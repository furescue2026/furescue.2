import * as Network from "expo-network";

/** True when a connection exists and the device can reach the internet. */
export async function isOnline(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return state.isConnected === true && state.isInternetReachable !== false;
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
      listener(state.isConnected === true && state.isInternetReachable !== false);
    });
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}
