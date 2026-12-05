/** Formato de imagen: how a Channel's video fills the screen. See CONTEXT.md. */
export type ImageFormat = 'original' | 'stretch' | 'zoom';

const ORDER: readonly ImageFormat[] = ['original', 'stretch', 'zoom'];
const LABELS: Readonly<Record<ImageFormat, string>> = { original: 'Original', stretch: 'Estirar', zoom: 'Zoom' };

/** Formats saved for one Lista: Identidad de canal → format. Original is never stored (it is the default). */
export type FormatMap = Readonly<Record<string, ImageFormat>>;

/** Storage key of the Formatos de imagen of a Lista: each Lista keeps its own. */
export const formatKey = (listId: string) => `format:${listId}`;

/** Original → Estirar → Zoom → Original. */
export const nextFormat = (format: ImageFormat): ImageFormat => ORDER[(ORDER.indexOf(format) + 1) % ORDER.length] as ImageFormat;

/** The name the viewer reads. */
export const formatLabel = (format: ImageFormat): string => LABELS[format];

/** Reads what was saved under `format:<id>`, keeping only valid entries. */
export function readFormats(stored: unknown): FormatMap {
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};
  const read: Record<string, ImageFormat> = {};
  for (const [key, value] of Object.entries(stored)) {
    if (value === 'stretch' || value === 'zoom') read[key] = value;
  }
  return read;
}

/** The format of a Channel (by its Identidad de canal): Original when the viewer chose none. */
export const formatOf = (formats: FormatMap | undefined, channelKey: string): ImageFormat => formats?.[channelKey] ?? 'original';

/** The map with a Channel's format set; Original removes the entry. */
export function withFormat(formats: FormatMap, channelKey: string, format: ImageFormat): FormatMap {
  const { [channelKey]: _dropped, ...rest } = formats;
  return format === 'original' ? rest : { ...rest, [channelKey]: format };
}
