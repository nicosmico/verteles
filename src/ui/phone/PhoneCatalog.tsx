import { createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { buildCatalog, type CatalogEntry } from '../lists/catalog';
import { catalogProblem } from '../lists/catalogModel';
import type { AddOutcome } from '../lists/failureMessages';
import { rowTag } from '../lists/CatalogViews';
import { VirtualList } from '../list/VirtualList';
import { LeftArrow } from '../tv/icons';
import styles from './PhoneSheets.module.css';

const ROW = 100;
const ROWS = 7;

interface Props {
  /** The URLs of the Listas already saved. */
  addedUrls: readonly string[];
  /** The names of the Listas already saved. */
  addedNames: readonly string[];
  onAdd(url: string, name: string, signal: AbortSignal): Promise<AddOutcome>;
  /** A country was added: its Lista is active. */
  onDone(): void;
  /** ‹ one step back, to Agregar lista. */
  onBack(): void;
}

/** Listas sugeridas por país in the phone's sheet: the countries in a native, virtualized list. */
export function PhoneCatalog(props: Props) {
  const entries = createMemo(() => buildCatalog({ addedUrls: props.addedUrls, existingNames: props.addedNames, language: navigator.language }));
  const [adding, setAdding] = createSignal<string | null>(null);
  const [problem, setProblem] = createSignal<string | null>(null);
  let controller: AbortController | null = null;
  onCleanup(() => controller?.abort());

  const pick = async (entry: CatalogEntry | undefined) => {
    if (!entry || entry.added || adding()) return;
    const mine = new AbortController();
    controller = mine;
    setProblem(null);
    setAdding(entry.code);
    const outcome = await props.onAdd(entry.url, entry.saveName, mine.signal);
    if (controller !== mine) return;
    controller = null;
    setAdding(null);
    if (outcome.ok) return props.onDone();
    setProblem(catalogProblem(outcome.reason));
  };
  const back = () => {
    controller?.abort();
    controller = null;
    props.onBack();
  };

  return (
    <>
      <header class={styles.header}>
        <button type="button" class={styles.back} aria-label="Volver" onClick={back}>
          <LeftArrow />
        </button>
        <span>Listas sugeridas</span>
        <span class={styles.headerName}>{entries().length} países</span>
      </header>
      <div class={styles.body}>
        {/* Above the list, which gives up a little height, so it never covers a row. */}
        <Show when={problem()}>
          {(text) => (
            <p class={styles.problem} role="alert">
              {text()}
            </p>
          )}
        </Show>
        <div class={styles.hiddenList}>
          <VirtualList
            label="Países"
            items={entries()}
            first={0}
            focused={-1}
            rowHeight={ROW}
            visibleRows={ROWS + 1}
            native
            fill
            onRowTap={(index) => void pick(entries()[index])}
            renderRow={(entry: CatalogEntry) => (
              <div class={styles.hiddenRow} data-added={entry.added}>
                <span class={styles.hiddenNumber}>{entry.code}</span>
                <span class={styles.catalogName}>{entry.name}</span>
                <span class={styles.show}>{rowTag(entry, adding())}</span>
              </div>
            )}
          />
        </div>
      </div>
    </>
  );
}
