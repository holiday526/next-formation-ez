import { getLeagueGames } from "@/services/league-game.service";
import { getTeamMembers } from "@/services/team.service";
import { ILeagueGameType } from "@/types/league-game.type";
import { ITeamMember, TLeague } from "@/types/team.type";

const KEY_STORE = "formationShareKeys";
const KEY_RECORD = "current";
const SHARE_FORMAT = "next-formation-ez-encrypted";
const PUBLIC_KEY_FORMAT = "next-formation-ez-public-key";
const MAX_SHARE_LENGTH = 2_000_000;
const MAX_PLAINTEXT_LENGTH = 1_000_000;

export interface IFormationShareBundle {
  version: 1;
  league: TLeague;
  part?: 1 | 2 | 3;
  exportedAt: string;
  games: ILeagueGameType[];
  members: ITeamMember[];
  lineups: (ITeamMember | null)[][];
}

interface ISerializedPublicKey {
  format: typeof PUBLIC_KEY_FORMAT;
  version: 1;
  algorithm: "ECDH-P256";
  key: JsonWebKey;
}

interface IEncryptedFormation {
  format: typeof SHARE_FORMAT;
  version: 1;
  senderPublicKey: JsonWebKey;
  recipientPublicKey: JsonWebKey;
  salt: string;
  iv: string;
  ciphertext: string;
}

const openKeyStore = async (): Promise<IDBDatabase> => {
  if (typeof window === "undefined" || !window.crypto?.subtle) {
    throw new Error("Secure sharing requires a browser with Web Crypto support.");
  }

  const { openDbRequest, ensureStoreExists } = await import("@/services/indexdb.service");
  return new Promise((resolve, reject) => {
    const request = openDbRequest();
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(KEY_STORE)) {
        request.result.createObjectStore(KEY_STORE);
      }
    };
    request.onsuccess = async () => {
      try {
        resolve(await ensureStoreExists(request.result, KEY_STORE));
      } catch (error) {
        reject(error);
      }
    };
    request.onerror = () => reject(request.error ?? new Error("Could not open secure key storage."));
    request.onblocked = () => reject(new Error("Close other app tabs/windows and retry key storage."));
  });
};

const readStoredKeyPair = async (): Promise<CryptoKeyPair | undefined> => {
  const db = await openKeyStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, "readonly");
    const request = tx.objectStore(KEY_STORE).get(KEY_RECORD);
    request.onsuccess = () => resolve(request.result as CryptoKeyPair | undefined);
    request.onerror = () => reject(request.error ?? new Error("Could not read the local sharing key."));
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Could not read the local sharing key."));
    };
  });
};

const storeKeyPair = async (keyPair: CryptoKeyPair): Promise<void> => {
  const db = await openKeyStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, "readwrite");
    tx.objectStore(KEY_STORE).put(keyPair, KEY_RECORD);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Could not save the local sharing key."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Could not save the local sharing key."));
    };
  });
};

const createKeyPair = async (): Promise<CryptoKeyPair> =>
  window.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveBits"]
  );

const ensureKeyPair = async (): Promise<CryptoKeyPair> => {
  const stored = await readStoredKeyPair();
  if (stored) return stored;
  const generated = await createKeyPair();
  await storeKeyPair(generated);
  return generated;
};

const serializePublicKey = async (publicKey: CryptoKey): Promise<string> => {
  const key = await window.crypto.subtle.exportKey("jwk", publicKey);
  return JSON.stringify({
    format: PUBLIC_KEY_FORMAT,
    version: 1,
    algorithm: "ECDH-P256",
    key,
  } satisfies ISerializedPublicKey);
};

const keyIdentity = (key: JsonWebKey): string => `${key.x ?? ""}.${key.y ?? ""}`;

const parsePublicKey = (serialized: string): JsonWebKey => {
  if (serialized.length > 10_000) throw new Error("The public key is too large.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error("The public key is not valid JSON.");
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("format" in parsed) ||
    parsed.format !== PUBLIC_KEY_FORMAT ||
    !("version" in parsed) ||
    parsed.version !== 1 ||
    !("algorithm" in parsed) ||
    parsed.algorithm !== "ECDH-P256" ||
    !("key" in parsed) ||
    typeof parsed.key !== "object" ||
    parsed.key === null
  ) {
    throw new Error("This is not a supported formation-sharing public key.");
  }

  const key = parsed.key as JsonWebKey;
  if (key.kty !== "EC" || key.crv !== "P-256" || !key.x || !key.y || key.d) {
    throw new Error("The public key is malformed or contains private key material.");
  }
  return { kty: "EC", crv: "P-256", x: key.x, y: key.y, ext: true };
};

const toBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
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

