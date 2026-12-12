// Casos investigados a partir de los acumulados del club y de sus listas de rivales en EA.
const INCIDENTS = [
  {
    clubId: 2171706,
    opponentId: 2280325,
    opponent: 'David G',
    type: 'leagueMatch',
    from: '2026-12-10T12:06:00-05:00',
    to: '2026-12-10T12:45:00-05:00',
    goalsFor: 3,
    goalsAgainst: 2,
  },
  {
    clubId: 2171706,
    opponentId: 234407,
    opponent: 'HogRider Jr',
    type: 'leagueMatch',
    from: '2026-12-09T22:40:00-05:00',
    to: '2026-12-10T00:13:00-05:00',
    goalsFor: 7,
    goalsAgainst: 4,
  },
];

export function missingMatchIncidents(clubId) {
  return INCIDENTS.filter((incident) => incident.clubId === clubId);
}

/** @param {(typeof INCIDENTS)[number]} incident */
export function hasMatchingMatch(incident, matches) {
  const from = Date.parse(incident.from);
  const to = Date.parse(incident.to);
  return matches.some((match) => {
    const playedAt = Date.parse(match.played_at);
    return (
      match.match_type === incident.type &&
      match.opponent_club_id === incident.opponentId &&
      match.goals_for === incident.goalsFor &&
      match.goals_against === incident.goalsAgainst &&
      playedAt >= from &&
      playedAt < to
    );
  });
}
