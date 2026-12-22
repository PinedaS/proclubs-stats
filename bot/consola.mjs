// Prueba el bot en la terminal: npm run bot -- último partido
import * as api from '../dashboard/api.js';
import { crearBot } from './bot.js';
import { crearDatos } from './datos.js';

const club = process.env.BOT_CLUB_NAME?.trim() || 'FC Aston Huila';
const responder = crearBot(crearDatos(api, club), (error) => {
  console.error(error);
  process.exitCode = 1;
});
console.log(await responder(process.argv.slice(2).join(' ')));
