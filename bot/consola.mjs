// Prueba el bot en la terminal: npm run bot -- último partido
import * as api from '../dashboard/api.js';
import { crearBot } from './bot.js';
import { CLUB, crearDatos } from './datos.js';

const responder = crearBot(crearDatos(api, CLUB), (error) => {
  console.error(error);
  process.exitCode = 1;
});
console.log(await responder(process.argv.slice(2).join(' ')));
