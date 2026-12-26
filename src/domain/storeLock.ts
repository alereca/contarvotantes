import { isTallyStore, STORAGE_KEY } from './storage';
import { type TallyStore } from './tally';

const lockStore = 'lock';

export type WriteTransaction<T> = (
  snapshot: TallyStore | null,
  persist: (store: TallyStore, onCommit: () => void) => void,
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
        transaction.onabort = () =>
          reject(
            transaction.error ??
              new DOMException('Transaction aborted', 'AbortError'),
          );
        acquire.onsuccess = () => {
          try {
            const snapshot: unknown = acquire.result;
            let publish: (() => void) | undefined;
            const result = run(
              isTallyStore(snapshot) ? snapshot : null,
              (store, onCommit) => {
                objectStore.put(store, STORAGE_KEY);
                publish = onCommit;
              },
            );
            transaction.oncomplete = () => {
              try {
                publish?.();
                resolve(result);
              } catch (error) {
                reject(error);
              }
            };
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
