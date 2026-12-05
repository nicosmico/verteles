import { createEffect, createSignal, For, lazy, onCleanup, onMount, Show, type JSX, type ParentProps } from 'solid-js';
import type { Channel } from '../../domain/playlist/channel';
import { formatLabel, type ImageFormat } from '../../domain/picture/imageFormat';
import { MAX_PLAYLISTS, type Library, type SavedPlaylist } from '../../domain/playlist/library';
import { ABOUT_LINE, shownVersion } from '../lists/aboutText';
import { createAddFormModel, type FormView } from '../lists/addFormModel';
import { failureMessage, type ActivateOutcome, type AddOutcome } from '../lists/failureMessages';
import { CheckIcon, GlobeIcon, LinkIcon, RefreshIcon, TrashIcon, WarningIcon } from '../lists/icons';
import { deleteQuestion, refreshNotice, removedNotice, type Notice, type RefreshReport, type RemoveOutcome } from '../lists/listNotices';
import type { RefreshAll } from '../lists/SettingsViews';
import { consumeHeld } from '../input/rowHold';
import { VirtualList } from '../list/VirtualList';
import type { ChannelOption } from '../selector/selectorModel';
import { FormatIcon, HideIcon, LeftArrow, MoreIcon, Star } from '../tv/icons';
import styles from './PhoneSheets.module.css';

// Listas sugeridas por país (its country codes) load when the viewer opens it.
const PhoneCatalog = lazy(() => import('./PhoneCatalog').then((m) => ({ default: m.PhoneCatalog })));

/** What opened a sheet: the Listas (and Ajustes behind them), or the Opciones del canal of a long-pressed row. */
export type SheetRequest = { kind: 'lists' } | { kind: 'channel'; channel: Channel; options: ChannelOption[] };

interface Props {
  request: SheetRequest;
  library: Library;
  /** How many Favoritos a Lista takes with it when it is deleted. */
  favoritesOf(listId: string): number;
  isFavorite(channel: Channel): boolean;
  /** The Formato de imagen of a Channel, shown in its options. */
  formatOf(channel: Channel): ImageFormat;
  /** The Canales ocultos of the Lista activa. */
  hidden: Channel[];
  refresh: RefreshAll;
  version: string;
  platformLabel: string;
  onClose(): void;
  onActivate(id: string): Promise<ActivateOutcome>;
  /** Everything closed while a Lista was opening or being deleted: it must not switch afterwards. */
  onCancelActivate(): void;
  onAdd(url: string, name: string, signal: AbortSignal): Promise<AddOutcome>;
  onRefreshList(id: string): Promise<RefreshReport>;
  onRemove(id: string): Promise<RemoveOutcome>;
  onRefreshAll(): void;
  onShowChannel(channel: Channel): void;
  onChooseOption(option: ChannelOption, channel: Channel): void;
}

/** Whether Agregar por URL holds something typed: a tap outside or Esc must not throw it away. */
let typing = false;

/** Resolves once the history entry of a sheet that just closed is gone: the next sheet pushes its own after that. */
let settling: Promise<void> = Promise.resolve();

function takeBackEntry(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', done);
      resolve();
    };
    const timer = setTimeout(done, 2000);
    window.addEventListener('popstate', done);
    try {
      history.back();
    } catch {
      done();
    }
  });
}

/** A finger that drags the sheet down by more than this (canvas px) closes it. */
const CLOSE_DRAG = 130;

/**
 * The bottom sheets of a phone held upright (docs/design/fase-3/07b, 08): Opciones del canal, and the Listas with
 * Explorar listas, Agregar por URL, Actualizar, Eliminar and Ajustes. They close on a tap outside, a swipe down, Back (the browser's, or Esc)
 * and on choosing something. Forms are real inputs, so the phone's own keyboard opens.
 */
export default function PhoneSheets(props: Props) {
  return (
    <Sheet label={props.request.kind === 'lists' ? 'Mis Listas' : 'Opciones del canal'} onClose={props.onClose}>
      <Show when={props.request.kind === 'channel' && props.request} keyed>
        {(request) => request.kind === 'channel' && <ChannelOptions channel={request.channel} options={request.options} isFavorite={props.isFavorite(request.channel)} format={props.formatOf(request.channel)} onChoose={(option) => props.onChooseOption(option, request.channel)} />}
      </Show>
      <Show when={props.request.kind === 'lists'}>
        <Lists {...props} />
      </Show>
    </Sheet>
  );
}

