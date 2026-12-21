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
  sha256_contenido_v1: string;
  sha256_contenido_v2: string;
  sha256_perfil: string;
}
export interface Conciliada {
  match_id: string;
  sha256_original_publicada: string;
  estado: 'explicada' | 'no-resuelta';
  causa: string;
  sha256_contenido_al_conciliar: string;
}
export interface ExcepcionContenido {
  match_id: string;
  estado: Conciliada['estado'];
  causa: string;
  sha256_contenido_v1_publicada: string;
  sha256_contenido_v1_al_conciliar: string;
  sha256_contenido_v2_al_conciliar: string;
}
type RegistroConciliacion = { partidos?: Conciliada[] } | null | undefined;
type RespuestaRpc = { ok: boolean; status: number; json(): Promise<unknown> };

export declare const ENCABEZADO_ORIGINAL: string;
export declare const ENCABEZADO_CONTENIDO: string;
export type Rpc = (nombre: string, parametros: { p_despues: string | null; p_limite: number }) => RespuestaRpc | Promise<RespuestaRpc>;
export declare const RPC_CAPTURAS: 'raw_match_capture_hashes_v2_page';
export declare const PARTIDOS_POR_PAGINA: number;
export declare const ARCHIVO_CONTENIDO_V2: string;
export declare const AVISO_NOMBRE: string;
export declare const AVISO_PERFIL: string;
export declare function archivoContenido(metodo?: string): string;
export declare function archivoPerfil(metodo?: string): string;
export declare function leerCsv(texto: string | null | undefined, encabezado: string, opciones?: { historial?: boolean; requerido?: boolean }): CsvHuellas;
export declare function leerCapturas(rpc: Rpc): Promise<Map<string, Captura>>;
export declare function leerConciliacion(registro: RegistroConciliacion): Map<string, Conciliada>;
export declare function leerExcepcionesContenido(registro: unknown): Map<string, ExcepcionContenido>;
export declare function listarNoResueltas(conciliacion: Map<string, Conciliada>, excepciones: Map<string, ExcepcionContenido>): string[];
export declare function compararHuellas(args: {
  original: CsvHuellas;
  contenido: CsvHuellas;
  contenidoV2: CsvHuellas;
  perfil: CsvHuellas;
  capturas: Map<string, Captura>;
  fecha: string;
  conciliacion: Map<string, Conciliada>;
  excepciones: Map<string, ExcepcionContenido>;
  arranqueV2?: boolean;
}): {
  nuevasOriginal: string[];
  nuevasContenido: string[];
  nuevasContenidoV2: string[];
  nuevasPerfil: string[];
  avisos: string[];
  fallas: string[];
  faltanLineas: string[];
};
export declare function ejecutar(args: {
  leerArchivo(nombre: string): string | null | undefined | Promise<string | null | undefined>;
  escribirArchivos(archivos: ReadonlyMap<string, string>): void | Promise<void>;
  rpc: Rpc;
  conciliacion?: RegistroConciliacion;
  excepcionesContenido: unknown;
  arranqueV2?: boolean;
  fecha: string;
}): Promise<{ codigo: number; avisos: string[]; noResueltas: string[]; fallas: string[]; resumen: string[] }>;
