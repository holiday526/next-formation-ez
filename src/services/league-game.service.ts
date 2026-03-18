import { ensureStoreExists, openDbRequest } from "@/services/indexdb.service";
import { ILeagueGameType } from "@/types/league-game.type";
import { TLeague } from "@/types/team.type";

const STORE_NAME = "leagueGame";

const isBrowser = () => typeof window !== "undefined";

const getStoreName = ({ league }: { league: TLeague }): string => `${STORE_NAME}_${league}`;

const getDefaultGames = (league: TLeague): ILeagueGameType[] => {
  if (league === "DARTSLIVE") {
    return [
      { league, part: 1, match: "701-Cri-701", gamePpl: 2 },
      { league, part: 1, match: "Cri-701-Cri", gamePpl: 2 },
      { league, part: 1, match: "701-Cri-Cho (Mixed)", gamePpl: 2 },
      { league, part: 2, match: "501-501-501 OIDO", gamePpl: 1 },
      { league, part: 2, match: "Count-up", gamePpl: 2 },
      { league, part: 2, match: "Half-it (Master)", gamePpl: 3 },
      { league, part: 3, match: "Female Single 501-Cri-Cho", gamePpl: 1 },
      { league, part: 3, match: "Single 501-Cri-Cho", gamePpl: 1 },
      { league, part: 3, match: "701 Freeze", gamePpl: 4 },
    ];
  }

  return [
    { league, part: 1, match: "1101", gamePpl: 4 },
    { league, part: 1, match: "701-Cri-Cho (Mixed)", gamePpl: 2 },
    { league, part: 1, match: "701-Cri-Cho", gamePpl: 2 },
    { league, part: 1, match: "901", gamePpl: 3 },
    { league, part: 2, match: "701-Cri-Cho (Female)", gamePpl: 1 },
    { league, part: 2, match: "701-Cri-Cho", gamePpl: 1 },
    { league, part: 2, match: "701-Cri-Cho (DIDO)", gamePpl: 1 },
    { league, part: 2, match: "Cri-701-Half it", gamePpl: 1 },
    { league, part: 2, match: "Cri-701-Half it (DIDO)", gamePpl: 1 },
  ];
};

const openDb = ({ league }: { league: TLeague }): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error("Not in browser"));
      return;
    }

    const storeName = getStoreName({ league });
    const request = openDbRequest();

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName, { autoIncrement: true });
      }
    };

    request.onsuccess = async () => {
      try {
        const db = await ensureStoreExists(request.result, storeName);
        db.onversionchange = () => db.close();
        resolve(db);
      } catch (error) {
        reject(error instanceof Error ? error : new Error(`Failed to open store "${storeName}"`));
      }
    };

    request.onerror = () => reject(request.error ?? new Error("Failed to open database"));
    request.onblocked = () => reject(new Error("Database open blocked"));
  });

const createTransaction = (db: IDBDatabase, league: TLeague, mode: IDBTransactionMode): IDBTransaction => {
  const storeName = getStoreName({ league });

  if (!db.objectStoreNames.contains(storeName)) {
    throw new Error(`Object store "${storeName}" was not found`);
  }

  return db.transaction(storeName, mode);
};

export const initGames = async ({
  league,
}: {
  league: TLeague;
}): Promise<void> => {
  if (!isBrowser()) return;

  const db = await openDb({ league });
  const games = getDefaultGames(league);

  await new Promise<void>((resolve, reject) => {
    try {
      const tx = createTransaction(db, league, "readwrite");
      const store = tx.objectStore(getStoreName({ league }));
      const countRequest = store.count();

      countRequest.onsuccess = () => {
        if ((countRequest.result ?? 0) > 0) {
          return;
        }

        games.forEach((game) => {
          store.add(game);
        });
      };

      countRequest.onerror = () => {
        reject(countRequest.error ?? new Error(`Failed to count games in "${getStoreName({ league })}"`));
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error(`Failed to initialize games in "${getStoreName({ league })}"`));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error(`Transaction aborted for "${getStoreName({ league })}"`));
      };
    } catch (error) {
      db.close();
      reject(error instanceof Error ? error : new Error(`Failed to access "${getStoreName({ league })}"`));
    }
  });
};

export const getLeagueGames = async ({ league }: { league: TLeague }): Promise<ILeagueGameType[]> => {
  if (!isBrowser()) return [];

  await initGames({ league });
  const db = await openDb({ league });

  return new Promise((resolve, reject) => {
    try {
      const tx = createTransaction(db, league, "readonly");
      const store = tx.objectStore(getStoreName({ league }));
      const request = store.getAll();

      request.onsuccess = () => resolve((request.result ?? []) as ILeagueGameType[]);
      request.onerror = () => reject(request.error ?? new Error(`Failed to read "${getStoreName({ league })}"`));

      tx.oncomplete = () => db.close();
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error(`Transaction failed for "${getStoreName({ league })}"`));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error(`Transaction aborted for "${getStoreName({ league })}"`));
      };
    } catch (error) {
      db.close();
      reject(error instanceof Error ? error : new Error(`Failed to access "${getStoreName({ league })}"`));
    }
  });
};
