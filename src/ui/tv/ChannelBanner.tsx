import { createSignal, Match, Show, Switch } from 'solid-js';
import type { TunerState } from '../../domain/playback/tuner';
import { groupLabel } from '../../domain/playlist/groupLabel';
import styles from './ChannelBanner.module.css';

interface Props {
  state: TunerState;
  visible: boolean;
  /** The Lista activa is Favoritos: the Número is the Channel's place among them. */
  favorites?: boolean;
}

/**
 * Banner de canal: what is on screen and in which state. Rendered from the
 * Tuner's state, so it changes in the same frame as the key that zapped.
 * A Panel: a strip of labels (Canal, Grupo, state) over the logo and the name.
 */
export function ChannelBanner(props: Props) {
  const channel = () => props.state.channel;
  const unavailable = () => props.state.status === 'unavailable';

  return (
    <section
      aria-label="Canal actual"
      class={styles.banner}
      classList={{ [styles.hidden as string]: !props.visible, [styles.dimmed as string]: unavailable() }}
    >
      <div class={styles.strip}>
        <span>
          Canal <span class={styles.stripNumber}>{String(channel().number).padStart(3, '0')}</span>
        </span>
        <Show when={groupLabel(channel().group)}>
          {(label) => (
            <span class={styles.group} data-testid="banner-group">
              {label()}
            </span>
          )}
        </Show>
        <Switch>
          <Match when={props.state.status === 'playing'}>
            <span class={styles.status}>
              <span class={styles.live} aria-hidden="true" />
              En vivo
            </span>
          </Match>
          <Match when={props.state.status === 'connecting'}>
            <span class={styles.status}>
              <span class={styles.connecting} aria-hidden="true" />
              Conectando…
            </span>
          </Match>
        </Switch>
      </div>
      <div class={styles.body}>
        {/* Keyed: a new Channel starts with its own logo, not the last one's failure. */}
        <Show when={channel()} keyed>
          {(current) => <Logo url={current.logo} name={current.name} />}
        </Show>
        <div class={styles.text}>
          <h1 class={styles.name}>
            <span class={styles.number}>
              {props.favorites ? '★ ' : ''}
              {channel().number}
            </span>{' '}
            <span class={styles.title}>{channel().name}</span>
          </h1>
          <Show when={props.state.status === 'connecting' && channel().sources.length > 1}>
            <p class={styles.detail}>
              Fuente {props.state.sourceIndex + 1} de {channel().sources.length}
            </p>
          </Show>
        </div>
      </div>
    </section>
  );
}

/** The first letter of the name: a leading digit would read as the Número de canal ("24 horas" → H). */
function initial(name: string): string {
  return (/\p{L}/u.exec(name)?.[0] ?? name.trim().charAt(0)).toUpperCase();
}

/** The Channel's logo, or its initial when it has none or it fails to load. */
function Logo(props: { url: string | null; name: string }) {
  const [failed, setFailed] = createSignal(false);
  return (
    <Show
      when={props.url && !failed()}
      fallback={
        <div class={styles.initial} aria-hidden="true">
          {initial(props.name)}
        </div>
      }
    >
      <div class={styles.logo}>
        <img src={props.url as string} width={128} height={128} decoding="async" alt="" onError={() => setFailed(true)} />
      </div>
    </Show>
  );
}
