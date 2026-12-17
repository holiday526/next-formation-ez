import { faCopy, faPaste } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  createFormationShare,
  createLocalFormationBundle,
  decryptFormationShare,
  getOwnSharingPin,
  IFormationShareBundle,
} from "@/services/formation-sharing.service";
import { ITeamMember, TLeague } from "@/types/team.type";

interface FormationSharingPanelProps {
  league: TLeague;
  lineups: (ITeamMember | null)[][] | undefined;
  onReceivedFormationChange: (formation: IFormationShareBundle | null) => void;
}

const receivedShareStorageKey = (league: TLeague) => `next-formation-ez:received-share:${league}`;

const PinBoxes = ({
  value,
  onChange,
  label,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  label: string;
}) => {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const complete = value.every((digit) => /^\d$/.test(digit));

  const setDigit = (index: number, digit: string) => {
    const next = [...value];
    next[index] = digit;
    onChange(next);
  };

  return (
    <div role="group" aria-label={label} className="flex gap-2">
      {value.map((digit, index) => (
        <input
          key={index}
          ref={(element) => { refs.current[index] = element; }}
          aria-label={`${label} digit ${index + 1}`}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          value={digit}
          onChange={(event) => {
            const nextDigit = event.target.value.replace(/\D/g, "").slice(-1);
            setDigit(index, nextDigit);
            if (nextDigit && index < 5) refs.current[index + 1]?.focus();
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !digit && index > 0) {
              refs.current[index - 1]?.focus();
            }
          }}
          onPaste={(event) => {
            const digits = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
            if (digits) {
              event.preventDefault();
              onChange(Array.from({ length: 6 }, (_, digitIndex) => digits[digitIndex] ?? ""));
              refs.current[Math.min(digits.length, 5)]?.focus();
            }
          }}
          className={`h-10 w-10 rounded border bg-slate-950 text-center text-lg font-semibold text-slate-100 outline-none ${
            complete ? "border-blue-500 ring-1 ring-blue-500" : "border-slate-700 focus:border-blue-500"
          }`}
        />
      ))}
    </div>
  );
};

