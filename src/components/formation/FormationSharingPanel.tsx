import {
  createFormationShare,
  createLocalFormationBundle,
  decryptFormationShare,
  getOwnSharingPublicKey,
  IFormationShareBundle,
  renewSharingKey,
} from "@/services/formation-sharing.service";
import { ITeamMember, TLeague } from "@/types/team.type";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

interface FormationSharingPanelProps {
  league: TLeague;
  lineups: (ITeamMember | null)[][] | undefined;
  onReceivedFormationChange: (formation: IFormationShareBundle | null) => void;
}

const receivedShareStorageKey = (league: TLeague) => `next-formation-ez:received-share:${league}`;
const peerPublicKeyStorageKey = "next-formation-ez:opponent-public-key";
const peerPublicKeyTtlMs = 12 * 60 * 60 * 1000;

const FormationSharingPanel = ({ league, lineups, onReceivedFormationChange }: FormationSharingPanelProps) => {
  const [publicKey, setPublicKey] = useState("");
  const [peerPublicKey, setPeerPublicKey] = useState("");
  const [peerPublicKeyExpiresAt, setPeerPublicKeyExpiresAt] = useState<number | null>(null);
  const [encryptedShare, setEncryptedShare] = useState("");
  const [incomingShare, setIncomingShare] = useState("");
  const [receivedFormation, setReceivedFormation] = useState<IFormationShareBundle | null>(null);
  const [busy, setBusy] = useState(false);
  const [dartslivePart, setDartslivePart] = useState<1 | 2 | 3>(1);

  useEffect(() => {
    onReceivedFormationChange(receivedFormation);
  }, [onReceivedFormationChange, receivedFormation]);

  useEffect(() => {
    let storedPeerKey: string | null;
    try {
      storedPeerKey = window.localStorage.getItem(peerPublicKeyStorageKey);
    } catch (error) {
      console.error("Could not read the saved opponent public key", error);
      toast.error("Could not read the saved opponent public key from this browser.");
      return;
    }
    if (!storedPeerKey) return;

    try {
      const saved = JSON.parse(storedPeerKey) as { publicKey?: unknown; expiresAt?: unknown };
      if (
        typeof saved.publicKey !== "string" ||
        !saved.publicKey.trim() ||
        typeof saved.expiresAt !== "number" ||
        !Number.isFinite(saved.expiresAt)
      ) {
        throw new Error("The saved opponent public key is invalid.");
      }
      if (saved.expiresAt <= Date.now()) {
        window.localStorage.removeItem(peerPublicKeyStorageKey);
        return;
      }
      setPeerPublicKey(saved.publicKey);
      setPeerPublicKeyExpiresAt(saved.expiresAt);
    } catch (error) {
      console.error("Could not restore the saved opponent public key", error);
      toast.error("The saved opponent public key is invalid. Paste it again.");
      try {
        window.localStorage.removeItem(peerPublicKeyStorageKey);
      } catch (removeError) {
        console.error("Could not clear the invalid opponent public key", removeError);
      }
    }
  }, []);

  useEffect(() => {
    if (peerPublicKeyExpiresAt === null) return;

    const expireKey = () => {
      try {
        window.localStorage.removeItem(peerPublicKeyStorageKey);
      } catch (error) {
        console.error("Could not remove the expired opponent public key", error);
        toast.error("Could not remove the expired opponent public key from this browser.");
      }
      setPeerPublicKey("");
      setPeerPublicKeyExpiresAt(null);
    };
    const delay = peerPublicKeyExpiresAt - Date.now();
    if (delay <= 0) {
      expireKey();
      return;
    }

    const timeoutId = window.setTimeout(expireKey, delay);
    return () => window.clearTimeout(timeoutId);
  }, [peerPublicKeyExpiresAt]);

  useEffect(() => {
    let active = true;
    getOwnSharingPublicKey()
      .then((key) => {
        if (active) setPublicKey(key);
      })
      .catch((error: unknown) => {
        console.error("Could not load the formation-sharing key", error);
        if (active) toast.error(error instanceof Error ? error.message : "Could not load the sharing key.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let savedShare: string | null;
    try {
      savedShare = window.localStorage.getItem(receivedShareStorageKey(league));
    } catch (error) {
      console.error("Could not read the saved opponent formation", error);
      toast.error("Could not read the saved opponent formation from this browser.");
      return;
    }
    if (!savedShare) {
      setReceivedFormation(null);
      return;
    }
    let storedShare: { encryptedShare?: unknown; trustedPeerPublicKey?: unknown };
    try {
      storedShare = JSON.parse(savedShare) as typeof storedShare;
    } catch (error) {
      console.error("Could not read the saved opponent formation", error);
      if (active) toast.error("The saved opponent formation is invalid. Paste the encrypted share again.");
      return;
    }
    if (
      typeof storedShare.encryptedShare !== "string" ||
      typeof storedShare.trustedPeerPublicKey !== "string"
    ) {
      if (active) setReceivedFormation(null);
      return;
    }
    decryptFormationShare(storedShare.encryptedShare, storedShare.trustedPeerPublicKey)
      .then((bundle) => {
        if (active) setReceivedFormation(bundle);
      })
      .catch((error: unknown) => {
        console.error("Could not restore the encrypted opponent formation", error);
        if (active) toast.error("Could not reopen the saved opponent formation. Check your local key.");
      });
    return () => {
      active = false;
    };
  }, [league, publicKey]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch (error) {
      console.error(`Could not copy ${label.toLowerCase()}`, error);
      toast.error("Clipboard access failed. Select and copy the text manually.");
    }
  };

  const rememberPeerPublicKey = (value: string) => {
    if (!value.trim()) {
      try {
        window.localStorage.removeItem(peerPublicKeyStorageKey);
        setPeerPublicKeyExpiresAt(null);
      } catch (error) {
        console.error("Could not clear the saved opponent public key", error);
        toast.error("Could not clear the saved opponent public key from this browser.");
      }
      return;
    }

    const expiresAt = Date.now() + peerPublicKeyTtlMs;
    try {
      window.localStorage.setItem(
        peerPublicKeyStorageKey,
        JSON.stringify({ publicKey: value, expiresAt })
      );
      setPeerPublicKeyExpiresAt(expiresAt);
    } catch (error) {
      console.error("Could not save the opponent public key", error);
      toast.error("Could not save the opponent public key in this browser.");
    }
  };

  const forgetPeerPublicKey = () => {
    try {
      window.localStorage.removeItem(peerPublicKeyStorageKey);
      setPeerPublicKey("");
      setPeerPublicKeyExpiresAt(null);
      toast.success("Saved opponent public key forgotten.");
    } catch (error) {
      console.error("Could not forget the saved opponent public key", error);
      toast.error("Could not clear the saved opponent public key from this browser.");
    }
  };

  const makeEncryptedShare = async () => {
    if (!lineups) {
      toast.error("Wait for the current formation to finish loading.");
      return;
    }
    setBusy(true);
    try {
      const bundle = await createLocalFormationBundle({
        league,
        lineups,
        ...(league === "DARTSLIVE" ? { part: dartslivePart } : {}),
      });
      setEncryptedShare(await createFormationShare({ peerPublicKeyText: peerPublicKey, bundle }));
      toast.success("Encrypted formation ready to copy.");
    } catch (error) {
      console.error("Could not encrypt the formation", error);
      toast.error(error instanceof Error ? error.message : "Could not encrypt the formation.");
    } finally {
      setBusy(false);
    }
  };

  const openIncomingShare = async () => {
    setBusy(true);
    try {
      const bundle = await decryptFormationShare(incomingShare, peerPublicKey);
      if (bundle.league !== league) {
        throw new Error("This encrypted formation is for the other league.");
      }
      window.localStorage.setItem(
        receivedShareStorageKey(league),
        JSON.stringify({ encryptedShare: incomingShare, trustedPeerPublicKey: peerPublicKey })
      );
      setReceivedFormation(bundle);
      toast.success("Opponent formation decrypted and saved on this device.");
    } catch (error) {
      console.error("Could not decrypt or save the received formation", error);
      toast.error(error instanceof Error ? error.message : "Could not decrypt this formation.");
    } finally {
      setBusy(false);
    }
  };

  const renewKey = async () => {
    if (!window.confirm("Renewing your key makes previously received shares unreadable. Your opponent must exchange public keys with you again. Continue?")) {
      return;
    }
    setBusy(true);
    try {
      const renewedKey = await renewSharingKey();
      setPublicKey(renewedKey);
      setReceivedFormation(null);
      setEncryptedShare("");
      try {
        window.localStorage.removeItem(receivedShareStorageKey("DARTSLIVE"));
        window.localStorage.removeItem(receivedShareStorageKey("PHOENIX"));
        toast.success("Sharing key renewed. Exchange your new public key with your opponent.");
      } catch (error) {
        console.error("Could not clear the old saved opponent formations", error);
        toast.error("Your key was renewed, but saved encrypted shares could not be cleared.");
      }
    } catch (error) {
      console.error("Could not renew the formation-sharing key", error);
      toast.error(error instanceof Error ? error.message : "Could not renew the sharing key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="rounded border border-slate-700 bg-slate-900/60 p-4">
      <summary className="cursor-pointer text-sm font-semibold text-slate-200">
        Securely share formation
      </summary>
      <div className="mt-4 flex flex-col gap-4 text-xs text-slate-300">
        <p className="text-slate-400">
          Exchange public keys, then copy the encrypted text between devices. Private keys stay in this browser. Verify your opponent’s public key through a trusted channel. The share includes game rules, roster, and current lineup assignments; it is not sent to a server.
        </p>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">1. Share your public key</h3>
          <textarea
            readOnly
            value={publicKey}
            aria-label="Your public key"
            className="min-h-20 w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-[10px] text-slate-300"
            placeholder="Generating your local key…"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!publicKey} onClick={() => void copyText(publicKey, "Public key")} className="rounded border border-slate-700 px-3 py-2 hover:bg-slate-800 disabled:opacity-50">
              Copy public key
            </button>
            <button type="button" disabled={busy} onClick={() => void renewKey()} className="rounded border border-rose-900 px-3 py-2 text-rose-200 hover:bg-rose-950 disabled:opacity-50">
              Renew my key
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">2. Encrypt your formation for your opponent</h3>
          {league === "DARTSLIVE" && (
            <label className="flex max-w-48 flex-col gap-1 text-slate-400">
              Dartslive part to share
              <select
                value={dartslivePart}
                onChange={(event) => setDartslivePart(Number(event.target.value) as 1 | 2 | 3)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-2 text-sm text-slate-100"
              >
                {[1, 2, 3].map((part) => <option key={part} value={part}>Part {part}</option>)}
              </select>
            </label>
          )}
          <p className="text-slate-400">
            Every player position in {league === "DARTSLIVE" ? `Part ${dartslivePart}` : "all Phoenix games"} must be filled before encryption.
          </p>
          <label htmlFor="opponent-public-key" className="text-slate-400">Paste your opponent’s public key</label>
          <textarea
            id="opponent-public-key"
            value={peerPublicKey}
            onChange={(event) => {
              setPeerPublicKey(event.target.value);
              setPeerPublicKeyExpiresAt(null);
            }}
            onBlur={(event) => rememberPeerPublicKey(event.currentTarget.value)}
            className="min-h-20 w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-[10px] text-slate-300"
            placeholder="Paste the public key they shared with you"
          />
          <div className="flex flex-wrap items-center gap-3 text-slate-400">
            <span>
              {peerPublicKeyExpiresAt
                ? `Saved in this browser until ${new Date(peerPublicKeyExpiresAt).toLocaleTimeString()}.`
                : "This key is saved in this browser for 12 hours when you leave the field."}
            </span>
            {(peerPublicKey || peerPublicKeyExpiresAt) && (
              <button
                type="button"
                onClick={forgetPeerPublicKey}
                className="text-rose-300 underline underline-offset-2"
              >
                Forget saved key
              </button>
            )}
          </div>
          <button type="button" disabled={busy || !publicKey || !peerPublicKey || !lineups} onClick={() => void makeEncryptedShare()} className="self-start rounded border border-sky-800 bg-sky-950 px-3 py-2 text-sky-100 disabled:opacity-50">
            {busy ? "Working…" : "Create encrypted formation"}
          </button>
          {encryptedShare && (
            <>
              <textarea
                readOnly
                value={encryptedShare}
                aria-label="Encrypted formation"
                className="min-h-28 w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-[10px] text-slate-300"
              />
              <button type="button" onClick={() => void copyText(encryptedShare, "Encrypted formation")} className="self-start rounded border border-slate-700 px-3 py-2 hover:bg-slate-800">
                Copy encrypted formation
              </button>
            </>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">3. Decrypt an opponent’s formation</h3>
          <p className="text-slate-400">Use the same verified opponent public key you exchanged above to confirm who sent the share.</p>
          <label htmlFor="incoming-encrypted-formation" className="text-slate-400">Paste the encrypted text they sent you</label>
          <textarea
            id="incoming-encrypted-formation"
            value={incomingShare}
            onChange={(event) => setIncomingShare(event.target.value)}
            className="min-h-28 w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-[10px] text-slate-300"
            placeholder="Paste the encrypted formation"
          />
          <button type="button" disabled={busy || !incomingShare || !publicKey || !peerPublicKey} onClick={() => void openIncomingShare()} className="self-start rounded border border-sky-800 bg-sky-950 px-3 py-2 text-sky-100 disabled:opacity-50">
            Decrypt and save opponent formation
          </button>
        </section>

        {receivedFormation && (
          <p className="text-emerald-200">
            Opponent formation is shown beside yours below.
          </p>
        )}
      </div>
    </details>
  );
};

export default FormationSharingPanel;
