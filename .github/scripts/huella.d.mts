// Tipos de huella.mjs, para usarla desde TypeScript (collector/scripts/auditar.ts).
export declare const METODO_ORIGINAL: 'original-v1';
export declare const METODO_CONTENIDO: 'contenido-v1';
export declare const METODO_CONTENIDO_V2: 'contenido-v2';
export declare const METODO_PERFIL: 'perfil-v1';
export declare const METODOS_CONTENIDO: Readonly<Record<string, (payload: unknown) => unknown>>;
export declare const METODOS_PERFIL: Readonly<Record<string, (payload: unknown) => Record<string, unknown>>>;
export declare function numeroPostgres(n: number): string;
export declare function jsonbText(v: unknown): string;
export declare function contenidoDe<T>(payload: T, metodo?: string): T;
export declare function perfilDe(payload: unknown, metodo?: string): Record<string, unknown>;
export declare function huellaOriginal(payload: unknown): string;
export declare function huellaContenido(payload: unknown, metodo?: string): string;
export declare function huellaPerfil(payload: unknown, metodo?: string): string;