const FormationSharingPanel = ({ league, lineups, onReceivedFormationChange }: FormationSharingPanelProps) => {
  const [ownPin, setOwnPin] = useState("");
  const [opponentPin, setOpponentPin] = useState<string[]>(Array(6).fill(""));
  const [encryptedShare, setEncryptedShare] = useState("");
  const [incomingShare, setIncomingShare] = useState("");
  const [receivedFormation, setReceivedFormation] = useState<IFormationShareBundle | null>(null);
  const [busy, setBusy] = useState(false);
  const [dartslivePart, setDartslivePart] = useState<1 | 2 | 3>(1);

  useEffect(() => { onReceivedFormationChange(receivedFormation); }, [onReceivedFormationChange, receivedFormation]);

  useEffect(() => {
    setOwnPin(getOwnSharingPin());
  }, []);

  useEffect(() => {
    let active = true;
    try {
      const savedShare = window.localStorage.getItem(receivedShareStorageKey(league));
      if (!savedShare) {
        setReceivedFormation(null);
        return;
      }
      const storedShare = JSON.parse(savedShare) as { encryptedShare?: unknown };
      if (typeof storedShare.encryptedShare !== "string") {
        setReceivedFormation(null);
        return;
      }
      const pin = getOwnSharingPin();
      decryptFormationShare(storedShare.encryptedShare, pin)
        .then((bundle) => { if (active) setReceivedFormation(bundle); })
        .catch((error: unknown) => {
          console.error("Could not restore the saved opponent formation", error);
          if (active) toast.error("Could not reopen the saved opponent formation. Check your PIN.");
        });
    } catch (error) {
      console.error("Could not read the saved opponent formation", error);
      toast.error("The saved opponent formation is invalid.");
    }
    return () => { active = false; };
  }, [league]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch (error) {
      console.error(`Could not copy ${label.toLowerCase()}`, error);
      toast.error("Clipboard access failed. Select and copy the text manually.");
    }
  };

  const pasteOpponentPin = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const digits = text.replace(/\D/g, "").slice(0, 6);
      if (!/^\d{6}$/.test(digits)) {
        toast.error("Clipboard does not contain a 6-digit PIN.");
        return;
      }
      setOpponentPin(Array.from(digits));
      toast.success("Opponent PIN pasted.");
    } catch (error) {
      console.error("Could not read the opponent PIN from the clipboard", error);
      toast.error("Clipboard access failed.");
    }
  };

  const pasteIncomingShare = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.error("The clipboard is empty.");
        return;
      }
      setIncomingShare(text);
      toast.success("Encrypted formation pasted.");
    } catch (error) {
      console.error("Could not read the encrypted formation from the clipboard", error);
      toast.error("Clipboard access failed.");
    }
  };

  const makeEncryptedShare = async () => {
    if (!lineups) {
      toast.error("Wait for the current formation to finish loading.");
      return;
    }
    const opponentPinText = opponentPin.join("");
    if (!/^\d{6}$/.test(opponentPinText)) {
      toast.error("Enter all 6 digits of your opponent's PIN.");
      return;
    }
    setBusy(true);
    try {
      const bundle = await createLocalFormationBundle({
        league,
        lineups,
        ...(league === "DARTSLIVE" ? { part: dartslivePart } : {}),
      });
      const encryptedFormation = await createFormationShare({ pin: opponentPinText, bundle });
      setEncryptedShare(encryptedFormation);
      await copyText(encryptedFormation, "Encrypted formation");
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
      const bundle = await decryptFormationShare(incomingShare, ownPin);
      if (bundle.league !== league) throw new Error("This encrypted formation is for the other league.");
      window.localStorage.setItem(receivedShareStorageKey(league), JSON.stringify({ encryptedShare: incomingShare }));
      setReceivedFormation(bundle);
      toast.success("Opponent formation decrypted and saved on this device.");
    } catch (error) {
      console.error("Could not decrypt or save the received formation", error);
      toast.error(error instanceof Error ? error.message : "Could not decrypt this formation.");
    } finally {
      setBusy(false);
    }
  };

  const opponentPinComplete = opponentPin.every((digit) => /^\d$/.test(digit));

  return (
    <details className="rounded border border-slate-700 bg-slate-900/60 p-4">
      <summary className="cursor-pointer text-sm font-semibold text-slate-200">
        Securely share formation
      </summary>
      <div className="mt-4 flex flex-col gap-4 gap-y-8 text-xs text-slate-300">
        <p className="text-slate-400">
          Exchange 6-digit PINs with your opponent. Formation data stays on your device and is not sent to a server.
        </p>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">1. Share your PIN</h3>
          <div
            role="button"
            tabIndex={0}
            onClick={() => void copyText(ownPin, "Your PIN")}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") void copyText(ownPin, "Your PIN");
            }}
            className="flex h-10 w-36 cursor-pointer items-center justify-between rounded border border-slate-700 bg-slate-950 px-3"
            aria-label="Copy your 6-digit PIN"
          >
            <span className="font-mono text-base tracking-[0.35em] text-slate-100">{ownPin}</span>
            <FontAwesomeIcon icon={faCopy} className="text-slate-400" />
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">2. Enter your opponent&apos;s PIN</h3>
          <div className="flex flex-wrap items-center gap-3">
            <PinBoxes value={opponentPin} onChange={setOpponentPin} label="Opponent PIN" />
            <button
              type="button"
              onClick={() => void pasteOpponentPin()}
              className="flex h-10 items-center gap-2 rounded border border-slate-700 px-3 text-slate-200 hover:bg-slate-800"
            >
              <FontAwesomeIcon icon={faPaste} />
              Paste
            </button>
          </div>
          {opponentPinComplete && (
            <p className="text-blue-400">PIN entered.</p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">3. Create the encrypted formation</h3>
          {league === "DARTSLIVE" && (
            <div className="flex flex-col gap-2">
              <span className="text-slate-400">Dartslive part to share</span>
              <div role="group" aria-label="Dartslive part to share" className="flex gap-2">
                {[1, 2, 3].map((part) => (
                  <button
                    key={part}
                    type="button"
                    aria-pressed={dartslivePart === part}
                    onClick={() => setDartslivePart(part as 1 | 2 | 3)}
                    className={`h-10 rounded border px-4 font-semibold ${
                      dartslivePart === part
                        ? "border-blue-500 bg-blue-950 text-blue-100 ring-1 ring-blue-500"
                        : "border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    Part {part}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-slate-400">
            Every player position in {league === "DARTSLIVE" ? `Part ${dartslivePart}` : "all Phoenix games"} must be filled.
          </p>
          <button
            type="button"
            disabled={busy || !opponentPinComplete || !lineups}
            onClick={() => void makeEncryptedShare()}
            className="self-start rounded border border-sky-800 bg-sky-950 px-3 py-2 text-sky-100 disabled:opacity-50"
          >
            {busy ? "Working…" : "Create encrypted formation"}
          </button>
          {encryptedShare && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => void copyText(encryptedShare, "Encrypted formation")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") void copyText(encryptedShare, "Encrypted formation");
              }}
              className="flex h-9 max-w-md cursor-pointer items-center gap-2 rounded border border-slate-700 bg-slate-950 px-2"
              aria-label="Copy encrypted formation"
            >
              <input
                readOnly
                value={encryptedShare}
                aria-label="Encrypted formation"
                className="min-w-0 flex-1 cursor-pointer bg-transparent font-mono text-[10px] text-slate-400 outline-none"
              />
              <FontAwesomeIcon icon={faCopy} className="shrink-0 text-slate-400" />
            </div>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-slate-200">4. Decrypt an opponent&apos;s formation</h3>
          <button
            type="button"
            onClick={() => void pasteIncomingShare()}
            className="flex h-9 max-w-md items-center justify-center gap-2 rounded border border-slate-700 bg-slate-950 px-3 text-slate-200 hover:bg-slate-800"
          >
            <FontAwesomeIcon icon={faPaste} />
            Paste encrypted formation
          </button>
          <button
            type="button"
            disabled={busy || !incomingShare || !ownPin}
            onClick={() => void openIncomingShare()}
            className="self-start rounded border border-sky-800 bg-sky-950 px-3 py-2 text-sky-100 disabled:opacity-50"
          >
            Decrypt and save opponent formation
          </button>
        </section>

        {receivedFormation && (
          <p className="text-emerald-200">Opponent formation is shown beside yours below.</p>
        )}
      </div>
    </details>
  );
};

export default FormationSharingPanel;