/** The panel, its backdrop and the ways out: the grip is dragged down, the backdrop tapped, the browser's Back pressed. */
function Sheet(props: ParentProps<{ label: string; onClose(): void }>) {
  const [drag, setDrag] = createSignal<number | null>(null);
  const [keyboard, setKeyboard] = createSignal(0);
  let start: { id: number; y: number } | null = null;

  // Opened by a long press, the sheet appears under a finger that is still down: its lift is not a tap outside.
  // With something typed in a form a tap outside keeps the sheet too.
  const onBackdrop = () => {
    if (!consumeHeld() && !typing) props.onClose();
  };

  // The on-screen keyboard covers the bottom of the window without resizing it (iOS, and Android by default): what
  // the visual viewport lacks at the bottom is lifted off the sheet so the fields and buttons stay above it.
  onMount(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setKeyboard(Math.max(0, Math.round(window.innerHeight - viewport.height * viewport.scale - viewport.offsetTop)));
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    onCleanup(() => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    });
  });

  // Turning the phone redraws everything at another size: the sheet closes rather than stay half out of place.
  onMount(() => {
    const portrait = () => window.innerHeight > window.innerWidth;
    const was = portrait();
    const onResize = () => {
      if (portrait() !== was) props.onClose();
    };
    window.addEventListener('resize', onResize);
    onCleanup(() => window.removeEventListener('resize', onResize));
  });

  // The browser's Back (or the gesture) closes the sheet instead of leaving the page. The sheet adds a history entry
  // when it opens; if it closes some other way it takes that entry back, and a sheet opened meanwhile waits for it.
  onMount(() => {
    let state: 'waiting' | 'open' | 'popped' | 'gone' = 'waiting';
    const onPop = () => {
      state = 'popped';
      window.removeEventListener('popstate', onPop);
      props.onClose();
    };
    void settling.then(() => {
      if (state !== 'waiting') return;
      try {
        history.pushState({ verteles: 'sheet' }, '');
        state = 'open';
        window.addEventListener('popstate', onPop);
      } catch {
        state = 'gone';
      }
    });
    onCleanup(() => {
      window.removeEventListener('popstate', onPop);
      const owned = state === 'open' && (history.state as { verteles?: string } | null)?.verteles === 'sheet';
      state = 'gone';
      if (owned) settling = takeBackEntry();
    });
  });

  // Only coordinates: the stage is scaled, so a finger's pixels become canvas pixels through its width.
  const scale = () => 720 / window.innerWidth;
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') return;
    start = { id: event.pointerId, y: event.clientY };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    if (start?.id === event.pointerId) setDrag(Math.max(0, (event.clientY - start.y) * scale()));
  };
  const onUp = (event: PointerEvent) => {
    if (start?.id !== event.pointerId) return;
    const moved = drag() ?? 0;
    start = null;
    if (moved > CLOSE_DRAG) props.onClose();
    else setDrag(null);
  };

  return (
    <div class={styles.root} style={{ '--css-px': `${scale()}px`, ...(keyboard() > 0 ? { '--keyboard': `${keyboard() * scale()}px`, '--sheet-max': '100%' } : {}) }}>
      <div class={styles.backdrop} data-testid="sheet-backdrop" onClick={onBackdrop} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={props.label}
        class={styles.sheet}
        classList={{ [styles.dragging as string]: drag() !== null }}
        style={drag() === null ? undefined : { transform: `translateY(${drag()}px)` }}
      >
        <div class={styles.grip} data-testid="sheet-grip" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <span />
        </div>
        {props.children}
      </div>
    </div>
  );
}

