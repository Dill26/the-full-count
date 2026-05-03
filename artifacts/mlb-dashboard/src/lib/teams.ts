export interface MLBTeam {
  id: number;
  name: string;
  abbreviation: string;
}

export const MLB_TEAMS: MLBTeam[] = [
  { id: 109, name: "Arizona Diamondbacks", abbreviation: "ARI" },
  { id: 144, name: "Atlanta Braves", abbreviation: "ATL" },
  { id: 110, name: "Baltimore Orioles", abbreviation: "BAL" },
  { id: 111, name: "Boston Red Sox", abbreviation: "BOS" },
  { id: 112, name: "Chicago Cubs", abbreviation: "CHC" },
  { id: 145, name: "Chicago White Sox", abbreviation: "CWS" },
  { id: 113, name: "Cincinnati Reds", abbreviation: "CIN" },
  { id: 114, name: "Cleveland Guardians", abbreviation: "CLE" },
  { id: 115, name: "Colorado Rockies", abbreviation: "COL" },
  { id: 116, name: "Detroit Tigers", abbreviation: "DET" },
  { id: 117, name: "Houston Astros", abbreviation: "HOU" },
  { id: 118, name: "Kansas City Royals", abbreviation: "KC" },
  { id: 108, name: "Los Angeles Angels", abbreviation: "LAA" },
  { id: 119, name: "Los Angeles Dodgers", abbreviation: "LAD" },
  { id: 146, name: "Miami Marlins", abbreviation: "MIA" },
  { id: 158, name: "Milwaukee Brewers", abbreviation: "MIL" },
  { id: 142, name: "Minnesota Twins", abbreviation: "MIN" },
  { id: 121, name: "New York Mets", abbreviation: "NYM" },
  { id: 147, name: "New York Yankees", abbreviation: "NYY" },
  { id: 133, name: "Oakland Athletics", abbreviation: "OAK" },
  { id: 143, name: "Philadelphia Phillies", abbreviation: "PHI" },
  { id: 134, name: "Pittsburgh Pirates", abbreviation: "PIT" },
  { id: 135, name: "San Diego Padres", abbreviation: "SD" },
  { id: 137, name: "San Francisco Giants", abbreviation: "SF" },
  { id: 136, name: "Seattle Mariners", abbreviation: "SEA" },
  { id: 138, name: "St. Louis Cardinals", abbreviation: "STL" },
  { id: 139, name: "Tampa Bay Rays", abbreviation: "TB" },
  { id: 140, name: "Texas Rangers", abbreviation: "TEX" },
  { id: 141, name: "Toronto Blue Jays", abbreviation: "TOR" },
  { id: 120, name: "Washington Nationals", abbreviation: "WSH" },
];

// Division groupings by team ID
export const DIVISIONS: Record<string, number[]> = {
  "AL East":    [147, 111, 139, 110, 141],
  "AL Central": [114, 116, 118, 145, 142],
  "AL West":    [117, 133, 136, 108, 140],
  "NL East":    [121, 143, 144, 120, 146],
  "NL Central": [112, 138, 158, 134, 113],
  "NL West":    [119, 137, 135, 115, 109],
};

// Primary brand color for each team (used for division rival chart lines)
export const TEAM_COLORS: Record<number, string> = {
  147: "#003087", // Yankees
  111: "#BD3039", // Red Sox
  139: "#092C5C", // Rays
  110: "#DF4601", // Orioles
  141: "#134A8E", // Blue Jays
  114: "#00385D", // Guardians
  116: "#0C2340", // Tigers
  118: "#004687", // Royals
  145: "#27251F", // White Sox
  142: "#002B5C", // Twins
  117: "#002D62", // Astros
  133: "#003831", // Athletics
  136: "#0C2C56", // Mariners
  108: "#BA0021", // Angels
  140: "#003278", // Rangers
  121: "#002D72", // Mets
  143: "#E81828", // Phillies
  144: "#CE1141", // Braves
  120: "#14225A", // Nationals (navy — distinguishes from PHI/ATL red tones)
  146: "#00A3E0", // Marlins
  112: "#0E3386", // Cubs
  138: "#C41E3A", // Cardinals
  158: "#12284B", // Brewers
  134: "#FDB827", // Pirates
  113: "#C6011F", // Reds
  119: "#005A9C", // Dodgers
  137: "#FD5A1E", // Giants
  135: "#2F241D", // Padres
  115: "#333366", // Rockies
  109: "#A71930", // Diamondbacks
};

/** Returns the 4 rival team IDs in the same division as the given team. */
export function getDivisionRivals(teamId: number): number[] {
  for (const ids of Object.values(DIVISIONS)) {
    if (ids.includes(teamId)) return ids.filter((id) => id !== teamId);
  }
  return [];
}

/** Returns the division name for a given team ID, or null. */
export function getTeamDivision(teamId: number): string | null {
  for (const [div, ids] of Object.entries(DIVISIONS)) {
    if (ids.includes(teamId)) return div;
  }
  return null;
}
