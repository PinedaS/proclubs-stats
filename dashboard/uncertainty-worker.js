// Repite el puntaje para saber qué tan firme es el orden, sin ocupar el hilo de la página.
// Lo abre uncertainty.js: recibe un encargo, responde y termina.
// @ts-ignore -- "?v=__V__" evita la caché vieja de Pages (pages.yml lo reemplaza por el commit)
import { bestUncertainty, setState } from './calc.js?v=__V__';

addEventListener('message', async ({ data }) => {
  setState({ levels: data.levels, rivalReference: data.rivalReference });
  postMessage(await bestUncertainty(data.order, data.timeline, data.ranking, () => true));
});
