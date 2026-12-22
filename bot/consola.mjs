// Prueba el bot en la terminal: npm run bot -- último partido
import * as api from '../dashboard/api.js';
import { crearBot } from './bot.js';
import { CLUB, crearDatos } from './datos.js';
import { crearInterprete, leerAcceso } from './interprete.js';
import { carpetaDelBot } from './sesion.js';
import { soloLectura } from './solo-lectura.js';

globalThis.fetch = soloLectura(fetch);

const acceso = leerAcceso(carpetaDelBot());
const avisar = (error) => {
  console.error(error);
  process.exitCode = 1;
};
const responder = crearBot(crearDatos(api, CLUB), avisar, acceso && crearInterprete(acceso));
console.log(await responder(process.argv.slice(2).join(' ')));
