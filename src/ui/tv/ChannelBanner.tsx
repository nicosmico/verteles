import { createSignal, Match, Show, Switch } from 'solid-js';
import type { TunerState } from '../../domain/playback/tuner';
import { groupLabel } from '../../domain/playlist/groupLabel';
import styles from './ChannelBanner.module.css';

interface Props {
  state: TunerState;
  visible: boolean;
}

/**
 * Banner de canal: what is on screen and in which state. Rendered from the
 * Tuner's state, so it changes in the same frame as the key that zapped.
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
      {/* Keyed: a new Channel starts with its own logo, not the last one's failure. */}
      <Show when={channel()} keyed>
        {(current) => <Logo url={current.logo} name={current.name} />}
      </Show>
      <div class={styles.text}>
        <Show when={groupLabel(channel().group)}>
          {(label) => (
            <p class={styles.group} data-testid="banner-group">
              {label()}
            </p>
          )}
        </Show>
        <h1 class={styles.name}>
          <span class={styles.number}>{channel().number}</span> <span class={styles.title}>{channel().name}</span>
        </h1>
        <Switch>
          <Match when={props.state.status === 'playing'}>
            <p class={styles.status}>
              <span class={styles.live} aria-hidden="true" />
              En vivo
            </p>
          </Match>
          <Match when={props.state.status === 'connecting'}>
            <p class={styles.status}>
              <span class={styles.connecting} aria-hidden="true" />
              {describeConnecting(props.state)}
            </p>
          </Match>
        </Switch>
      </div>
    </section>
  );
}

function describeConnecting({ channel, sourceIndex }: TunerState): string {
  const total = channel.sources.length;
  return total > 1 ? `Conectando… · Fuente ${sourceIndex + 1} de ${total}` : 'Conectando…';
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
