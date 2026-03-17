import { ITeam, ITeamMember, TLeague } from '@/types/team.type';

const DB_NAME = 'next-formation-ez';
const STORE_NAME = 'teamMembers';

const isBrowser = () => typeof window !== 'undefined';

const getStoreName = ({ league }: { league: TLeague }): string => `${STORE_NAME}_${league}`;

const openDbRequest = (version?: number): IDBOpenDBRequest =>
  typeof version === 'number' ? window.indexedDB.open(DB_NAME, version) : window.indexedDB.open(DB_NAME);

const ensureStoreExists = (db: IDBDatabase, storeName: string): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (db.objectStoreNames.contains(storeName)) {
      db.onversionchange = () => db.close();
      resolve(db);
      return;
    }

    const nextVersion = db.version + 1;
    db.close();

    const upgradeRequest = openDbRequest(nextVersion);

    upgradeRequest.onupgradeneeded = () => {
      const upgradeDb = upgradeRequest.result;
      if (!upgradeDb.objectStoreNames.contains(storeName)) {
        upgradeDb.createObjectStore(storeName, { autoIncrement: true });
      }
    };

    upgradeRequest.onsuccess = () => {
      const upgradedDb = upgradeRequest.result;
      upgradedDb.onversionchange = () => upgradedDb.close();
      resolve(upgradedDb);
    };
    upgradeRequest.onerror = () => reject(upgradeRequest.error ?? new Error(`Failed to create store "${storeName}"`));
    upgradeRequest.onblocked = () =>
      reject(new Error(`Database upgrade blocked while creating store "${storeName}". Close other app tabs/windows and retry.`));
  });

const openDb = ({ league }: { league: TLeague }): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error('Not in browser'));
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

    request.onerror = () => reject(request.error ?? new Error('Failed to open database'));
    request.onblocked = () => reject(new Error('Database open blocked'));
  });

const createTransaction = (db: IDBDatabase, league: TLeague, mode: IDBTransactionMode): IDBTransaction => {
  const storeName = getStoreName({ league });

  if (!db.objectStoreNames.contains(storeName)) {
    throw new Error(`Object store "${storeName}" was not found`);
  }

  return db.transaction(storeName, mode);
};

export const getTeamMembers = async ({ league }: { league: TLeague }): Promise<ITeamMember[]> => {
  if (!isBrowser()) return [];
  const db = await openDb({ league });

  return new Promise((resolve, reject) => {
    try {
      const tx = createTransaction(db, league, 'readonly');
      const store = tx.objectStore(getStoreName({ league }));
      const req = store.getAll();

      req.onsuccess = () => resolve((req.result ?? []) as ITeamMember[]);
      req.onerror = () => reject(req.error ?? new Error(`Failed to read "${getStoreName({ league })}"`));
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

export const getTeamMembersCount = async ({ league }: { league: TLeague }): Promise<number> => {
  const members = await getTeamMembers({ league });
  return members.length;
};

export const addTeamMember = async (member: ITeamMember): Promise<void> => {
  if (!isBrowser()) return;
  const db = await openDb({ league: member.league });

  await new Promise<void>((resolve, reject) => {
    try {
      const tx = createTransaction(db, member.league, 'readwrite');
      tx.objectStore(getStoreName({ league: member.league })).add(member);

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error(`Failed to add member to "${getStoreName({ league: member.league })}"`));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error(`Transaction aborted for "${getStoreName({ league: member.league })}"`));
      };
    } catch (error) {
      db.close();
      reject(error instanceof Error ? error : new Error(`Failed to access "${getStoreName({ league: member.league })}"`));
    }
  });
};

export const removeTeamMember = async (member: ITeamMember): Promise<void> => {
  if (!isBrowser()) return;
  const db = await openDb({ league: member.league });

  await new Promise<void>((resolve, reject) => {
    try {
      const tx = createTransaction(db, member.league, 'readwrite');
      const store = tx.objectStore(getStoreName({ league: member.league }));
      const req = store.openCursor();

      req.onerror = () => reject(req.error ?? new Error(`Failed to read "${getStoreName({ league: member.league })}"`));

      req.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          if (
            cursor.value.name === member.name &&
            cursor.value.gender === member.gender &&
            cursor.value.league === member.league
          ) {
            cursor.delete();
          } else {
            cursor.continue();
          }
        }
      };

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error(`Failed to remove member from "${getStoreName({ league: member.league })}"`));
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error(`Transaction aborted for "${getStoreName({ league: member.league })}"`));
      };
    } catch (error) {
      db.close();
      reject(error instanceof Error ? error : new Error(`Failed to access "${getStoreName({ league: member.league })}"`));
    }
  });
};
