import {
  Asset,
  BASE_FEE,
  Horizon,
  Memo,
  Networks,
  NotFoundError,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";

export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const STELLAR_EXPERT_TX = (hash: string) =>
  `https://stellar.expert/explorer/testnet/tx/${hash}`;

export const server = new Horizon.Server(HORIZON_URL);

/** Fetch the native (XLM) balance for an account. Returns "0" if unfunded. */
export async function getXlmBalance(publicKey: string): Promise<string> {
  try {
    const account = await server.loadAccount(publicKey);
    const native = account.balances.find((b) => b.asset_type === "native");
    return native ? native.balance : "0";
  } catch (err) {
    // A 404 from Horizon means the account does not exist yet (unfunded).
    if (err instanceof NotFoundError) {
      return "0";
    }
    throw err;
  }
}

/**
 * Build an unsigned XLM payment transaction (XDR) on the testnet.
 * The transaction must be signed by the sender's wallet before submission.
 */
export async function buildPaymentXdr(
  sourcePublicKey: string,
  destination: string,
  amount: string,
  memo?: string,
): Promise<string> {
  const account = await server.loadAccount(sourcePublicKey);

  const builder = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  }).addOperation(
    Operation.payment({
      destination,
      asset: Asset.native(),
      amount,
    }),
  );

  if (memo && memo.trim().length > 0) {
    builder.addMemo(Memo.text(memo.trim()));
  }

  return builder.setTimeout(180).build().toXDR();
}

/** Submit a signed transaction XDR and return the transaction hash. */
export async function submitSignedXdr(signedXdr: string): Promise<string> {
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const result = await server.submitTransaction(tx);
  return result.hash;
}
