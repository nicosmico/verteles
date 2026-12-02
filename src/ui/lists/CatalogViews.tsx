import { Show } from 'solid-js';
import type { CatalogEntry } from '../../domain/playlist/countryCatalog';
import { KeyCap } from '../keycap/KeyCap';
import { VirtualList } from '../list/VirtualList';
import { UpDownArrows } from '../tv/icons';
import type { CatalogView } from './catalogModel';
import { BackButton, CloseButton } from './PanelButtons';
import styles from './Lists.module.css';

interface Props {
  entries: readonly CatalogEntry[];
  view: CatalogView;
  rowHeight: number;
  visibleRows: number;
  /** The country being downloaded, while it is. */
  adding: string | null;
  /** Why the last country could not be added. */
  problem: string | null;
  /** Pointer and touch only. */
  onPick?(index: number): void;
  onHover?(index: number): void;
  onWheelRows?(rows: number): void;
  /** ‹ one step back, ✕ closes everything. */
  onBack?(): void;
  onClose?(): void;
}

/** What the right side of a row says. */
export function rowTag(entry: CatalogEntry, adding: string | null): string {
  if (adding === entry.code) return 'Descargando…';
  if (entry.added) return 'Agregada';
  return entry.suggested ? 'Sugerida' : '';
}

/**
 * Listas sugeridas por país: the whole panel, one long virtualized column (about 250 rows) with the country in
 * Spanish and its code.
 */
export function Catalog(props: Props) {
  return (
    <nav aria-label="Listas sugeridas por país" class={styles.panel} classList={{ [styles.interactive as string]: !!props.onPick }}>
      <header class={styles.header}>
        <Show when={props.onBack}>{(back) => <BackButton onBack={back()} />}</Show>
        <span>Listas sugeridas por país</span>
        <Show when={props.onClose}>{(close) => <CloseButton onClose={close()} />}</Show>
      </header>
      <div class={styles.body}>
        <div class={styles.hiddenList}>
          <VirtualList
            label="Países"
            items={props.entries}
            first={props.view.first}
            focused={props.view.focused}
            rowHeight={props.rowHeight}
            visibleRows={props.visibleRows}
            onRowTap={props.onPick}
            onRowHover={props.onHover}
            onWheelRows={props.onWheelRows}
            renderRow={(entry: CatalogEntry) => (
              <div class={styles.catalogRow} data-added={entry.added}>
                <span class={styles.catalogCode}>{entry.code}</span>
                <span class={styles.catalogName}>{entry.name}</span>
                <span class={styles.catalogTag}>{rowTag(entry, props.adding)}</span>
              </div>
            )}
          />
        </div>
        <p class={styles.catalogMessage} role="alert">
          {props.problem}
        </p>
      </div>
      <footer class={styles.footer}>
        <span class={styles.hint}>
          <KeyCap>
            <UpDownArrows />
          </KeyCap>
          Recorrer
        </span>
        <span class={styles.hint}>
          <KeyCap>OK</KeyCap>
          Agregar
        </span>
        <span class={styles.hint}>
          <KeyCap>◀</KeyCap>
          Volver
        </span>
        <span class={styles.hint}>
          <KeyCap>Back</KeyCap>
          Cerrar todo
        </span>
      </footer>
    </nav>
  );
}
