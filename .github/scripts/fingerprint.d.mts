// Tipos de fingerprint.mjs, para usarla desde TypeScript (collector/scripts/audit.ts).
export declare const METHOD_ORIGINAL: 'original-v1';
export declare const METHOD_CONTENT: 'contenido-v1';
export declare const METHOD_CONTENT_V2: 'contenido-v2';
export declare const METHOD_PROFILE: 'perfil-v1';
export declare const CONTENT_METHODS: Readonly<Record<string, (payload: unknown) => unknown>>;
export declare const PROFILE_METHODS: Readonly<Record<string, (payload: unknown) => Record<string, unknown>>>;
export declare function postgresNumber(n: number): string;
export declare function jsonbText(v: unknown): string;
export declare function contentOf<T>(payload: T, method?: string): T;
export declare function profileOf(payload: unknown, method?: string): Record<string, unknown>;
export declare function originalHash(payload: unknown): string;
export declare function contentHash(payload: unknown, method?: string): string;
export declare function profileHash(payload: unknown, method?: string): string;
