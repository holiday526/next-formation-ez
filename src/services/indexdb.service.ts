const DB_NAME = 'next-formation-ez';

export const openDbRequest = (version?: number): IDBOpenDBRequest =>
  typeof version === 'number' ? window.indexedDB.open(DB_NAME, version) : window.indexedDB.open(DB_NAME);

export const ensureStoreExists = (db: IDBDatabase, storeName: string): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (db.objectStoreNames.contains(storeName)) {
      db.onversionchange = () => db.close();
      resolve(db);
      return;
    }
    const tryUpgrade = (baseVersion: number) => {
      const nextVersion = baseVersion + 1;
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

        if (upgradedDb.objectStoreNames.contains(storeName)) {
          resolve(upgradedDb);
          return;
        }

        const currentVersion = upgradedDb.version;
        upgradedDb.close();
        tryUpgrade(currentVersion);
      };

      upgradeRequest.onerror = () => reject(upgradeRequest.error ?? new Error(`Failed to create store "${storeName}"`));
      upgradeRequest.onblocked = () =>
        reject(new Error(`Database upgrade blocked while creating store "${storeName}". Close other app tabs/windows and retry.`));
    };

    const currentVersion = db.version;
    db.close();
    tryUpgrade(currentVersion);
  });