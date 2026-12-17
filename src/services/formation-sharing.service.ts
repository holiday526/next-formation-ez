import { getLeagueGames } from "@/services/league-game.service";
import { getTeamMembers } from "@/services/team.service";
import { ILeagueGameType } from "@/types/league-game.type";
import { ITeamMember, TLeague } from "@/types/team.type";

const SHARE_FORMAT = "next-formation-ez-pin";
const OWN_PIN_STORE = "next-formation-ez:own-pin";
const MAX_SHARE_LENGTH = 2_000_000;
const MAX_PLAINTEXT_LENGTH = 1_000_000;

export interface IFormationShareBundle {
  version: 1;
  league: TLeague;
  teamName: string;
  part?: 1 | 2 | 3;
  exportedAt: string;
  games: ILeagueGameType[];
  members: ITeamMember[];
  lineups: (ITeamMember | null)[][];
}

interface IEncryptedFormation {
  format: typeof SHARE_FORMAT;
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
}

const toBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
};

const fromBase64 = (value: string): Uint8Array => {
  try {
    return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  } catch {
    throw new Error("The encrypted formation contains invalid encoded data.");
  }
};

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  return buffer;
};

const assertPin = (pin: string): void => {
  if (!/^\d{6}$/.test(pin)) throw new Error("Enter a 6-digit PIN.");
};

const deriveKey = async (pin: string, salt: Uint8Array): Promise<CryptoKey> => {
  assertPin(pin);
  const pinKey = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return window.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: toArrayBuffer(salt), iterations: 100_000, hash: "SHA-256" },
    pinKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
};

export const getOwnSharingPin = (): string => {
  let pin = window.localStorage.getItem(OWN_PIN_STORE);
  if (pin && /^\d{6}$/.test(pin)) return pin;
  pin = String(window.crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  window.localStorage.setItem(OWN_PIN_STORE, pin);
  return pin;
};

export const renewOwnSharingPin = (): string => {
  let pin: string;
  do {
    pin = String(window.crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  } while (pin === window.localStorage.getItem(OWN_PIN_STORE));
  window.localStorage.setItem(OWN_PIN_STORE, pin);
  return pin;
};

export const createFormationShare = async ({
  pin,
  bundle,
}: {
  pin: string;
  bundle: IFormationShareBundle;
}): Promise<string> => {
  assertPin(pin);
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(bundle));
  if (plaintext.length > MAX_PLAINTEXT_LENGTH) throw new Error("This formation is too large to share.");
  const encrypted = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv), additionalData: new TextEncoder().encode(SHARE_FORMAT) },
    key,
    plaintext
  );
  const envelope: IEncryptedFormation = {
    format: SHARE_FORMAT,
    version: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
  return JSON.stringify(envelope);
};

const validateBundle = (value: unknown): IFormationShareBundle => {
  if (
    typeof value !== "object" || value === null ||
    !("version" in value) || value.version !== 1 ||
    !("league" in value) || (value.league !== "DARTSLIVE" && value.league !== "PHOENIX") ||
    !("games" in value) || !Array.isArray(value.games) ||
    !("members" in value) || !Array.isArray(value.members) ||
    !("lineups" in value) || !Array.isArray(value.lineups) ||
    !("exportedAt" in value) || typeof value.exportedAt !== "string"
  ) {
    throw new Error("The decrypted data is not a supported formation.");
  }
  const league = value.league;
  const validGame = (game: unknown): game is ILeagueGameType =>
    typeof game === "object" && game !== null &&
    "league" in game && "part" in game && "match" in game && "gamePpl" in game &&
    game.league === league &&
    (game.part === 1 || game.part === 2 || game.part === 3 || game.part === "A" || game.part === "B" || game.part === "C") &&
    typeof game.match === "string" && game.match.length > 0 && game.match.length <= 120 &&
    typeof game.gamePpl === "number" && Number.isInteger(game.gamePpl) && game.gamePpl >= 1 && game.gamePpl <= 20;
  const validMember = (member: unknown): member is ITeamMember =>
    typeof member === "object" && member !== null &&
    "name" in member && typeof member.name === "string" && member.name.length > 0 && member.name.length <= 120 &&
    "gender" in member && (member.gender === "M" || member.gender === "F") &&
    "league" in member && member.league === league;

  if (
    value.games.length === 0 || value.games.length > 100 || !value.games.every(validGame) ||
    value.members.length > 500 || !value.members.every(validMember) ||
    value.lineups.length !== 1 ||
    !value.lineups.every((lineup) => Array.isArray(lineup) && lineup.length <= 100 &&
      lineup.every((member) => member === null || validMember(member)))
  ) {
    throw new Error("The formation data is malformed or too large.");
  }
  const sharePart = "part" in value ? value.part : undefined;
  const games = value.games as ILeagueGameType[];
  const assignments = value.lineups[0] as unknown[];
  if (
    (league === "DARTSLIVE" && (sharePart !== 1 && sharePart !== 2 && sharePart !== 3 || !games.every((game) => game.part === sharePart))) ||
    (league === "PHOENIX" && sharePart !== undefined)
  ) {
    throw new Error("The formation part is invalid.");
  }
  const expectedSlots = games.reduce((total, game) => total + game.gamePpl, 0);
  if (assignments.length !== expectedSlots || assignments.some((member) => member === null)) {
    throw new Error("The formation does not include every player assignment.");
  }
  const teamName =
    "teamName" in value && typeof value.teamName === "string"
      ? value.teamName.trim().slice(0, 60)
      : "Darts Team";
  return { ...value, teamName: teamName || "Darts Team" } as IFormationShareBundle;
};

