import { createEffect, For, Show } from 'solid-js';
import type { SavedPlaylist } from '../../domain/playlist/library';
import { MAX_PLAYLISTS } from '../../domain/playlist/library';
import { KeyCap } from '../keycap/KeyCap';
import { MoreIcon, UpDownArrows } from '../tv/icons';
import { BackButton, CloseButton } from './PanelButtons';
import type { FormFocus, FormView } from './addFormModel';
import { CheckIcon, GlobeIcon, KeyboardIcon, LinkIcon, RefreshIcon, TrashIcon, WarningIcon } from './icons';
import { deleteQuestion, type Notice } from './listNotices';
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
  /** A Lista being updated or deleted, and what the viewer is told once it ends. */
  working: { id: string; what: 'refresh' | 'remove' } | null;
  notice: Notice | null;
  /** How many Favoritos the Lista in the confirmation takes with it. */
  confirmFavorites: number;
  /** Pointer and touch only. */
  onPick?(index: number): void;
  onHover?(index: number): void;
  /** The ⋯ of a row opens the options of that Lista. */
  onOptions?(index: number): void;
  onCloseOptions?(): void;
  /** 0 Actualizar, 1 Eliminar. */
  onPickOption?(index: number): void;
  onPickConfirm?(answer: 'remove' | 'cancel'): void;
  /** ‹ one step back, ✕ closes everything. */
  onBack?(): void;
  onClose?(): void;
}

