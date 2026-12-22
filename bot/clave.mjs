// Guarda el acceso a Cloudflare fuera del repositorio: npm run clave [-- ACCOUNT_ID]. El token no se ve al pegarlo.
import readline from 'node:readline/promises';
import { Writable } from 'node:stream';
import { comprobarAcceso, crearInterprete, guardarAcceso } from './interprete.js';
import { carpetaDelBot, prepararCarpeta } from './sesion.js';

if (!process.stdin.isTTY) {
  console.error('Ejecuta este comando en una terminal: pide el token sin mostrarlo.');
  process.exit(1);
}

let oculto = false;
const salida = new Writable({
  write(trozo, _codificacion, listo) {
    if (!oculto) process.stdout.write(trozo);
    listo();
  },
});
const consola = readline.createInterface({ input: process.stdin, output: salida, terminal: true, historySize: 0 });

try {
  const cuenta = process.argv[2] ?? (await consola.question('Account ID: ')).trim();
  process.stdout.write('Token (no se verá al pegarlo) y Enter: ');
  oculto = true;
  const token = (await consola.question('')).trim();
  oculto = false;
  console.log();
  const acceso = comprobarAcceso({ cuenta, token });
  const pregunta = await crearInterprete({ ...acceso, esperaMs: 20_000 })('¿quién es mejor, Tomate o Lince?');
  const carpeta = carpetaDelBot();
  prepararCarpeta(carpeta);
  guardarAcceso(carpeta, acceso);
  console.log(pregunta?.tipo === 'comparar' ? 'Listo: el agente entendió la pregunta de prueba.' : 'Acceso guardado, pero el agente no entendió la pregunta de prueba.');
  console.log('Si el bot está encendido, reinícialo.');
} catch (error) {
  console.error(`No se guardó: ${error.message}`);
  process.exitCode = 1;
} finally {
  consola.close();
}