const deriveEncryptionKey = async ({
  privateKey,
  peerPublicKey,
  peerPublicKeyJwk,
  localPublicKey,
  salt,
}: {
  privateKey: CryptoKey;
  peerPublicKey: CryptoKey;
  peerPublicKeyJwk: JsonWebKey;
  localPublicKey: JsonWebKey;
  salt: Uint8Array;
}): Promise<CryptoKey> => {
  const sharedSecret = await window.crypto.subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    privateKey,
    256
  );
  const hkdfKey = await window.crypto.subtle.importKey("raw", sharedSecret, "HKDF", false, ["deriveKey"]);
  const identities = [keyIdentity(localPublicKey), keyIdentity(peerPublicKeyJwk)]
    .sort()
    .join("|");
  return window.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(salt),
      info: new TextEncoder().encode(`next-formation-ez|ECDH-P256|${identities}`),
    },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
};

export const getOwnSharingPublicKey = async (): Promise<string> => {
  const keyPair = await ensureKeyPair();
  return serializePublicKey(keyPair.publicKey);
};

export const renewSharingKey = async (): Promise<string> => {
  const keyPair = await createKeyPair();
  await storeKeyPair(keyPair);
  return serializePublicKey(keyPair.publicKey);
};

export const createFormationShare = async ({
  peerPublicKeyText,
  bundle,
}: {
  peerPublicKeyText: string;
  bundle: IFormationShareBundle;
}): Promise<string> => {
  const peerJwk = parsePublicKey(peerPublicKeyText);
  const peerKey = await window.crypto.subtle.importKey(
    "jwk",
    peerJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const keyPair = await ensureKeyPair();
  const ownJwk = await window.crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encryptionKey = await deriveEncryptionKey({
    privateKey: keyPair.privateKey,
    peerPublicKey: peerKey,
    peerPublicKeyJwk: peerJwk,
    localPublicKey: ownJwk,
    salt,
  });
  const plaintext = new TextEncoder().encode(JSON.stringify(bundle));
  if (plaintext.length > MAX_PLAINTEXT_LENGTH) throw new Error("This formation is too large to share.");

  const encrypted = await window.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: toArrayBuffer(iv),
      additionalData: new TextEncoder().encode(SHARE_FORMAT),
    },
    encryptionKey,
    plaintext
  );
  const envelope: IEncryptedFormation = {
    format: SHARE_FORMAT,
    version: 1,
    senderPublicKey: ownJwk,
    recipientPublicKey: peerJwk,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted)),
  };
  return JSON.stringify(envelope);
};

const validateBundle = (value: unknown): IFormationShareBundle => {
  if (
    typeof value !== "object" ||
    value === null ||
    !("version" in value) ||
    value.version !== 1 ||
    !("league" in value) ||
    (value.league !== "DARTSLIVE" && value.league !== "PHOENIX") ||
    !("games" in value) ||
    !Array.isArray(value.games) ||
    !("members" in value) ||
    !Array.isArray(value.members) ||
    !("lineups" in value) ||
    !Array.isArray(value.lineups) ||
    !("exportedAt" in value) ||
    typeof value.exportedAt !== "string"
  ) {
    throw new Error("The decrypted data is not a supported formation.");
  }

  const league = value.league;
  const validGame = (game: unknown): game is ILeagueGameType => {
    if (
      typeof game !== "object" ||
      game === null ||
      !("league" in game) ||
      !("part" in game) ||
      !("match" in game) ||
      !("gamePpl" in game)
    ) {
      return false;
    }
    return (
      game.league === league &&
      (game.part === 1 || game.part === 2 || game.part === 3 || game.part === "A" || game.part === "B" || game.part === "C") &&
      typeof game.match === "string" &&
      game.match.length > 0 &&
      game.match.length <= 120 &&
      typeof game.gamePpl === "number" &&
      Number.isInteger(game.gamePpl) &&
      game.gamePpl >= 1 &&
      game.gamePpl <= 20
    );
  };
  const validMember = (member: unknown): member is ITeamMember =>
    typeof member === "object" &&
    member !== null &&
    "name" in member &&
    typeof member.name === "string" &&
    member.name.length > 0 &&
    member.name.length <= 120 &&
    "gender" in member &&
    (member.gender === "M" || member.gender === "F") &&
    "league" in member &&
    member.league === league;

  if (
    value.games.length === 0 ||
    value.games.length > 100 ||
    !value.games.every(validGame) ||
    value.members.length > 500 ||
    !value.members.every(validMember) ||
    value.lineups.length !== 1 ||
    !value.lineups.every(
      (lineup) =>
        Array.isArray(lineup) &&
        lineup.length <= 100 &&
        lineup.every((member) => member === null || validMember(member))
    )
  ) {
    throw new Error("The formation data is malformed or too large.");
  }

  const sharePart = "part" in value ? value.part : undefined;
  const expectedPart = league === "DARTSLIVE" ? sharePart : undefined;
  const games = value.games as ILeagueGameType[];
  const assignments = value.lineups[0] as unknown[];
  if (
    (league === "DARTSLIVE" &&
      (expectedPart !== 1 && expectedPart !== 2 && expectedPart !== 3 ||
        !games.every((game) => game.part === expectedPart))) ||
    (league === "PHOENIX" && sharePart !== undefined)
  ) {
    throw new Error("The formation part is invalid.");
  }
  const expectedSlots = games.reduce((total, game) => total + game.gamePpl, 0);
  if (
    assignments.length !== expectedSlots ||
    assignments.some((member) => member === null)
  ) {
    throw new Error("The formation does not include every player assignment.");
  }

  return value as IFormationShareBundle;
};

