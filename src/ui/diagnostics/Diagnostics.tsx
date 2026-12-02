import { For } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import type { KeyPress, SystemInfo } from '../../platform/types';
import styles from './Diagnostics.module.css';
import type { FrameStats } from '../selector/ChannelSelector';
import { median } from './median';

/** From navigation start: when the first Channel started tuning, and when its first frame showed. */
export interface OpeningTimes {
  tuneStartMs: number;
  totalMs: number;
}

/** The Lista in use and where it came from: the saved copy, the network, or the saved copy refreshed. */
export interface ListaSummary {
  /** The Lista activa, as its name and URL (its `id`). */
  id: string;
  name: string;
  channels: Channel[];
  origin: 'saved' | 'network' | 'refreshed';
  /** How long parsing the Lista took, in ms. */
  parseMs: number | null;
  /** The longest frame while the Lista loaded and parsed, in ms; null until the load settles. */
  worstFrameMs: number | null;
}

interface Props {
  info: SystemInfo;
  lastKey: KeyPress | null;
  /** Null while the Lista is still loading (Ver TV may already be tuning the last Channel). */
  lista: ListaSummary | null;
  /** Launch count, or null when the platform cannot persist. Undefined while loading. */
  launches: number | null | undefined;
  /** Navigation start to first interactive frame; null until measured. */
  startupMs: number | null;
  /** Opening to the first frame of the first Channel; null until it plays. */
  opening: OpeningTimes | null;
  /** Tuning to first frame of the latest Zappings, oldest first. */
  zapSamples: number[];
  /** Frame rate over the last 10 s the Selector de canales was open; null until it opens. */
  selectorFrames: FrameStats | null;
}

const PLATFORM_LABELS: Record<SystemInfo['platform'], string> = {
  web: 'Web',
  tizen: 'Tizen (Samsung)',
};

export function Diagnostics(props: Props) {
  const rows = (): Array<{ label: string; value: string; long?: boolean }> => {
    const { info } = props;
    return [
      { label: 'Versión', value: __APP_VERSION__ },
      { label: 'Plataforma', value: PLATFORM_LABELS[info.platform] },
      { label: 'Chromium', value: info.chromium ?? 'No detectado' },
      { label: 'Tizen', value: info.tizen ?? '—' },
      { label: 'Modelo', value: info.model ?? '—' },
      { label: 'Firmware', value: info.firmware ?? '—' },
      {
        label: 'Resolución',
        value: `${info.viewport.width}×${info.viewport.height} @${info.viewport.pixelRatio}x`,
      },
      { label: `Lista de ${props.lista?.name ?? 'Chile'}`, value: describeLista(props.lista) },
      { label: 'Carga de la Lista', value: describeLoad(props.lista) },
      { label: 'Arranque', value: props.startupMs === null ? '…' : `${props.startupMs} ms` },
      { label: 'Apertura → video', value: describeOpening(props.opening) },
      { label: 'Zapping', value: describeZapping(props.zapSamples) },
      {
        label: 'Selector',
        value: props.selectorFrames
          ? `${props.selectorFrames.fps} FPS · peor cuadro ${Math.round(props.selectorFrames.worstFrameMs)} ms (últimos 10 s)`
          : 'Ábrelo con OK y recórrelo para medir',
      },
      { label: 'Aperturas', value: describeLaunches(props.launches) },
      { label: 'Última tecla', value: describeKey(props.lastKey) },
      { label: 'User agent', value: info.userAgent, long: true },
    ];
  };

  return (
    <section class={styles.screen} aria-label="Diagnóstico">
      <div class={styles.panel}>
        <h1 class={styles.title}>Diagnóstico</h1>
        <table class={styles.table}>
          <tbody>
            <For each={rows()}>
              {(row) => (
                <tr>
                  <th scope="row">{row.label}</th>
                  <td class={row.long ? styles.long : undefined}>{row.value}</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function describeKey(press: KeyPress | null): string {
  if (!press) return 'Presiona una tecla del control';
  return `${press.key ?? 'Desconocida'} (${press.raw})`;
}

const ORIGINS: Record<ListaSummary['origin'], string> = {
  saved: 'copia guardada',
  network: 'descargada',
  refreshed: 'copia guardada, actualizada',
};

function describeLista(lista: ListaSummary | null): string {
  if (!lista) return 'Cargando…';
  const { channels, origin } = lista;
  const sources = channels.reduce((total, channel) => total + channel.sources.length, 0);
  return `${channels.length} Canales · ${sources} Fuentes · ${ORIGINS[origin]}`;
}

/** What loading cost the TV: parsing time, and the worst frame (over 100 ms is a visible freeze). */
function describeLoad(lista: ListaSummary | null): string {
  if (!lista) return 'Cargando…';
  const parse = lista.parseMs === null ? 'parseo …' : `parseo ${Math.round(lista.parseMs)} ms`;
  const worst = lista.worstFrameMs === null ? 'peor cuadro …' : `peor cuadro ${lista.worstFrameMs} ms`;
  return `${parse} · ${worst}`;
}

/** Splits the opening: the app's own work until it tunes, then the Player's until the first frame. */
function describeOpening(opening: OpeningTimes | null): string {
  if (!opening) return '…';
  return `${opening.totalMs} ms · sintoniza a los ${opening.tuneStartMs} ms + ${opening.totalMs - opening.tuneStartMs} ms de video`;
}

/** Tuning to first frame (H3): what the viewer waits for after each key. */
function describeZapping(samples: number[]): string {
  const last = samples[samples.length - 1];
  if (last === undefined) return 'Cambia de canal para medir';
  return `último ${last} ms · mediana de ${samples.length}: ${Math.round(median(samples) ?? 0)} ms`;
}

function describeLaunches(launches: number | null | undefined): string {
  if (launches === undefined) return '…';
  return launches === null ? 'Sin persistencia (IndexedDB no disponible)' : String(launches);
}
