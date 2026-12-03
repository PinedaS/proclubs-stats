// Tipos para usar las reglas de huellas desde collector/scripts/auditar.ts.
export interface Publicada {
  club: string;
  sha: string;
  fecha: string;
  shaOriginal?: string;
}
export interface CsvHuellas {
  texto: string;
  publicadas: Map<string, Publicada>;
}
export interface Captura {
  match_id: string;
  club_id: number | string;
  sha256_original: string;
  metodo_contenido: 'contenido-v1';
  sha256_contenido: string;
  metodo_perfil: 'perfil-v1';
  sha256_perfil: string;
}
export interface Conciliada {
  match_id: string;
  sha256_original_publicada: string;
  estado: 'explicada' | 'no-resuelta';
  causa: string;
  sha256_contenido_al_conciliar: string;
}
type RegistroConciliacion = { partidos?: Conciliada[] } | null | undefined;
type RespuestaRpc = { ok: boolean; status: number; json(): Promise<unknown> };

export declare const ENCABEZADO_ORIGINAL: string;
export declare const ENCABEZADO_CONTENIDO: string;
export declare const RPC_CAPTURAS: 'raw_match_capture_hashes';
export declare const PARAMETROS_CAPTURAS: Readonly<{ p_metodo_contenido: 'contenido-v1'; p_metodo_perfil: 'perfil-v1' }>;
export declare const AVISO_PERFIL: string;
export declare function archivoContenido(metodo?: string): string;
export declare function archivoPerfil(metodo?: string): string;
export declare function leerCsv(texto: string | null | undefined, encabezado: string, opciones?: { historial?: boolean }): CsvHuellas;
export declare function leerCapturas(res: RespuestaRpc): Promise<Map<string, Captura>>;
export declare function leerConciliacion(registro: RegistroConciliacion): Map<string, Conciliada>;
export declare function compararHuellas(args: {
  original: CsvHuellas;
  contenido: CsvHuellas;
  perfil: CsvHuellas;
  capturas: Map<string, Captura>;
  fecha: string;
  conciliacion: Map<string, Conciliada>;
}): {
  nuevasOriginal: string[];
  nuevasContenido: string[];
  nuevasPerfil: string[];
  avisos: string[];
  noResueltas: string[];
  fallas: string[];
};
export declare function ejecutar(args: {
  leerArchivo(nombre: string): string | null | undefined | Promise<string | null | undefined>;
  escribirArchivos(archivos: ReadonlyMap<string, string>): void | Promise<void>;
  rpc(nombre: string, parametros: typeof PARAMETROS_CAPTURAS): RespuestaRpc | Promise<RespuestaRpc>;
  conciliacion?: RegistroConciliacion;
  fecha: string;
}): Promise<{ codigo: number; avisos: string[]; noResueltas: string[]; fallas: string[]; resumen: string[] }>;
