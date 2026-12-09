import { Match, Show, Switch } from 'solid-js';
import { createChannelLogo } from '../list/channelLogo';
import type { TunerState } from '../../domain/playback/tuner';
import { groupLabel } from '../../domain/playlist/groupLabel';
import styles from './ChannelBanner.module.css';
import { Star } from './icons';
import { initial } from './initial';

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
        {/* The Número lives only here. With Favoritos as the Lista activa it is the place among them, and says so. */}
        <span class={styles.stripLabel}>
          <Show when={props.favorites} fallback="Canal">
            <span class={styles.stripStar}>
              <Star filled />
            </span>
            Favorito
          </Show>{' '}
          {/* Keyed, like the name and the logo: Safari on the iPhone sometimes kept painting the last Channel's text
              when only the text node changed, so each Channel gets new nodes. */}
          <Show when={channel()} keyed>
            {(current) => (
              <span class={styles.stripNumber} data-testid="banner-number">
                {String(current.number).padStart(props.favorites ? 2 : 3, '0')}
              </span>
            )}
          </Show>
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
              {channel().sources.length > 1
                ? `Conectando (${props.state.sourceIndex + 1}/${channel().sources.length})`
                : 'Conectando…'}
            </span>
          </Match>
          <Match when={props.state.status === 'buffering'}>
            <span class={styles.status}>
              <span class={styles.connecting} aria-hidden="true" />
              Cargando…
            </span>
          </Match>
          <Match when={props.state.status === 'lost'}>
            <span class={styles.status}>
              <span class={styles.connecting} aria-hidden="true" />
              Sin señal
            </span>
          </Match>
          <Match when={unavailable()}>
            <span class={styles.status}>No disponible</span>
          </Match>
        </Switch>
      </div>
      <div class={styles.body}>
        {/* Keyed: a new Channel starts with its own logo, not the last one's failure. */}
        <Show when={channel()} keyed>
          {(current) => <Logo url={current.logo} name={current.name} />}
        </Show>
        <Show when={channel()} keyed>
          {(current) => (
            <div class={styles.text}>
              <h1 class={styles.name}>{current.name}</h1>
            </div>
          )}
        </Show>
      </div>
    </section>
  );
}

/** The Channel's logo, or its initial when it has none or it fails to load. */
function Logo(props: { url: string | null; name: string }) {
  const logo = createChannelLogo(() => props.url);
  return (
    <Show
      when={logo.src()}
      fallback={
        <div class={styles.initial} aria-hidden="true">
          {initial(props.name)}
        </div>
      }
    >
      {(src) => (
        <div class={styles.logo}>
          <img src={src()} width={128} height={128} decoding="async" alt="" onError={logo.onError} />
        </div>
      )}
    </Show>
  );
}
