const DATABASE = 'inmejora_quote_intents_v1';
const STORE = 'intents';
const CURRENT = 'current';
const unavailable = () => new Error('No pudimos conservar el estado en este dispositivo. Habilitá el almacenamiento del navegador y reintentá antes de iniciar otra solicitud.');

// Resolve only at transaction completion: request.onsuccess is not a durable commit.
export function createPendingStore(indexedDB = globalThis.indexedDB) {
  async function transaction(mode, operation) {
    if (!indexedDB) throw unavailable();
    const db = await new Promise((resolve, reject) => {
      let blocked = false;
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onerror = () => reject(unavailable());
      request.onblocked = () => { blocked = true; reject(unavailable()); };
      request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result); };
    });
    return new Promise((resolve, reject) => {
      let result, failure;
      const tx = db.transaction(STORE, mode, {durability: 'strict'});
      tx.oncomplete = () => { db.close(); resolve(result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(failure || unavailable()); };
      try {
        operation(tx.objectStore(STORE), value => { result = value; }, error => { failure = error; tx.abort(); });
      } catch (error) { failure = error; tx.abort(); }
    });
  }
  return {
    read: () => transaction('readonly', (store, done) => {
      store.get(CURRENT).onsuccess = event => done(event.target.result || null);
    }),
    create: intent => transaction('readwrite', (store, done, fail) => {
      store.get(CURRENT).onsuccess = event => {
        const current = event.target.result;
        if (current?.rejected && !current.response) {
          const corrected = {...intent, requestKey: current.requestKey};
          store.put(corrected, CURRENT); done(corrected);
          return;
        }
        if (current && current.fingerprint !== intent.fingerprint) {
          fail(new Error('Hay una solicitud guardada. Recuperala antes de iniciar otra.'));
          return;
        }
        if (!current) store.put(intent, CURRENT);
        done(current || intent);
      };
    }),
    markRejected: (requestKey, fingerprint) => transaction('readwrite', (store, done, fail) => {
      store.get(CURRENT).onsuccess = event => {
        const current = event.target.result;
        if (!current || current.requestKey !== requestKey) { fail(unavailable()); return; }
        // A validation refusal must never supersede a receipt saved by another tab.
        if (current.response || current.fingerprint !== fingerprint) { done(current); return; }
        const rejected = {...current, rejected: true};
        store.put(rejected, CURRENT); done(rejected);
      };
    }),
    saveReceipt: (requestKey, response, fingerprint) => transaction('readwrite', (store, done, fail) => {
      store.get(CURRENT).onsuccess = event => {
        const current = event.target.result;
        if (!current || current.requestKey !== requestKey || current.fingerprint !== fingerprint) { fail(unavailable()); return; }
        if (current.response && (current.response.id !== response.id ||
            current.response.receipt.receivedAt !== response.receipt.receivedAt)) {
          fail(new Error('El recibo no coincide con la solicitud guardada.'));
          return;
        }
        // A late pending response cannot erase another tab's stored-photo receipt.
        const saved = current.response?.receipt.photoStatus === 'stored' ? current.response : response;
        const next = { ...current, rejected: false, response: saved };
        store.put(next, CURRENT); done(next);
      };
    }),
    clear: requestKey => transaction('readwrite', (store, done, fail) => {
      store.get(CURRENT).onsuccess = event => {
        const current = event.target.result;
        if (current && (current.requestKey !== requestKey || !current.response ||
            current.response.receipt.photoStatus === 'pending')) {
          fail(new Error('Consultá el estado y completá la solicitud guardada antes de iniciar otra.'));
          return;
        }
        store.delete(CURRENT); done(null);
      };
    }),
  };
}
