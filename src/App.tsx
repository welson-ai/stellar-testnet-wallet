import { useCallback, useEffect, useState } from "react";
import "./App.css";
import {
  connectWallet,
  disconnectWallet,
  getConnectedAddress,
  getFreighterNetwork,
  signWithFreighter,
} from "./lib/freighter";
import {
  NETWORK_PASSPHRASE,
  STELLAR_EXPERT_TX,
  buildPaymentXdr,
  getXlmBalance,
  submitSignedXdr,
} from "./lib/stellar";

type TxStatus =
  | { state: "idle" }
  | { state: "pending"; message: string }
  | { state: "success"; hash: string }
  | { state: "error"; message: string };

function shorten(address: string): string {
  return `${address.slice(0, 5)}…${address.slice(-5)}`;
}

export default function App() {
  const [address, setAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);
  const [onTestnet, setOnTestnet] = useState(true);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [tx, setTx] = useState<TxStatus>({ state: "idle" });

  const refreshBalance = useCallback(async (pubKey: string) => {
    setLoadingBalance(true);
    try {
      setBalance(await getXlmBalance(pubKey));
    } catch {
      setBalance(null);
    } finally {
      setLoadingBalance(false);
    }
  }, []);

  const syncNetwork = useCallback(async () => {
    try {
      const { network: net, networkPassphrase } = await getFreighterNetwork();
      setNetwork(net);
      setOnTestnet(networkPassphrase === NETWORK_PASSPHRASE);
    } catch {
      setNetwork(null);
    }
  }, []);

  // On load, restore an already-authorized session.
  useEffect(() => {
    (async () => {
      const existing = await getConnectedAddress();
      if (existing) {
        setAddress(existing);
        await Promise.all([refreshBalance(existing), syncNetwork()]);
      }
    })();
  }, [refreshBalance, syncNetwork]);

  const handleConnect = async () => {
    setConnecting(true);
    setConnectError(null);
    try {
      const pubKey = await connectWallet();
      setAddress(pubKey);
      await Promise.all([refreshBalance(pubKey), syncNetwork()]);
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : "Failed to connect.");
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectWallet();
    setAddress(null);
    setBalance(null);
    setNetwork(null);
    setTx({ state: "idle" });
    setDestination("");
    setAmount("");
    setMemo("");
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!address) return;

    if (!destination.trim()) {
      setTx({ state: "error", message: "Enter a destination address." });
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setTx({ state: "error", message: "Enter a valid amount greater than 0." });
      return;
    }

    try {
      setTx({ state: "pending", message: "Building transaction…" });
      const xdr = await buildPaymentXdr(address, destination.trim(), amount, memo);

      setTx({ state: "pending", message: "Awaiting signature in Freighter…" });
      const signed = await signWithFreighter(xdr, address);

      setTx({ state: "pending", message: "Submitting to Stellar testnet…" });
      const hash = await submitSignedXdr(signed);

      setTx({ state: "success", hash });
      setDestination("");
      setAmount("");
      setMemo("");
      await refreshBalance(address);
    } catch (err) {
      setTx({
        state: "error",
        message: parseTxError(err),
      });
    }
  };

  return (
    <div className="page">
      <header className="hero">
        <div className="logo">✦</div>
        <h1>Stellar Testnet Wallet</h1>
        <p className="subtitle">
          Connect Freighter, check your XLM balance, and send a testnet payment.
        </p>
      </header>

      {!address ? (
        <section className="card connect-card">
          <h2>Connect your wallet</h2>
          <p className="muted">
            Uses the Freighter browser extension on the Stellar Test Network.
          </p>
          <button className="btn primary" onClick={handleConnect} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect Freighter"}
          </button>
          {connectError && <p className="alert error">{connectError}</p>}
        </section>
      ) : (
        <>
          <section className="card account-card">
            <div className="row between">
              <div>
                <span className="label">Connected account</span>
                <div className="mono address" title={address}>
                  {shorten(address)}
                </div>
              </div>
              <button className="btn ghost" onClick={handleDisconnect}>
                Disconnect
              </button>
            </div>

            <div className="balance-block">
              <span className="label">XLM Balance</span>
              <div className="balance">
                {loadingBalance ? (
                  <span className="muted">Loading…</span>
                ) : balance !== null ? (
                  <>
                    <span className="balance-num">{balance}</span>
                    <span className="balance-unit">XLM</span>
                  </>
                ) : (
                  <span className="muted">Unavailable</span>
                )}
              </div>
              <div className="row gap">
                <button
                  className="btn small"
                  onClick={() => refreshBalance(address)}
                  disabled={loadingBalance}
                >
                  Refresh
                </button>
                {network && (
                  <span className={`pill ${onTestnet ? "ok" : "warn"}`}>
                    {network}
                  </span>
                )}
              </div>
            </div>

            {!onTestnet && (
              <p className="alert warn">
                Freighter is not set to the Test Network. Switch networks in the
                extension to send testnet payments.
              </p>
            )}
          </section>

          <section className="card send-card">
            <h2>Send XLM</h2>
            <form onSubmit={handleSend} className="form">
              <label className="field">
                <span>Destination address</span>
                <input
                  className="mono"
                  placeholder="G…"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Amount (XLM)</span>
                <input
                  type="number"
                  min="0"
                  step="0.0000001"
                  placeholder="1.0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Memo (optional)</span>
                <input
                  placeholder="Thanks!"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                />
              </label>
              <button
                className="btn primary"
                type="submit"
                disabled={tx.state === "pending"}
              >
                {tx.state === "pending" ? "Sending…" : "Send Payment"}
              </button>
            </form>

            <TxFeedback tx={tx} />
          </section>
        </>
      )}

      <footer className="footer muted">
        Built on the Stellar Test Network · Get free test XLM from{" "}
        <a
          href="https://lab.stellar.org/account/fund"
          target="_blank"
          rel="noreferrer"
        >
          Friendbot
        </a>
      </footer>
    </div>
  );
}

function TxFeedback({ tx }: { tx: TxStatus }) {
  if (tx.state === "idle") return null;
  if (tx.state === "pending") {
    return (
      <p className="alert pending">
        <span className="spinner" /> {tx.message}
      </p>
    );
  }
  if (tx.state === "error") {
    return <p className="alert error">{tx.message}</p>;
  }
  return (
    <div className="alert success">
      <strong>Payment sent.</strong>
      <div className="mono hash">{tx.hash}</div>
      <a href={STELLAR_EXPERT_TX(tx.hash)} target="_blank" rel="noreferrer">
        View on Stellar Expert ↗
      </a>
    </div>
  );
}

function parseTxError(err: unknown): string {
  if (err && typeof err === "object" && "response" in err) {
    const resp = (err as { response?: { data?: { extras?: { result_codes?: unknown } } } })
      .response;
    const codes = resp?.data?.extras?.result_codes;
    if (codes) {
      return `Transaction failed: ${JSON.stringify(codes)}`;
    }
  }
  if (err instanceof Error) return err.message;
  return "Transaction failed.";
}
