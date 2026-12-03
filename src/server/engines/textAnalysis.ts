export interface SemanticCluster {
  triggers: string[];
  concepts: string[];
}

export const SEMANTIC_CONCEPT_CLUSTERS: SemanticCluster[] = [
  {
    triggers: ['storm', 'monsoon', 'downpour', 'wet', 'rainy', 'hujan', 'basah', 'badai'],
    concepts: ['waterproof', 'rainwear', '3l', 'shell', 'dwr', 'hydrostatic', 'aquaguard', 'weatherproof'],
  },
  {
    triggers: ['cold', 'winter', 'freezing', 'snow', 'alpine', 'summit', 'dingin', 'gunung'],
    concepts: ['merino', 'thermal', 'wool', 'alpine', 'boot', 'cushioned', 'layer'],
  },
  {
    triggers: ['office', 'work', 'transit', 'travel', 'flight', 'kerja', 'kantor', 'kuliah'],
    concepts: ['laptop', 'commuter', 'daypack', 'x-pac', 'sling', 'backpack', 'trouser'],
  },
  {
    triggers: ['ultralight', 'fastpacking', 'marathon', 'jogging', 'cardio', 'lari', 'ringan'],
    concepts: ['trail', 'vibram', 'anorak', 'packable', 'titanium', 'mesh', 'cordura'],
  },
  {
    triggers: ['camp', 'bivouac', 'tent', 'outdoor', 'coffee', 'hydration', 'kemah', 'minum'],
    concepts: ['titanium', 'flask', 'lantern', 'insulated', 'bottle', 'usb-c', 'warm-led'],
  },
  {
    triggers: ['photography', 'mirrorless', 'lens', 'studio', 'kamera', 'foto'],
    concepts: ['aperture', 'camera', 'sling', 'tripod', 'padded', 'lantern'],
  },
];

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\-\.]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 1);
}

/**
 * Bounded Damerau-Levenshtein edit distance for typo tolerance (e.g. "watrproof" -> "waterproof")
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  );
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + cost);
      }
    }
  }
  return dp[a.length][b.length];
}
