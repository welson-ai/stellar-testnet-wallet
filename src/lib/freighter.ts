import {
  getAddress,
  getNetworkDetails,
  isAllowed,
  isConnected,
  requestAccess,
  setAllowed,
  signTransaction,
} from "@stellar/freighter-api";
import { NETWORK_PASSPHRASE } from "./stellar";

export class FreighterError extends Error {}

/** True if the Freighter extension is installed in this browser. */
export async function isFreighterInstalled(): Promise<boolean> {
  const { isConnected: connected, error } = await isConnected();
  if (error) return false;
  return connected;
}

/** Prompt the user to connect their wallet, returning the public key. */
export async function connectWallet(): Promise<string> {
  const installed = await isFreighterInstalled();
  if (!installed) {
    throw new FreighterError(
      "Freighter extension not detected. Install it from freighter.app and reload.",
    );
  }

  const { address, error } = await requestAccess();
  if (error) {
    throw new FreighterError(error.message ?? "Access to Freighter was denied.");
  }
  if (!address) {
    throw new FreighterError("No account selected in Freighter.");
  }
  return address;
}

/** Return the already-authorized address, or null if not yet connected. */
export async function getConnectedAddress(): Promise<string | null> {
  const { isAllowed: allowed, error: allowedError } = await isAllowed();
  if (allowedError || !allowed) return null;

  const { address, error } = await getAddress();
  if (error || !address) return null;
  return address;
}

/**
 * Best-effort disconnect. Freighter has no hard "revoke" call exposed, so we
 * flip the allowed flag; the dApp also clears its own local state.
 */
export async function disconnectWallet(): Promise<void> {
  try {
    await setAllowed();
  } catch {
    // Ignore — local state is cleared by the caller regardless.
  }
}

/** Read the network Freighter is currently pointed at. */
export async function getFreighterNetwork(): Promise<{
  network: string;
  networkPassphrase: string;
}> {
  const { network, networkPassphrase, error } = await getNetworkDetails();
  if (error) {
    throw new FreighterError(error.message ?? "Could not read Freighter network.");
  }
  return { network, networkPassphrase };
}

/** True if Freighter is set to the Stellar test network. */
export async function isOnTestnet(): Promise<boolean> {
  const { networkPassphrase } = await getFreighterNetwork();
  return networkPassphrase === NETWORK_PASSPHRASE;
}

/** Sign an unsigned transaction XDR with Freighter, returning the signed XDR. */
export async function signWithFreighter(
  xdr: string,
  address: string,
): Promise<string> {
  const { signedTxXdr, error } = await signTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address,
  });
  if (error) {
    throw new FreighterError(error.message ?? "Transaction signing was rejected.");
  }
  return signedTxXdr;
}
