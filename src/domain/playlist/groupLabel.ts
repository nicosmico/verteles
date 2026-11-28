// The Grupos Listas use most, as Alplox writes them, in Spanish.
const LABELS: Readonly<Record<string, string>> = {
  news: 'Noticias',
  general: 'General',
  music: 'Música',
  animation: 'Animación',
  religious: 'Religión',
  outdoor: 'Aire libre',
  legislative: 'Legislativo',
  entertainment: 'Entretención',
  culture: 'Cultura',
};

/** How a Grupo is shown: in Spanish when known, else as declared with a capital initial. */
export function groupLabel(group: string | null): string | null {
  const trimmed = group?.trim();
  if (!trimmed) return null;
  return LABELS[trimmed.toLowerCase()] ?? trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}