/** Mis Listas (docs/design/fase-3/02): the whole Selector panel, a column of Listas, Explorar listas and Agregar por URL. */
export function MyPlaylists(props: ListsProps) {
  const exploreAt = () => props.playlists.length;
  const urlAt = () => props.playlists.length + 1;
  // The confirmation takes over from the options.
  const options = () => (props.view.confirm ? null : props.view.options);
  const optionsAt = () => {
    const open = options();
    return open ? props.playlists.findIndex((p) => p.id === open.listId) : -1;
  };
  // Anchored to its row; the lowest rows open it upward, so it never covers the footer.
  const menuStyle = () => {
    const at = optionsAt();
    return at < 5 ? { top: `${at * 96}px` } : { bottom: `${(props.playlists.length - 1 - at) * 96}px` };
  };
  const confirmList = () => props.playlists.find((p) => p.id === props.view.confirm?.listId);
  const metaOf = (playlist: SavedPlaylist) => {
    if (props.opening === playlist.id) return 'Abriendo…';
    if (props.working?.id === playlist.id) return props.working.what === 'refresh' ? 'Actualizando…' : 'Eliminando…';
    return null;
  };
  // The footer hints for what the keys do now: the confirmation, the options of a Lista, or the Listas.
  const hints = (): ReadonlyArray<readonly [string, string]> => {
    if (props.view.confirm) return [['arrows', 'Elegir'], ['OK', 'Confirmar'], ['◀', 'Cancelar'], ['Back', 'Cerrar todo']];
    if (props.view.options) return [['arrows', 'Recorrer'], ['OK', 'Elegir'], ['◀', 'Cerrar'], ['Back', 'Cerrar todo']];
    return [
      ['arrows', 'Recorrer'],
      ['OK', 'Usar'],
      ...(props.view.focused < props.playlists.length ? ([['▶', 'Opciones']] as const) : []),
      ['◀', 'Volver'],
      ['Back', 'Cerrar todo'],
    ];
  };
  return (
    <nav aria-label="Mis Listas" class={styles.panel} classList={{ [styles.interactive as string]: !!props.onPick }}>
      <header class={styles.header} classList={{ [styles.dimmed as string]: !!props.view.confirm }}>
        <Show when={props.onBack}>{(back) => <BackButton onBack={back()} />}</Show>
        <span>Mis listas</span>
        <span class={styles.headerCount}>
          {props.playlists.length} de {MAX_PLAYLISTS}
        </span>
        <Show when={props.onClose}>{(close) => <CloseButton onClose={close()} />}</Show>
      </header>
      {/* A click outside the options closes them. */}
      <Show when={options() && props.onCloseOptions}>
        {(close) => <div class={styles.backdrop} data-testid="options-backdrop" onClick={() => close()()} />}
      </Show>

      <div class={styles.body} classList={{ [styles.dimmed as string]: !!props.view.confirm, [styles.withOptions as string]: !!options() }}>
        <div class={styles.list}>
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
                    <Show when={metaOf(playlist)} fallback={<Meta playlist={playlist} active={playlist.id === props.activeId} />}>
                      {(text) => text()}
                    </Show>
                  </span>
                  <Show when={props.onOptions}>
                    {(onOptions) => (
                      <button
                        type="button"
                        tabIndex={-1}
                        class={styles.more}
                        aria-label={`Opciones de ${playlist.name}`}
                        title="Opciones"
                        aria-haspopup="menu"
                        onClick={(event) => {
                          event.stopPropagation();
                          onOptions()(index());
                        }}
                      >
                        <MoreIcon />
                      </button>
                    )}
                  </Show>
                </li>
              )}
            </For>
          </ul>

          <Show when={options()}>
            {(menu) => (
              <div
                role="menu"
                aria-label={`Opciones de ${props.playlists[optionsAt()]?.name ?? ''}`}
                class={styles.menu}
                style={menuStyle()}
              >
                <p class={styles.menuTitle}>{props.playlists[optionsAt()]?.name}</p>
                <div role="menuitem" class={styles.menuItem} data-focused={menu().focused === 0} onClick={() => props.onPickOption?.(0)}>
                  <RefreshIcon />
                  Actualizar
                </div>
                <div
                  role="menuitem"
                  class={styles.menuItem}
                  data-focused={menu().focused === 1}
                  aria-disabled={!menu().canDelete}
                  onClick={() => props.onPickOption?.(1)}
                >
                  <TrashIcon />
                  Eliminar
                </div>
                <Show when={!menu().canDelete}>
                  <p class={styles.menuReason}>No se puede eliminar la última lista</p>
                </Show>
              </div>
            )}
          </Show>
        </div>

        <Show
          when={props.canAdd}
          fallback={<p class={styles.note}>Llegaste al máximo de {MAX_PLAYLISTS} listas.</p>}
        >
          <div class={styles.divider} />
          <div class={styles.entries}>
            <div
              role="option"
              aria-selected={props.view.focused === exploreAt()}
              class={styles.entry}
              onClick={() => props.onPick?.(exploreAt())}
              onMouseEnter={() => props.onHover?.(exploreAt())}
            >
              <GlobeIcon />
              <span class={styles.entryText}>
                <span class={styles.entryTitle}>Explorar listas</span>
                <span class={styles.entrySub}>Elige un país y mira sus canales</span>
              </span>
            </div>
            <div
              role="option"
              aria-selected={props.view.focused === urlAt()}
              class={styles.entry}
              onClick={() => props.onPick?.(urlAt())}
              onMouseEnter={() => props.onHover?.(urlAt())}
            >
              <LinkIcon />
              <span class={styles.entryText}>
                <span class={styles.entryTitle}>Agregar por URL</span>
                <span class={styles.entrySub}>Si tienes el enlace de una lista</span>
              </span>
            </div>
          </div>
        </Show>
        <Show when={props.problem}>
          <p class={styles.problem} role="alert">
            {props.problem}
          </p>
        </Show>
        <Show when={props.notice}>
          {(notice) => (
            <p class={notice().tone === 'error' ? styles.problem : styles.noticeOk} role={notice().tone === 'error' ? 'alert' : 'status'}>
              {notice().text}
            </p>
          )}
        </Show>
      </div>

      <Show when={props.view.confirm && confirmList()}>
        {(list) => {
          const question = () => deleteQuestion(list().name, props.confirmFavorites);
          return (
            <div role="alertdialog" aria-label="Eliminar lista" class={styles.confirm}>
              <header class={styles.confirmHeader}>
                <span>Eliminar lista</span>
                <span class={styles.confirmName}>{list().name}</span>
              </header>
              <div class={styles.confirmBody}>
                <h2 class={styles.confirmTitle}>{question().title}</h2>
                <Show when={question().detail}>{(detail) => <p class={styles.confirmDetail}>{detail()}</p>}</Show>
                <div class={styles.buttons}>
                  <div role="button" class={`${styles.choice} ${styles.danger}`} data-focused={props.view.confirm?.focused === 'remove'} onClick={() => props.onPickConfirm?.('remove')}>
                    Eliminar
                  </div>
                  <div role="button" class={styles.choice} data-focused={props.view.confirm?.focused === 'cancel'} onClick={() => props.onPickConfirm?.('cancel')}>
                    Cancelar
                  </div>
                </div>
              </div>
            </div>
          );
        }}
      </Show>

      <footer class={styles.footer}>
        <For each={hints()}>
          {([key, label]) => (
            <span class={styles.hint}>
              <KeyCap>{key === 'arrows' ? <UpDownArrows /> : key}</KeyCap>
              {label}
            </span>
          )}
        </For>
      </footer>
    </nav>
  );
}

function Meta(props: { playlist: SavedPlaylist; active: boolean }) {
  const count = () => (props.playlist.channels === undefined ? null : `${props.playlist.channels} ${props.playlist.channels === 1 ? 'canal' : 'canales'}`);
  return (
    <>
      <Show when={props.active}>
        <span class={styles.activeTag}>
          <span class={styles.active}>Activa</span>
          <Show when={count()}> · </Show>
        </span>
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
 * Agregar por URL (docs/design/fase-3/03, 04): the URL and the name, in real inputs so the TV's own keyboard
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
    <nav aria-label="Agregar por URL" class={styles.panel} classList={{ [styles.interactive as string]: true }}>
      <header class={styles.header}>
        <span>Agregar por URL</span>
      </header>

      <div class={styles.body}>
        <h2 class={styles.title}>Agregar por URL</h2>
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

export { Settings } from './SettingsViews';
