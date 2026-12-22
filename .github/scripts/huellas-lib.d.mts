// Tipos para usar las reglas de huellas desde collector/scripts/auditar.ts.
export interface PublishedRow {
  club: string;
  sha: string;
  date: string;
  originalSha?: string;
}
export interface HashCsv {
  text: string;
  published: Map<string, PublishedRow>;
}
export interface Capture {
  match_id: string;
  club_id: number | string;
  sha256_original: string;
  sha256_contenido_v1: string;
  sha256_contenido_v2: string;
  sha256_perfil: string;
}
export interface ReconciledMatch {
  match_id: string;
  sha256_original_publicada: string;
  estado: 'explicada' | 'no-resuelta';
  causa: string;
  sha256_contenido_al_conciliar: string;
}
export interface ContentException {
  match_id: string;
  estado: ReconciledMatch['estado'];
  causa: string;
  sha256_contenido_v1_publicada: string;
  sha256_contenido_v1_al_conciliar: string;
  sha256_contenido_v2_al_conciliar: string;
}
type ReconciliationRegistry = { partidos?: ReconciledMatch[] } | null | undefined;
type RpcResponse = { ok: boolean; status: number; json(): Promise<unknown> };

export declare const HEADER_ORIGINAL: string;
export declare const HEADER_CONTENT: string;
export type Rpc = (name: string, params: { p_despues: string | null; p_limite: number }) => RpcResponse | Promise<RpcResponse>;
export declare const RPC_CAPTURES: 'raw_match_capture_hashes_v2_page';
export declare const MATCHES_PER_PAGE: number;
export declare const CONTENT_V2_FILE: string;
export declare const NAME_NOTICE: string;
export declare const PROFILE_NOTICE: string;
export declare function contentFile(method?: string): string;
export declare function profileFile(method?: string): string;
export declare function parseCsv(text: string | null | undefined, header: string, options?: { history?: boolean; required?: boolean }): HashCsv;
export declare function readCaptures(rpc: Rpc): Promise<Map<string, Capture>>;
export declare function parseReconciliation(record: ReconciliationRegistry): Map<string, ReconciledMatch>;
export declare function parseContentExceptions(record: unknown): Map<string, ContentException>;
export declare function listUnresolved(reconciliation: Map<string, ReconciledMatch>, exceptions: Map<string, ContentException>): string[];
export declare function compareHashes(args: {
  original: HashCsv;
  content: HashCsv;
  contentV2: HashCsv;
  profile: HashCsv;
  captures: Map<string, Capture>;
  date: string;
  reconciliation: Map<string, ReconciledMatch>;
  exceptions: Map<string, ContentException>;
  bootstrapV2?: boolean;
}): {
  newOriginal: string[];
  newContent: string[];
  newContentV2: string[];
  newProfile: string[];
  notices: string[];
  failures: string[];
  missingLines: string[];
};
export declare function run(args: {
  readFile(name: string): string | null | undefined | Promise<string | null | undefined>;
  writeFiles(files: ReadonlyMap<string, string>): void | Promise<void>;
  rpc: Rpc;
  reconciliation?: ReconciliationRegistry;
  contentExceptions: unknown;
  bootstrapV2?: boolean;
  date: string;
}): Promise<{ exitCode: number; notices: string[]; unresolved: string[]; failures: string[]; summary: string[] }>;