function ChannelOptions(props: { channel: Channel; options: ChannelOption[]; isFavorite: boolean; format: ImageFormat; onChoose(option: ChannelOption): void }) {
  const label = (option: ChannelOption) =>
    option === 'hide' ? 'Ocultar canal' : option === 'format' ? `Formato de imagen: ${formatLabel(props.format)}` : props.isFavorite ? 'Quitar de Favoritos' : 'Agregar a Favoritos';
  return (
    <>
      <header class={styles.header}>
        <span>Canal {String(props.channel.number).padStart(3, '0')}</span>
        <span class={styles.headerName}>{props.channel.name}</span>
      </header>
      <div class={styles.items}>
        <For each={props.options}>
          {(option) => (
            <button type="button" class={styles.item} onClick={() => props.onChoose(option)}>
              {option === 'hide' ? <HideIcon /> : option === 'format' ? <FormatIcon /> : <Star filled={props.isFavorite} />}
              {label(option)}
            </button>
          )}
        </For>
      </div>
    </>
  );
}

type ListsStep = 'lists' | 'explore' | 'url' | 'confirm' | 'settings' | 'hidden' | 'about';

function Lists(props: Props) {
  const [step, setStep] = createSignal<ListsStep>('lists');
  const [options, setOptions] = createSignal<string | null>(null);
  const [confirming, setConfirming] = createSignal<string | null>(null);
  const [opening, setOpening] = createSignal<string | null>(null);
  const [working, setWorking] = createSignal<{ id: string; what: 'refresh' | 'remove' } | null>(null);
  const [notice, setNotice] = createSignal<Notice | null>(null);
  let alive = true;
  onCleanup(() => {
    alive = false;
    if (opening() || working()?.what === 'remove') props.onCancelActivate();
  });

  const busy = () => !!opening() || !!working();
  const listOf = (id: string | null) => props.library.playlists.find((p) => p.id === id);
  const activate = (id: string) => {
    if (busy()) return;
    // The Lista already active: nothing to switch.
    if (id === props.library.activeId) return props.onClose();
    setOpening(id);
    setNotice(null);
    void props.onActivate(id).then((outcome) => {
      if (!alive || opening() !== id || outcome === 'superseded') return;
      setOpening(null);
      if (outcome === 'opened') props.onClose();
      else setNotice({ tone: 'error', text: 'No se pudo abrir la lista' });
    });
  };
  const refresh = (id: string) => {
    const job = { id, what: 'refresh' as const };
    setOptions(null);
    setWorking(job);
    setNotice(null);
    void props.onRefreshList(id).then((result) => {
      if (!alive || working() !== job) return;
      setWorking(null);
      setNotice(refreshNotice(result));
    });
  };
  const remove = (id: string) => {
    const job = { id, what: 'remove' as const };
    const name = listOf(id)?.name ?? '';
    setStep('lists');
    setOptions(null);
    setConfirming(null);
    setWorking(job);
    setNotice(null);
    void props.onRemove(id).then((outcome) => {
      if (!alive || working() !== job) return;
      setWorking(null);
      if (outcome.ok) return setNotice(removedNotice(name, outcome));
      if (outcome.reason === 'superseded') return;
      setNotice({ tone: 'error', text: outcome.reason === 'open-failed' ? 'No se pudo abrir la lista que quedaría activa. No se eliminó nada.' : 'No se pudo eliminar la lista.' });
    });
  };

  const back = () => {
    setNotice(null);
    setStep(step() === 'hidden' || step() === 'about' ? 'settings' : 'lists');
  };

  return (
    <>
      <Show when={step() === 'lists'}>
        <header class={styles.header}>
          <span>Mis listas</span>
          <span class={styles.headerName}>
            {props.library.playlists.length} de {MAX_PLAYLISTS}
          </span>
        </header>
        <div class={styles.body}>
          <ul class={styles.lists} aria-label="Listas">
            <For each={props.library.playlists}>
              {(playlist) => (
                <ListRow
                  playlist={playlist}
                  active={playlist.id === props.library.activeId}
                  status={opening() === playlist.id ? 'Abriendo…' : working()?.id === playlist.id ? (working()?.what === 'refresh' ? 'Actualizando…' : 'Eliminando…') : null}
                  open={options() === playlist.id}
                  canDelete={props.library.playlists.length > 1}
                  busy={busy()}
                  onPick={() => activate(playlist.id)}
                  onToggle={() => setOptions(options() === playlist.id ? null : playlist.id)}
                  onRefresh={() => refresh(playlist.id)}
                  onRemove={() => {
                    setOptions(null);
                    setConfirming(playlist.id);
                    setStep('confirm');
                  }}
                />
              )}
            </For>
          </ul>
          <Show when={notice()}>
            {(text) => (
              <p class={text().tone === 'error' ? styles.problem : styles.ok} role={text().tone === 'error' ? 'alert' : 'status'}>
                {text().text}
              </p>
            )}
          </Show>
          <Show when={props.library.playlists.length < MAX_PLAYLISTS} fallback={<p class={styles.note}>Llegaste al máximo de {MAX_PLAYLISTS} listas.</p>}>
            <div class={styles.entries}>
              <button type="button" class={styles.entry} onClick={() => setStep('explore')} disabled={busy()}>
                <GlobeIcon />
                <span class={styles.entryText}>
                  <span class={styles.entryTitle}>Explorar listas</span>
                  <span class={styles.entrySub}>Elige un país y mira sus canales</span>
                </span>
              </button>
              <button type="button" class={styles.entry} onClick={() => setStep('url')} disabled={busy()}>
                <LinkIcon />
                <span class={styles.entryText}>
                  <span class={styles.entryTitle}>Agregar por URL</span>
                  <span class={styles.entrySub}>Si tienes el enlace de una lista</span>
                </span>
              </button>
            </div>
          </Show>
          <button type="button" class={styles.settings} onClick={() => setStep('settings')}>
            Ajustes
            <span aria-hidden="true">▸</span>
          </button>
        </div>
      </Show>

      <Show when={step() === 'confirm' && listOf(confirming())}>
        {(list) => {
          const question = () => deleteQuestion(list().name, props.favoritesOf(list().id));
          return (
            <div role="alertdialog" aria-label="Eliminar lista" class={styles.confirm}>
              <h2 class={styles.confirmTitle}>{question().title}</h2>
              <Show when={question().detail}>{(detail) => <p class={styles.confirmDetail}>{detail()}</p>}</Show>
              <div class={styles.buttons}>
                <button type="button" class={`${styles.choice} ${styles.danger}`} onClick={() => remove(list().id)}>
                  Eliminar
                </button>
                <button type="button" class={styles.choice} onClick={() => setStep('lists')}>
                  Cancelar
                </button>
              </div>
            </div>
          );
        }}
      </Show>

      <Show when={step() === 'explore'}>
        <PhoneCatalog
          addedUrls={props.library.playlists.map((p) => p.url)}
          addedNames={props.library.playlists.map((p) => p.name)}
          onAdd={props.onAdd}
          onDone={props.onClose}
          onBack={back}
        />
      </Show>

      <Show when={step() === 'url'}>
        <AddForm onBack={back} onAdd={props.onAdd} onDone={props.onClose} />
      </Show>

      <Show when={step() === 'settings' || step() === 'hidden' || step() === 'about'}>
        <header class={styles.header}>
          <button type="button" class={styles.back} aria-label="Volver" onClick={back}>
            <LeftArrow />
          </button>
          <span>{step() === 'hidden' ? 'Canales ocultos' : step() === 'about' ? 'Acerca de' : 'Ajustes'}</span>
          <span class={styles.headerName}>{step() === 'hidden' ? (listOf(props.library.activeId)?.name ?? '') : shownVersion(props.version)}</span>
        </header>
        <Show when={step() === 'settings'}>
          <div class={styles.body}>
            <ul class={styles.lists} aria-label="Ajustes">
              <SettingRow title="Canales ocultos" sub={`Los que ocultaste en ${listOf(props.library.activeId)?.name ?? ''}`} value={`${props.hidden.length} ▸`} onPick={() => setStep('hidden')} />
              <SettingRow
                title="Actualizar listas ahora"
                sub={
                  props.refresh.running
                    ? `Actualizando ${props.refresh.running.done + 1} de ${props.refresh.running.total}…`
                    : `Descarga de nuevo ${props.library.playlists.length === 1 ? 'tu lista' : `las ${props.library.playlists.length} listas`}`
                }
                value={<RefreshIcon />}
                onPick={() => !props.refresh.running && props.onRefreshAll()}
              />
              <SettingRow title="Acerca de" sub={`Verteles · ${props.platformLabel}`} value={shownVersion(props.version)} onPick={() => setStep('about')} />
            </ul>
            <Show when={props.refresh.results.length > 0}>
              <ul class={styles.results} aria-label="Resultado de la actualización" role="status">
                <For each={props.refresh.results}>
                  {(result) => (
                    <li class={styles.result} data-tone={result.notice.tone}>
                      <span class={styles.resultName}>{result.name}</span>
                      <span>{result.notice.text}</span>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </div>
        </Show>
        <Show when={step() === 'hidden'}>
          <HiddenChannels channels={props.hidden} onShow={props.onShowChannel} />
        </Show>
        <Show when={step() === 'about'}>
          <div class={styles.body}>
            <h2 class={styles.aboutTitle}>Verteles</h2>
            <p class={styles.aboutMeta}>
              {shownVersion(props.version)} · {props.platformLabel}
            </p>
            <p class={styles.aboutLine}>{ABOUT_LINE}</p>
          </div>
        </Show>
      </Show>
    </>
  );
}

function ListRow(props: {
  playlist: SavedPlaylist;
  active: boolean;
  status: string | null;
  open: boolean;
  canDelete: boolean;
  busy: boolean;
  onPick(): void;
  onToggle(): void;
  onRefresh(): void;
  onRemove(): void;
}) {
  const count = () => (props.playlist.channels === undefined ? null : `${props.playlist.channels} ${props.playlist.channels === 1 ? 'canal' : 'canales'}`);
  return (
    <li class={styles.listItem} classList={{ [styles.current as string]: props.active }}>
      <div class={styles.listRow}>
        <button type="button" class={styles.listMain} aria-current={props.active} onClick={() => props.onPick()}>
          <span class={styles.check}>
            <Show when={props.active}>
              <CheckIcon />
            </Show>
          </span>
          <span class={styles.listText}>
            <span class={styles.listName}>{props.playlist.name}</span>
            <span class={styles.listMeta}>
              <Show when={props.status} fallback={[props.active ? 'Activa' : null, count()].filter(Boolean).join(' · ')}>
                {(text) => text()}
              </Show>
            </span>
          </span>
        </button>
        <button
          type="button"
          class={styles.more}
          aria-label={`Opciones de ${props.playlist.name}`}
          aria-expanded={props.open}
          disabled={props.busy}
          onClick={() => props.onToggle()}
        >
          <MoreIcon />
        </button>
      </div>
      <Show when={props.open}>
        <div role="group" aria-label={`Opciones de ${props.playlist.name}`} class={styles.options}>
          <button type="button" class={styles.option} onClick={() => props.onRefresh()}>
            <RefreshIcon />
            Actualizar
          </button>
          <button type="button" class={`${styles.option} ${styles.dangerText}`} disabled={!props.canDelete} onClick={() => props.onRemove()}>
            <TrashIcon />
            Eliminar
          </button>
          <Show when={!props.canDelete}>
            <p class={styles.reason}>No se puede eliminar la última lista</p>
          </Show>
        </div>
      </Show>
    </li>
  );
}

function SettingRow(props: { title: string; sub: string; value: JSX.Element; onPick(): void }) {
  return (
    <li>
      <button type="button" class={styles.setting} onClick={() => props.onPick()}>
        <span class={styles.listText}>
          <span class={styles.settingTitle}>{props.title}</span>
          <span class={styles.listMeta}>{props.sub}</span>
        </span>
        <span class={styles.settingValue}>{props.value}</span>
      </button>
    </li>
  );
}

const HIDDEN_ROW = 100;
const HIDDEN_ROWS = 7;

function HiddenChannels(props: { channels: Channel[]; onShow(channel: Channel): void }) {
  return (
    <div class={styles.body}>
      <Show
        when={props.channels.length > 0}
        fallback={
          <div class={styles.empty}>
            <p class={styles.emptyTitle}>No tienes canales ocultos</p>
            <p class={styles.emptyHelp}>Para ocultar uno, mantén pulsado un canal y elige Ocultar canal.</p>
          </div>
        }
      >
        {/* A Lista can have many: only the visible rows are drawn. */}
        <div class={styles.hiddenList}>
          <VirtualList
            label="Canales ocultos"
            items={props.channels}
            first={0}
            focused={-1}
            rowHeight={HIDDEN_ROW}
            visibleRows={HIDDEN_ROWS + 1}
            native
            fill
            onRowTap={(index) => props.channels[index] && props.onShow(props.channels[index])}
            renderRow={(channel) => (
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
  );
}

function AddForm(props: { onBack(): void; onAdd(url: string, name: string, signal: AbortSignal): Promise<AddOutcome>; onDone(): void }) {
  // OK in a field goes on to the next one: a phone's keyboard has its own Ir.
  const form = createAddFormModel({ enterAdvances: true });
  const [view, setView] = createSignal<FormView>(form.view());
  const refresh = () => setView(form.view());
  let url!: HTMLInputElement;
  let name!: HTMLInputElement;
  let adding: AbortController | null = null;
  onMount(() => url.focus());
  // With text in the fields, a tap outside or Esc keeps the sheet (Cancelar still closes it). Esc is caught before
  // the keys of the screen see it.
  const keepTyped = (event: KeyboardEvent) => {
    if (typing && event.key === 'Escape') event.stopImmediatePropagation();
  };
  window.addEventListener('keydown', keepTyped, true);
  onCleanup(() => {
    adding?.abort();
    typing = false;
    window.removeEventListener('keydown', keepTyped, true);
  });
  createEffect(() => (typing = view().url.trim() !== '' || view().name.trim() !== ''));

  const submit = async () => {
    if (view().busy) return;
    const { url: address, name: title } = view();
    form.start();
    refresh();
    const controller = new AbortController();
    adding = controller;
    const outcome = await props.onAdd(address, title, controller.signal);
    if (adding !== controller) return;
    adding = null;
    if (outcome.ok) return props.onDone();
    form.fail(failureMessage(outcome.reason));
    refresh();
  };
  const cancel = () => {
    adding?.abort();
    adding = null;
    props.onBack();
  };
  // Enter on a phone's keyboard moves from the URL to the name, and sends from the name.
  const onEnter = (next: () => void) => (event: KeyboardEvent) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    next();
  };

  createEffect(() => {
    // A failed download puts the cursor back on the URL, where the fix is.
    if (view().error) url.focus();
  });

  return (
    <>
      <header class={styles.header}>
        <button type="button" class={styles.back} aria-label="Volver" onClick={cancel}>
          <LeftArrow />
        </button>
        <span>Agregar por URL</span>
      </header>
      <div class={styles.form}>
        <label class={styles.label} for="sheet-url">
          URL
        </label>
        <input
          ref={url}
          id="sheet-url"
          class={styles.input}
          classList={{ [styles.invalid as string]: view().error?.field === 'url' }}
          type="url"
          inputmode="url"
          autocomplete="off"
          autocapitalize="none"
          spellcheck={false}
          enterkeyhint="next"
          placeholder="https://…/lista.m3u"
          value={view().url}
          onInput={(event) => {
            form.setUrl(event.currentTarget.value);
            refresh();
          }}
          onKeyDown={onEnter(() => name.focus())}
        />
        <label class={styles.label} for="sheet-name">
          Nombre <span class={styles.labelNote}>· tomado de la URL, puedes editarlo</span>
        </label>
        <input
          ref={name}
          id="sheet-name"
          class={styles.input}
          type="text"
          autocomplete="off"
          spellcheck={false}
          maxLength={40}
          enterkeyhint="done"
          value={view().name}
          onInput={(event) => {
            form.setName(event.currentTarget.value);
            refresh();
          }}
          onKeyDown={onEnter(() => void submit())}
        />
        <Show when={view().error}>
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
        <div class={styles.buttons}>
          <button type="button" class={`${styles.choice} ${styles.primary}`} aria-disabled={view().busy} onClick={() => void submit()}>
            {view().busy ? 'Descargando…' : 'Agregar'}
          </button>
          <button type="button" class={styles.choice} onClick={cancel}>
            Cancelar
          </button>
        </div>
      </div>
    </>
  );
}
