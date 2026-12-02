import { For, Show, type JSX } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { KeyCap } from '../keycap/KeyCap';
import { VirtualList } from '../list/VirtualList';
import { UpDownArrows } from '../tv/icons';
import { ABOUT_LINE, shownVersion } from './aboutText';
import { RefreshIcon } from './icons';
import { BackButton, CloseButton } from './PanelButtons';
import type { Notice } from './listNotices';
import type { SettingsView } from './settingsModel';
import styles from './Lists.module.css';

/** What Actualizar listas ahora is doing, and what it said about each Lista once it ended. */
export interface RefreshAll {
  /** Listas done of the total, while it runs. */
  running: { done: number; total: number } | null;
  results: { name: string; notice: Notice }[];
}

interface Props {
  view: SettingsView;
  /** The Lista activa: its hidden Channels are the ones Ajustes lists. */
  listName: string;
  listCount: number;
  refresh: RefreshAll;
  /** The release version, or "dev". */
  version: string;
  platformLabel: string;
  rowHeight: number;
  visibleRows: number;
  /** Pointer and touch only. */
  onPickEntry?(index: number): void;
  onHoverEntry?(index: number): void;
  onPickHidden?(index: number): void;
  onHoverHidden?(index: number): void;
  onWheelHidden?(rows: number): void;
  /** ‹ one step back, ✕ closes everything. */
  onBack?(): void;
  onClose?(): void;
}

function Hint(props: { keys: JSX.Element; children: JSX.Element }) {
  return (
    <span class={styles.hint}>
      <KeyCap>{props.keys}</KeyCap>
      {props.children}
    </span>
  );
}

/**
 * Ajustes (docs/design/fase-3/06): the whole Selector panel. A menu (Canales ocultos, Actualizar listas ahora,
 * Acerca de) and the view of each; the footer always says Back closes everything.
 */
export function Settings(props: Props) {
  const screen = () => props.view.screen;
  const title = () => (screen() === 'hidden' ? 'Canales ocultos' : screen() === 'about' ? 'Acerca de' : 'Ajustes');
  return (
    <nav aria-label="Ajustes" class={styles.panel} classList={{ [styles.interactive as string]: !!props.onPickEntry }}>
      <header class={styles.header}>
        <Show when={props.onBack}>{(back) => <BackButton onBack={back()} />}</Show>
        <span>{title()}</span>
        <span class={styles.headerCount}>{screen() === 'hidden' ? props.listName : shownVersion(props.version)}</span>
        <Show when={props.onClose}>{(close) => <CloseButton onClose={close()} />}</Show>
      </header>

      <Show when={screen() === 'menu'}>
        <div class={styles.body}>
          <ul role="listbox" aria-label="Ajustes" class={styles.rows}>
            <SettingsRow
              focused={props.view.focused === 0}
              title="Canales ocultos"
              sub={`Los que ocultaste en ${props.listName}`}
              value={`${props.view.hidden.length} ▸`}
              onPick={() => props.onPickEntry?.(0)}
              onHover={() => props.onHoverEntry?.(0)}
            />
            <SettingsRow
              focused={props.view.focused === 1}
              title="Actualizar listas ahora"
              sub={
                props.refresh.running
                  ? `Actualizando ${props.refresh.running.done + 1} de ${props.refresh.running.total}…`
                  : `Descarga de nuevo ${props.listCount === 1 ? 'tu lista' : `las ${props.listCount} listas`}`
              }
              value={<RefreshIcon />}
              onPick={() => props.onPickEntry?.(1)}
              onHover={() => props.onHoverEntry?.(1)}
            />
            <SettingsRow
              focused={props.view.focused === 2}
              title="Acerca de"
              sub={`Verteles · ${props.platformLabel}`}
              value={shownVersion(props.version)}
              onPick={() => props.onPickEntry?.(2)}
              onHover={() => props.onHoverEntry?.(2)}
            />
          </ul>
          <Show when={props.refresh.results.length > 0}>
            <ul class={styles.results} aria-label="Resultado de la actualización" role="status">
              <For each={props.refresh.results}>
                {(result) => (
                  <li class={styles.result} data-tone={result.notice.tone}>
                    <span class={styles.resultName}>{result.name}</span>
                    <span class={styles.resultText}>{result.notice.text}</span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      </Show>

      <Show when={screen() === 'hidden'}>
        <div class={styles.body}>
          <Show
            when={props.view.hidden.length > 0}
            fallback={
              <div class={styles.emptyState}>
                <p class={styles.emptyTitle}>No tienes canales ocultos</p>
                <p class={styles.emptyHelp}>Para ocultar uno, pulsa ▶ sobre un canal en el Selector y elige Ocultar canal.</p>
              </div>
            }
          >
            <div class={styles.hiddenList}>
              <VirtualList
                label="Canales ocultos"
                items={props.view.hidden}
                first={props.view.first}
                focused={props.view.focused}
                rowHeight={props.rowHeight}
                visibleRows={props.visibleRows}
                onRowTap={props.onPickHidden}
                onRowHover={props.onHoverHidden}
                onWheelRows={props.onWheelHidden}
                renderRow={(channel: Channel) => (
                  <div class={styles.hiddenRow}>
                    <span class={styles.hiddenNumber}>{String(channel.number).padStart(3, '0')}</span>
                    <span class={styles.hiddenName}>{channel.name}</span>
                    <span class={styles.show}>Mostrar</span>
                  </div>
                )}
              />
            </div>
          </Show>
        </div>
      </Show>

      <Show when={screen() === 'about'}>
        <div class={styles.body}>
          <h2 class={styles.title}>Verteles</h2>
          <p class={styles.aboutMeta}>
            {shownVersion(props.version)} · {props.platformLabel}
          </p>
          <p class={styles.aboutLine}>{ABOUT_LINE}</p>
        </div>
      </Show>

      <footer class={styles.footer}>
        <Show when={screen() === 'menu' || (screen() === 'hidden' && props.view.hidden.length > 0)}>
          <Hint keys={<UpDownArrows />}>Recorrer</Hint>
          <Hint keys="OK">{screen() === 'hidden' ? 'Mostrar' : 'Abrir'}</Hint>
        </Show>
        <Hint keys="◀">Volver</Hint>
        <Hint keys="Back">Cerrar todo</Hint>
      </footer>
    </nav>
  );
}

function SettingsRow(props: { focused: boolean; title: string; sub: string; value: JSX.Element; onPick(): void; onHover(): void }) {
  return (
    <li role="option" aria-selected={props.focused} class={styles.setting} onClick={() => props.onPick()} onMouseEnter={() => props.onHover()}>
      <span class={styles.settingText}>
        <span class={styles.settingTitle}>{props.title}</span>
        <span class={styles.settingSub}>{props.sub}</span>
      </span>
      <span class={styles.settingValue}>{props.value}</span>
    </li>
  );
}
