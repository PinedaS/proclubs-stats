// Pide a un Web Worker (hilo aparte) las repeticiones que miden qué tan firme es el orden.

const openWorker = () => new Worker(new URL('./uncertainty-worker.js?v=__V__', import.meta.url), { type: 'module' });
/** Termina el encargo anterior: solo importa el último ranking dibujado. */
let stopPrevious = () => {};

/**
 * Resultado de bestUncertainty. Si el navegador no puede abrir el worker, `compute` lo calcula en la
 * página. Null si otro encargo lo reemplazó o si `alive()` ya no se cumple.
 * @param {{ order: any[], timeline: any[], ranking: any[], levels?: Map<string, any[]>, rivalReference?: any[] | null }} job
 * @param {() => boolean} alive
 * @param {typeof import('./calc.js').bestUncertainty} compute
 * @param {() => Worker} [open]
 */
export async function orderUncertainty(job, alive, compute, open = openWorker) {
  stopPrevious();
  const FAILED = Symbol('failed');
  const result = await new Promise((resolve) => {
    /** @type {Worker | undefined} */
    let worker;
    // Al salir de la sección nadie espera la respuesta: se libera el hilo.
    const watch = setInterval(() => alive() || finish(null), 250);
    const finish = (value) => {
      clearInterval(watch);
      worker?.terminate();
      resolve(value);
    };
    stopPrevious = () => finish(null);
    try {
      worker = open();
      worker.onmessage = ({ data }) => finish(data);
      worker.onerror = (event) => {
        event.preventDefault?.();
        finish(FAILED);
      };
      worker.postMessage(job);
    } catch {
      finish(FAILED);
    }
  });
  if (result === FAILED) return compute(job.order, job.timeline, job.ranking, alive);
  return alive() ? result : null;
}
