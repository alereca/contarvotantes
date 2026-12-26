import { isTallyStore, STORAGE_KEY } from './storage';
import { type TallyStore } from './tally';

const lockStore = 'lock';

type WriteTransaction<T> = (
  snapshot: TallyStore | null,
  persist: (store: TallyStore) => void,
) => T;

const withDatabaseLock = <T>(run: WriteTransaction<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(STORAGE_KEY, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(lockStore);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        // The previous snapshot comes from IndexedDB, not a renderer's localStorage cache.
        const transaction = db.transaction(lockStore, 'readwrite');
        const objectStore = transaction.objectStore(lockStore);
        const acquire = objectStore.get(STORAGE_KEY);
        transaction.onabort = () => reject(transaction.error);
        acquire.onsuccess = () => {
          try {
            const snapshot: unknown = acquire.result;
            const result = run(
              isTallyStore(snapshot) ? snapshot : null,
              (store) => {
                objectStore.put(store, STORAGE_KEY);
              },
            );
            transaction.oncomplete = () => resolve(result);
          } catch (error) {
            transaction.abort();
            reject(error);
          }
        };
        acquire.onerror = () => reject(acquire.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });

export const withStoreLock = async <T>(run: WriteTransaction<T>): Promise<T> =>
  navigator.locks
    ? navigator.locks.request(STORAGE_KEY, () => withDatabaseLock(run))
    : withDatabaseLock(run);
