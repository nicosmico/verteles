import { createEffect, For, Show } from 'solid-js';
import type { SavedPlaylist } from '../../domain/playlist/library';
import { MAX_PLAYLISTS } from '../../domain/playlist/library';
import { KeyCap } from '../keycap/KeyCap';
import { UpDownArrows } from '../tv/icons';
import type { FormFocus, FormView } from './addFormModel';
import { CheckIcon, KeyboardIcon, LeftArrow, PlusIcon, WarningIcon } from './icons';
import type { ListsView } from './listsModel';
import styles from './Lists.module.css';

interface ListsProps {
  playlists: readonly SavedPlaylist[];
  activeId: string;
  view: ListsView;
  canAdd: boolean;
  /** The Lista being opened, while it loads. */
  opening: string | null;
  /** Why the last Lista could not be opened. */
  problem: string | null;
  /** Pointer and touch only. */
  onPick?(index: number): void;
  onHover?(index: number): void;
}

/** Mis Listas (docs/design/fase-3/02): the whole Selector panel, a column of Listas and + Agregar lista. */
export function MyPlaylists(props: ListsProps) {
  const addAt = () => props.playlists.length;
  return (
    <nav aria-label="Mis Listas" class={styles.panel} classList={{ [styles.interactive as string]: !!props.onPick }}>
      <header class={styles.header}>
        <span>Mis listas</span>
        <span>
          {props.playlists.length} de {MAX_PLAYLISTS}
        </span>
      </header>

      <div class={styles.body}>
        <ul role="listbox" aria-label="Listas" class={styles.rows}>
          <For each={props.playlists}>
            {(playlist, index) => (
              <li
                role="option"
                aria-selected={props.view.focused === index()}
                class={styles.row}
                onClick={() => props.onPick?.(index())}
                onMouseEnter={() => props.onHover?.(index())}
              >
                <span class={styles.check}>
                  <Show when={playlist.id === props.activeId}>
                    <CheckIcon />
                  </Show>
                </span>
                <span class={styles.listName}>{playlist.name}</span>
                <span class={styles.meta}>
                  <Show when={props.opening === playlist.id} fallback={<Meta playlist={playlist} active={playlist.id === props.activeId} />}>
                    Abriendo…
                  </Show>
                </span>
              </li>
            )}
          </For>
        </ul>

        <Show
          when={props.canAdd}
          fallback={<p class={styles.note}>Llegaste al máximo de {MAX_PLAYLISTS} listas.</p>}
        >
          <div class={styles.divider} />
          <div
            role="option"
            aria-selected={props.view.focused === addAt()}
            class={styles.add}
            onClick={() => props.onPick?.(addAt())}
            onMouseEnter={() => props.onHover?.(addAt())}
          >
            <PlusIcon />
            Agregar lista
          </div>
        </Show>
        <Show when={props.problem}>
          <p class={styles.problem} role="alert">
            {props.problem}
          </p>
        </Show>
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
          Usar
        </span>
        <span class={styles.hint}>
          <KeyCap>
            <LeftArrow />
          </KeyCap>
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

function Meta(props: { playlist: SavedPlaylist; active: boolean }) {
  const count = () => (props.playlist.channels === undefined ? null : `${props.playlist.channels} canales`);
  return (
    <>
      <Show when={props.active}>
        <span class={styles.active}>Activa</span>
        <Show when={count()}> · </Show>
      </Show>
      {count()}
    </>
  );
}

interface AddProps {
  view: FormView;
  /** A TV shows where its own keyboard comes from; a computer's keyboard needs no explaining. */
  tvKeyboard: boolean;
  /** OK in a field goes on to the next one (a keyboard) instead of opening the TV's keyboard. */
  enterAdvances: boolean;
  onUrl(value: string): void;
  onName(value: string): void;
  /** The DOM focus moved here (a click or tap): the model follows. */
  onFocusField(field: FormFocus): void;
  onSubmit(): void;
  onCancel(): void;
}

/**
 * Agregar lista (docs/design/fase-3/03, 04): the URL and the name, in real inputs so the TV's own keyboard
 * opens. DOM focus follows the model's focus; no layout is read.
 */
export function AddPlaylist(props: AddProps) {
  let url!: HTMLInputElement;
  let name!: HTMLInputElement;
  let add!: HTMLButtonElement;
  let cancel!: HTMLButtonElement;
  createEffect(() => {
    const target = { url, name, add, cancel }[props.view.focus];
    if (document.activeElement !== target) target.focus({ preventScroll: true });
  });
  const inField = () => props.view.focus === 'url' || props.view.focus === 'name';
  const okHint = () => (!inField() ? 'Elegir' : props.enterAdvances ? 'Siguiente' : 'Editar');

  return (
    <nav aria-label="Agregar lista" class={styles.panel} classList={{ [styles.interactive as string]: true }}>
      <header class={styles.header}>
        <span>Agregar lista</span>
        <span>Paso 1 de 1</span>
      </header>

      <div class={styles.body}>
        <h2 class={styles.title}>Agregar lista</h2>
        <div class={styles.form}>
          <label class={styles.label} for="playlist-url">
            URL
          </label>
          <div class={styles.field} data-focused={props.view.focus === 'url'} data-error={props.view.error?.field === 'url'}>
            <input
              ref={url}
              id="playlist-url"
              class={styles.input}
              type="url"
              inputmode="url"
              autocomplete="off"
              autocapitalize="none"
              spellcheck={false}
              placeholder="https://…/lista.m3u"
              value={props.view.url}
              onInput={(event) => props.onUrl(event.currentTarget.value)}
              onFocus={() => props.onFocusField('url')}
            />
            <span class={styles.keyboard}>
              <KeyboardIcon />
            </span>
          </div>

          <label class={styles.label} for="playlist-name">
            Nombre <span class={styles.labelNote}>· tomado de la URL, puedes editarlo</span>
          </label>
          <div class={styles.field} data-focused={props.view.focus === 'name'} data-error={props.view.error?.field === 'name'}>
            <input
              ref={name}
              id="playlist-name"
              class={styles.input}
              type="text"
              autocomplete="off"
              spellcheck={false}
              maxLength={40}
              value={props.view.name}
              onInput={(event) => props.onName(event.currentTarget.value)}
              onFocus={() => props.onFocusField('name')}
            />
          </div>

          <Show when={props.view.error}>
            {(error) => (
              <div class={styles.error} role="alert">
                <WarningIcon />
                <div>
                  <p class={styles.errorTitle}>{error().title}</p>
                  <p class={styles.errorDetail}>{error().detail}</p>
                </div>
              </div>
            )}
          </Show>
          <Show when={!props.view.error && props.tvKeyboard}>
            <div class={styles.tip}>
              <KeyboardIcon />
              Al elegir un campo, el televisor abre su propio teclado en pantalla.
            </div>
          </Show>

          <div class={styles.buttons}>
            <button
              ref={add}
              type="button"
              class={`${styles.button} ${styles.primary}`}
              data-focused={props.view.focus === 'add'}
              aria-disabled={props.view.busy}
              onFocus={() => props.onFocusField('add')}
              onClick={() => props.onSubmit()}
            >
              {props.view.busy ? 'Descargando…' : 'Agregar'}
            </button>
            <button
              ref={cancel}
              type="button"
              class={styles.button}
              data-focused={props.view.focus === 'cancel'}
              onFocus={() => props.onFocusField('cancel')}
              onClick={() => props.onCancel()}
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>

      <footer class={styles.footer}>
        <span class={styles.hint}>
          <KeyCap>
            <UpDownArrows />
          </KeyCap>
          Campos
        </span>
        <span class={styles.hint}>
          <KeyCap>OK</KeyCap>
          {okHint()}
        </span>
        <span class={styles.hint}>
          <KeyCap>Back</KeyCap>
          Cancelar
        </span>
      </footer>
    </nav>
  );
}