export const decryptFormationShare = async (
  shareText: string,
  expectedPeerPublicKeyText: string
): Promise<IFormationShareBundle> => {
  if (shareText.length > MAX_SHARE_LENGTH) throw new Error("The encrypted formation is too large.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(shareText);
  } catch {
    throw new Error("The encrypted formation is not valid JSON.");
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("format" in parsed) ||
    parsed.format !== SHARE_FORMAT ||
    !("version" in parsed) ||
    parsed.version !== 1 ||
    !("senderPublicKey" in parsed) ||
    !("recipientPublicKey" in parsed) ||
    !("salt" in parsed) ||
    typeof parsed.salt !== "string" ||
    !("iv" in parsed) ||
    typeof parsed.iv !== "string" ||
    !("ciphertext" in parsed) ||
    typeof parsed.ciphertext !== "string"
  ) {
    throw new Error("This is not a supported encrypted formation.");
  }

  const keyPair = await ensureKeyPair();
  const ownJwk = await window.crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const senderJwk = parsePublicKey(
    JSON.stringify({
      format: PUBLIC_KEY_FORMAT,
      version: 1,
      algorithm: "ECDH-P256",
      key: parsed.senderPublicKey,
    })
  );
  const recipientJwk = parsePublicKey(
    JSON.stringify({
      format: PUBLIC_KEY_FORMAT,
      version: 1,
      algorithm: "ECDH-P256",
      key: parsed.recipientPublicKey,
    })
  );
  if (keyIdentity(recipientJwk) !== keyIdentity(ownJwk)) {
    throw new Error("This encrypted formation was addressed to a different sharing key.");
  }
  const expectedPeerJwk = parsePublicKey(expectedPeerPublicKeyText);
  if (keyIdentity(senderJwk) !== keyIdentity(expectedPeerJwk)) {
    throw new Error("The sender key does not match your opponent’s public key.");
  }

  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const ciphertext = fromBase64(parsed.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length > MAX_PLAINTEXT_LENGTH + 16) {
    throw new Error("The encrypted formation is malformed or too large.");
  }

  const senderKey = await window.crypto.subtle.importKey(
    "jwk",
    senderJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const decryptionKey = await deriveEncryptionKey({
    privateKey: keyPair.privateKey,
    peerPublicKey: senderKey,
    peerPublicKeyJwk: senderJwk,
    localPublicKey: ownJwk,
    salt,
  });
  let plaintext: ArrayBuffer;
  try {
    plaintext = await window.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: toArrayBuffer(iv),
        additionalData: new TextEncoder().encode(SHARE_FORMAT),
      },
      decryptionKey,
      toArrayBuffer(ciphertext)
    );
  } catch {
    throw new Error("Could not decrypt this formation. Check that the right private key is active.");
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(plaintext));
  } catch {
    throw new Error("The decrypted formation data is invalid.");
  }
  return validateBundle(decoded);
};

export const createLocalFormationBundle = async ({
  league,
  lineups,
  part,
}: {
  league: TLeague;
  lineups: (ITeamMember | null)[][];
  part?: 1 | 2 | 3;
}): Promise<IFormationShareBundle> => {
  const allGames = await getLeagueGames({ league });
  if (league === "DARTSLIVE" && part !== 1 && part !== 2 && part !== 3) {
    throw new Error("Select a Dartslive part to share.");
  }
  const selectedGames =
    league === "DARTSLIVE"
      ? allGames.filter((game) => game.part === part)
      : allGames;
  const selectedLineup =
    league === "DARTSLIVE"
      ? lineups[(part ?? 1) - 1] ?? []
      : lineups[0] ?? [];
  if (selectedGames.length === 0) {
    throw new Error("There are no games in the selected formation.");
  }
  const expectedSlots = selectedGames.reduce((total, game) => total + game.gamePpl, 0);
  if (
    expectedSlots === 0 ||
    selectedLineup.length < expectedSlots ||
    selectedLineup.slice(0, expectedSlots).some((member) => member === null)
  ) {
    throw new Error(
      league === "DARTSLIVE"
        ? "Assign a player to every position in the selected Dartslive part before sharing."
        : "Assign a player to every game position in the Phoenix formation before sharing."
    );
  }
  return {
    version: 1,
    league,
    ...(league === "DARTSLIVE" ? { part } : {}),
    exportedAt: new Date().toISOString(),
    games: selectedGames,
    members: await getTeamMembers({ league }),
    lineups: [selectedLineup.slice(0, expectedSlots)],
  };
};
