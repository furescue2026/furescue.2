import { useNetworkState } from "expo-network";

/**
 * Live connectivity for the report screens. Unknown states (first render,
 * browser quirks) are treated as online so the UI never flashes a false
 * "offline" warning.
 */
export function useNetworkStatus() {
  const state = useNetworkState();
  const known = state.isConnected !== undefined;

  return {
    online:
      !known || (state.isConnected === true && state.isInternetReachable !== false),
    checking: !known,
  };
}
