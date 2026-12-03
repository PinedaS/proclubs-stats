// Acceso a la API de EA a través de proclubs-sdk, detrás de una interfaz
// (MatchSource) para poder probar el colector sin red.
import { ProClubsClient, type ClubMatch } from 'proclubs-sdk';
import type { ExtraEndpoint, MatchType } from './domain.ts';

export interface FoundClub {
  clubId: string;
  name: string;
}

export interface MatchSource {
  findClubByName(name: string): Promise<FoundClub>;
  listMatches(clubId: string, type: MatchType): Promise<ClubMatch[]>;
  /** members/stats tal cual: { members: [...] }. */
  getMemberStats(clubId: string): Promise<unknown>;
  /** clubs/overallStats y la fila del club en el ranking de la temporada (sirve para el nuestro y para rivales). */
  getClubOverview(clubId: string, clubName: string): Promise<{ overall: unknown; season: unknown }>;
  /** Fila del club en el ranking, sin consultar overallStats. */
  getClubSeason(clubId: string, clubName: string): Promise<unknown>;
  /** JSON tal cual de clubs/info, club/playoffAchievements o members/career/stats. */
  getExtra(clubId: string, endpoint: ExtraEndpoint): Promise<unknown>;
}

/** skillRating de una respuesta de clubs/overallStats, o null si EA no lo da. */
export function skillRatingOf(overall: unknown): number | null {
  const value = Number((overall as { skillRating?: unknown } | null)?.skillRating);
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** División actual (número de EA) de una fila del ranking de la temporada, o null. */
export function divisionOf(season: unknown): number | null {
  const value = Number((season as { currentDivision?: unknown } | null)?.currentDivision);
  return Number.isInteger(value) && value >= 1 && value <= 20 ? value : null;
}

export class ClubNotFoundError extends Error {
  override name = 'ClubNotFoundError';
}

// EA devuelve como máximo 10 partidos por tipo, aunque se pidan más.
const EA_MAX_MATCHES = 10;

export class EaMatchSource implements MatchSource {
  readonly #client: ProClubsClient;
  readonly #platform: 'common-gen5' | 'nx';

  constructor(platform: 'common-gen5' | 'nx') {
    this.#platform = platform;
    // Reintentos acotados del SDK (429/502/503/504 y red). Sin bucle propio encima.
    this.#client = new ProClubsClient({ platform, maxAttempts: 3, timeoutMs: 20_000 });
  }

  async findClubByName(name: string): Promise<FoundClub> {
    const results = await this.#client.clubs.search({ name, platform: this.#platform });
    // La búsqueda de EA es parcial ("Aston Huila" también trae "Aston Huila FC"):
    // se exige coincidencia exacta, sin distinguir mayúsculas.
    const wanted = name.trim().toLowerCase();
    const exact = results.filter((c) => c.clubName?.trim().toLowerCase() === wanted);
    if (exact.length !== 1) {
      const found = results.map((c) => `${c.clubName} (${c.clubId})`).join(', ') || 'ninguno';
      throw new ClubNotFoundError(
        `Se esperaba 1 club llamado exactamente "${name}" y hubo ${exact.length}. Resultados: ${found}`,
      );
    }
    const club = exact[0]!;
    return { clubId: String(club.clubId), name: club.clubName ?? name };
  }

  listMatches(clubId: string, type: MatchType): Promise<ClubMatch[]> {
    return this.#client.matches.list({ clubId, type, limit: EA_MAX_MATCHES, platform: this.#platform });
  }

  getMemberStats(clubId: string): Promise<unknown> {
    return this.#client.members.stats({ clubId, platform: this.#platform });
  }

  async getClubOverview(clubId: string, clubName: string): Promise<{ overall: unknown; season: unknown }> {
    const overall = await this.#client.clubs.overallStats({ clubId, platform: this.#platform });
    return { overall, season: await this.getClubSeason(clubId, clubName) };
  }

  async getClubSeason(clubId: string, clubName: string): Promise<unknown> {
    const ranking = await this.#client.rankings.searchCurrentSeason({ name: clubName, platform: this.#platform });
    // La búsqueda es parcial: se elige la fila con nuestro clubId exacto.
    return ranking.find((r) => String(r.clubId) === String(clubId)) ?? null;
  }

  getExtra(clubId: string, endpoint: ExtraEndpoint): Promise<unknown> {
    const args = { clubId, platform: this.#platform };
    switch (endpoint) {
      case 'clubs/info': return this.#client.clubs.get(args);
      case 'club/playoffAchievements': return this.#client.clubs.playoffAchievements(args);
      case 'members/career/stats': return this.#client.members.careerStats(args);
    }
  }
}
