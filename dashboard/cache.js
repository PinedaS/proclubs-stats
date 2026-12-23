const MAX_AGE_MS = 5 * 60 * 1000;

/**
 * Carga que se hace una sola vez. Si falla, la siguiente llamada lo intenta de nuevo.
 * @template T
 * @param {() => Promise<T>} load
 * @returns {() => Promise<T>}
 */
export function loadOnce(load) {
  /** @type {Promise<T> | null} */
  let pending = null;
  return () =>
    (pending ??= load().catch((error) => {
      pending = null;
      throw error;
    }));
}

/** Lecturas de esta sesión. El plazo empieza cuando llega la respuesta. */
export function createReadCache(now = Date.now) {
  /** @type {Map<string, {promise: Promise<any>, expiresAt: number}>} */
  const entries = new Map();

  return {
    clear: () => entries.clear(),
    /**
     * Una lectura que falla (rechazo o undefined) se puede volver a intentar.
     * @template T
     * @param {string} key
     * @param {() => Promise<T>} load
     * @returns {Promise<T>}
     */
    read(key, load) {
      const time = now();
      const cached = entries.get(key);
      if (cached && cached.expiresAt > time) return cached.promise;
      for (const [oldKey, entry] of entries) {
        if (entry.expiresAt <= time) entries.delete(oldKey);
      }

      const entry = {
        expiresAt: Infinity,
        promise: Promise.resolve()
          .then(load)
          .then(
            (value) => {
              if (value !== undefined) entry.expiresAt = now() + MAX_AGE_MS;
              else if (entries.get(key) === entry) entries.delete(key);
              return value;
            },
            (error) => {
              // Una invalidación pudo iniciar otra lectura con la misma clave.
              if (entries.get(key) === entry) entries.delete(key);
              throw error;
            },
          ),
      };
      entries.set(key, entry);
      return entry.promise;
    },
  };
}