export const decryptFormationShare = async (
  shareText: string,
  pin: string
): Promise<IFormationShareBundle> => {
  assertPin(pin);
  if (shareText.length > MAX_SHARE_LENGTH) throw new Error("The encrypted formation is too large.");
  let parsed: unknown;
  try { parsed = JSON.parse(shareText); } catch { throw new Error("The encrypted formation is not valid JSON."); }
  if (
    typeof parsed !== "object" || parsed === null ||
    !("format" in parsed) || parsed.format !== SHARE_FORMAT ||
    !("version" in parsed) || parsed.version !== 1 ||
    !("salt" in parsed) || typeof parsed.salt !== "string" ||
    !("iv" in parsed) || typeof parsed.iv !== "string" ||
    !("ciphertext" in parsed) || typeof parsed.ciphertext !== "string"
  ) {
    throw new Error("This is not a supported encrypted formation.");
  }
  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const ciphertext = fromBase64(parsed.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length > MAX_PLAINTEXT_LENGTH + 16) {
    throw new Error("The encrypted formation is malformed or too large.");
  }
  let plaintext: ArrayBuffer;
  try {
    plaintext = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toArrayBuffer(iv), additionalData: new TextEncoder().encode(SHARE_FORMAT) },
      await deriveKey(pin, salt),
      toArrayBuffer(ciphertext)
    );
  } catch {
    throw new Error("Could not decrypt this formation. Check your 6-digit PIN.");
  }
  try {
    const decoded = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plaintext));
    return validateBundle(decoded);
  } catch {
    throw new Error("The decrypted formation data is invalid.");
  }
};

export const createLocalFormationBundle = async ({
  league,
  lineups,
  part,
  teamName,
}: {
  league: TLeague;
  lineups: (ITeamMember | null)[][];
  part?: 1 | 2 | 3;
  teamName: string;
}): Promise<IFormationShareBundle> => {
  const allGames = await getLeagueGames({ league });
  if (league === "DARTSLIVE" && part !== 1 && part !== 2 && part !== 3) {
    throw new Error("Select a Dartslive part to share.");
  }
  const selectedGames = league === "DARTSLIVE" ? allGames.filter((game) => game.part === part) : allGames;
  const selectedLineup = league === "DARTSLIVE" ? lineups[(part ?? 1) - 1] ?? [] : lineups[0] ?? [];
  if (selectedGames.length === 0) throw new Error("There are no games in the selected formation.");
  const expectedSlots = selectedGames.reduce((total, game) => total + game.gamePpl, 0);
  if (expectedSlots === 0 || selectedLineup.length < expectedSlots || selectedLineup.slice(0, expectedSlots).some((member) => member === null)) {
    throw new Error(league === "DARTSLIVE"
      ? "Assign a player to every position in the selected Dartslive part before sharing."
      : "Assign a player to every game position in the Phoenix formation before sharing.");
  }
  return {
    version: 1,
    league,
    teamName: teamName.trim().slice(0, 60),
    ...(league === "DARTSLIVE" ? { part } : {}),
    exportedAt: new Date().toISOString(),
    games: selectedGames,
    members: await getTeamMembers({ league }),
    lineups: [selectedLineup.slice(0, expectedSlots)],
  };
};
