/** A Channel of an imported Lista. See CONTEXT.md. */
export interface Channel {
  /** Identidad de canal: survives re-downloading the Lista (ADR-0009). */
  key: string;
  /** Número de canal: the `tvg-chno` of its Lista when it carries one (gaps allowed), else its 1-based position. */
  number: number;
  name: string;
  logo: string | null;
  /** Grupo as the Lista declares it, e.g. "news". */
  group: string | null;
  /** País code from the trailing tag of the name, e.g. "CL". */
  country: string | null;
  /** Fuentes: stream URLs, tried in order. */
  sources: string[];
  /** Set only on a Favorito: the Lista it comes from. A Channel of the Lista activa carries none. */
  listId?: string;
  /** Set only on a Favorito: that Lista's name, shown small under the Channel's. */
  listName?: string;
}
