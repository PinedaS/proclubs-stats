// Los números escritos con palabras y las formas de decir "partidos", para reconocer un periodo.
export const NUMEROS = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
  'once',
  'doce',
  'trece',
  'catorce',
  'quince',
  'dieciseis',
  'diecisiete',
  'dieciocho',
  'diecinueve',
];
export const DECENAS = ['veinte', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const UNIDADES = NUMEROS.slice(1, 10).join('|');
export const N = String.raw`\d+|ciento un[oa]?|cien|(?:${DECENAS.slice(1).join('|')}) y (?:${UNIDADES})|veinti(?:un[oa]?|${NUMEROS.slice(2, 10).join('|')})|${DECENAS.join('|')}|un[oa]?|${NUMEROS.join('|')}`;
export const JUEGOS = 'partidos?|juegos?|encuentros?';
