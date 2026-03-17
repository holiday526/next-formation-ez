import { ITeam, ITeamMember } from '@/types/team.type';

const DB_NAME = 'next-formation-ez';
const DB_VERSION = 1;
const STORE_NAME = 'teamMembers';

const isBrowser = () => typeof window !== 'undefined';

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (!isBrowser()) return reject(new Error('Not in browser'));

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { autoIncrement: true });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });


export const getTeamMembers = async (): Promise<ITeamMember[]> => {
  if (!isBrowser()) return [];
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();

    req.onsuccess = () => resolve((req.result ?? []) as ITeamMember[]);
    req.onerror = () => reject(req.error);
  });
};

export const getTeamMembersCount = async (): Promise<number> => {
  const members = await getTeamMembers();
  return members.length;
};

export const addTeamMember = async (member: ITeamMember): Promise<void> => {
  if (!isBrowser()) return;
  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add(member);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};

export const removeTeamMember = async (member: ITeamMember): Promise<void> => {
  if (!isBrowser()) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.openCursor();

    req.onerror = () => reject(req.error);

    req.onsuccess = (event) => {
      const cursor = (event.target as IDBRequest).result;
      if (cursor) {
        if (cursor.value.name === member.name && cursor.value.gender === member.gender) {
          cursor.delete();
        } else {
          cursor.continue();
        }
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};
