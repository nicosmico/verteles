import { describe, expect, it } from 'vitest';
import type { Channel } from '../playlist/channel';
import { createSourceMemory } from './sourceMemory';
import { createTuner, nextSourceIndex, type PlayerEvent, type SourceFailure, type TunerState } from './tuner';

function channel(name: string, ...sources: string[]): Channel {
  return { key: name.toLowerCase(), number: 1, name, logo: null, group: null, country: 'CL', sources };
}

/** A player that records what it was asked to load and lets the test answer for it. */
function fakePlayer() {
  const loads: Array<{ url: string; emit: (event: PlayerEvent, failure?: SourceFailure) => void }> = [];
  return {
    loads,
    load(url: string, onEvent: (event: PlayerEvent, failure?: SourceFailure) => void) {
      loads.push({ url, emit: onEvent });
    },
    stop() {},
    get last() {
      const last = loads.at(-1);
      if (!last) throw new Error('nothing loaded');
      return last;
    },
  };
}

/** A manual clock: timers fire only when the test advances time. */
function fakeClock() {
  let now = 0;
  let timers: Array<{ at: number; run: () => void }> = [];
  return {
    now: () => now,
    setTimer(run: () => void, ms: number) {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
    advance(ms: number) {
      now += ms;
      const due = timers.filter((t) => t.at <= now);
      timers = timers.filter((t) => t.at > now);
      due.forEach((t) => t.run());
    },
  };
}

function setup() {
  const player = fakePlayer();
  const clock = fakeClock();
  const states: TunerState[] = [];
  const tuner = createTuner({ player, clock, sourceTimeoutMs: 8000, stallDelayMs: 500, onChange: (state) => states.push(state) });
  return { player, clock, tuner, states, current: () => states.at(-1) };
}

describe('tuner', () => {
  it('plays the first Source and reports how long the first frame took', () => {
    const { player, clock, tuner, current } = setup();

    tuner.tune(channel('TVN', 'https://a/tvn.m3u8', 'https://b/tvn.m3u8'));
    expect(player.last.url).toBe('https://a/tvn.m3u8');
    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 0 });

    clock.advance(1200);
    player.last.emit('playing');

    expect(current()).toMatchObject({ status: 'playing', sourceIndex: 0, firstFrameMs: 1200 });
  });

  it('falls back to the next Source when one fails or shows nothing before the timeout', () => {
    const { player, clock, tuner, current } = setup();
    tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8', 'https://c/mega.m3u8'));

    player.last.emit('error');
    expect(player.last.url).toBe('https://b/mega.m3u8');
    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 1 });

    clock.advance(8000);
    expect(player.last.url).toBe('https://c/mega.m3u8');

    clock.advance(500);
    player.last.emit('playing');
    expect(current()).toMatchObject({ status: 'playing', sourceIndex: 2, firstFrameMs: 8500 });
  });

  it('marks the Channel unavailable when every Source fails', () => {
    const { player, clock, tuner, current } = setup();
    tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8'));

    player.last.emit('error');
    clock.advance(8000);

    expect(player.loads).toHaveLength(2);
    expect(current()).toMatchObject({ status: 'unavailable' });
  });

  it('ignores late events and timeouts of a Channel left by zapping', () => {
    const { player, clock, tuner, current } = setup();
    tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8'));
    const megaLoad = player.last;

    clock.advance(3000);
    tuner.tune(channel('TVN', 'https://a/tvn.m3u8'));
    megaLoad.emit('playing');
    megaLoad.emit('error');

    expect(current()).toMatchObject({ channel: { name: 'TVN' }, status: 'connecting' });
    clock.advance(5000); // Mega's 8 s timeout would fire now.
    expect(player.loads.map((load) => load.url)).toEqual(['https://a/mega.m3u8', 'https://a/tvn.m3u8']);

    player.last.emit('playing');
    expect(current()).toMatchObject({ channel: { name: 'TVN' }, status: 'playing', firstFrameMs: 5000 });
  });

  describe('once playing', () => {
    const tuned = () => {
      const world = setup();
      world.tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8'));
      world.player.last.emit('playing');
      return world;
    };

    it('shows Cargando only after the stall lasts 500 ms, and goes back to playing when data returns', () => {
      const { player, clock, current } = tuned();

      player.last.emit('stalled');
      clock.advance(499);
      expect(current()).toMatchObject({ status: 'playing' });
      clock.advance(1);
      expect(current()).toMatchObject({ status: 'buffering' });

      player.last.emit('playing');
      expect(current()).toMatchObject({ status: 'playing', firstFrameMs: null });
    });

    it('never flashes Cargando for a stall shorter than 500 ms', () => {
      const { player, clock, states } = tuned();
      const before = states.length;

      player.last.emit('stalled');
      clock.advance(300);
      player.last.emit('playing');
      clock.advance(1000);

      expect(states).toHaveLength(before);
    });

    it('ignores a stall while still connecting: the Banner already says Conectando', () => {
      const { player, clock, tuner, current } = setup();
      tuner.tune(channel('Mega', 'https://a/mega.m3u8'));
      player.last.emit('stalled');
      clock.advance(2000);
      expect(current()).toMatchObject({ status: 'connecting' });
    });

    it('says Sin señal when playback breaks and retries the Sources from the first', () => {
      const { player, current } = tuned();

      player.last.emit('error');
      expect(current()).toMatchObject({ status: 'lost' });
      expect(player.last.url).toBe('https://a/mega.m3u8');

      player.last.emit('error');
      expect(current()).toMatchObject({ status: 'lost' });
      expect(player.last.url).toBe('https://b/mega.m3u8');

      player.last.emit('playing');
      expect(current()).toMatchObject({ status: 'playing', sourceIndex: 1, firstFrameMs: null });
    });

    it('ends as Canal no disponible when no Source answers after the signal is lost', () => {
      const { player, clock, current } = tuned();

      player.last.emit('error'); // Broke: a again.
      player.last.emit('error'); // b.
      player.last.emit('error');

      expect(current()).toMatchObject({ status: 'unavailable' });
      clock.advance(20_000);
      expect(player.loads).toHaveLength(3);
    });

    describe('a Source that plays and breaks again and again', () => {
      /** Plays the Channel, then breaks it; the first Source answers each time. */
      const flap = (world: ReturnType<typeof tuned>) => {
        world.player.last.emit('error'); // Broke: Sin señal, a again.
        world.player.last.emit('playing');
      };

      it('gives up after 3 recoveries within a minute: Canal no disponible', () => {
        const world = tuned();
        flap(world);
        world.clock.advance(10_000);
        flap(world);
        world.clock.advance(10_000);
        flap(world);
        world.clock.advance(10_000);
        const loads = world.player.loads.length;

        world.player.last.emit('error');

        expect(world.current()).toMatchObject({ status: 'unavailable' });
        expect(world.player.loads).toHaveLength(loads);
      });

      it('forgets recoveries once the Channel has played steadily for a minute', () => {
        const world = tuned();
        for (let i = 0; i < 5; i++) {
          flap(world);
          world.clock.advance(60_000);
        }
        world.player.last.emit('error');
        expect(world.current()).toMatchObject({ status: 'lost' });
      });

      it('starts counting again on a new tune, which is also what Reintentar does', () => {
        const world = tuned();
        flap(world);
        flap(world);
        flap(world);
        world.player.last.emit('error');
        expect(world.current()).toMatchObject({ status: 'unavailable' });

        world.tuner.tune(channel('Mega', 'https://a/mega.m3u8'));
        world.player.last.emit('playing');
        world.player.last.emit('error');
        expect(world.current()).toMatchObject({ status: 'lost' });
      });
    });

    it('does not show Cargando after the signal was lost or the Channel changed', () => {
      const { player, clock, tuner, current } = tuned();
      const first = player.last;

      first.emit('stalled');
      tuner.tune(channel('TVN', 'https://a/tvn.m3u8'));
      clock.advance(1000);

      expect(current()).toMatchObject({ channel: { name: 'TVN' }, status: 'connecting' });
      first.emit('stalled');
      first.emit('error');
      expect(player.loads).toHaveLength(2);
    });
  });

  describe('Channels the browser blocks', () => {
    it('is blockedByBrowser when every Source failed because the browser blocked it', () => {
      const { player, tuner, current } = setup();
      tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8'));

      player.last.emit('error', 'blocked');
      player.last.emit('error', 'blocked');

      expect(current()).toMatchObject({ status: 'unavailable', blockedByBrowser: true });
    });

    it('is not blockedByBrowser when any Source failed for another reason', () => {
      const { player, tuner, current } = setup();
      tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8'));

      player.last.emit('error', 'blocked');
      player.last.emit('error');

      expect(current()).toMatchObject({ status: 'unavailable', blockedByBrowser: false });
    });

    it('counts a Source that only timed out as another reason', () => {
      const { player, clock, tuner, current } = setup();
      tuner.tune(channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8'));

      player.last.emit('error', 'blocked');
      clock.advance(8000);

      expect(current()).toMatchObject({ status: 'unavailable', blockedByBrowser: false });
    });

    it('forgets the blocked Sources of an earlier tune', () => {
      const { player, tuner, current } = setup();
      tuner.tune(channel('Mega', 'https://a/mega.m3u8'));
      player.last.emit('error', 'blocked');
      tuner.tune(channel('Mega', 'https://a/mega.m3u8'));
      player.last.emit('error');

      expect(current()).toMatchObject({ status: 'unavailable', blockedByBrowser: false });
    });
  });
});

describe('tuner with a memory of Sources', () => {
  const MEGA = channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8', 'https://c/mega.m3u8');

  function setupWithMemory() {
    const player = fakePlayer();
    const clock = fakeClock();
    const states: TunerState[] = [];
    const saves: unknown[] = [];
    const memory = createSourceMemory({ save: (record) => saves.push(record) });
    const tuner = createTuner({
      player,
      clock,
      sourceTimeoutMs: 8000,
      memory,
      memoryRef: (tuned) => `lista\n${tuned.key}`,
      onChange: (state) => states.push(state),
    });
    return { player, clock, tuner, saves, current: () => states.at(-1) };
  }

  it('connects straight to the Source that played the time before', () => {
    const { player, tuner, current } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('error');
    player.last.emit('playing');
    expect(player.last.url).toBe('https://c/mega.m3u8');

    player.loads.length = 0;
    tuner.tune(MEGA);

    expect(player.loads.map((load) => load.url)).toEqual(['https://c/mega.m3u8']);
    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 0 });
  });

  it('forgets the remembered Source when it fails and goes on with the rest in the usual order', () => {
    const { player, tuner, current } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('error');
    player.last.emit('playing');

    player.loads.length = 0;
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('error');
    player.last.emit('playing');
    expect(player.loads.map((load) => load.url)).toEqual(['https://c/mega.m3u8', 'https://a/mega.m3u8', 'https://b/mega.m3u8']);
    expect(current()).toMatchObject({ status: 'playing' });

    // C was forgotten and B is the one that works now.
    player.loads.length = 0;
    tuner.tune(MEGA);
    expect(player.loads.map((load) => load.url)).toEqual(['https://b/mega.m3u8']);
  });

  it('forgets the remembered Source when it times out', () => {
    const { player, clock, tuner } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('error');
    player.last.emit('playing');

    tuner.tune(MEGA);
    clock.advance(8000);
    player.last.emit('playing');

    player.loads.length = 0;
    tuner.tune(MEGA);
    expect(player.loads.map((load) => load.url)).toEqual(['https://a/mega.m3u8']);
  });

  it('writes nothing while the same Source keeps playing', () => {
    const { player, tuner, saves } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('playing');
    expect(saves).toHaveLength(1);

    tuner.tune(MEGA);
    player.last.emit('playing');
    tuner.tune(MEGA);
    player.last.emit('playing');
    expect(saves).toHaveLength(1);
  });

  it('does not count a stall or a recovery of the remembered Source as a failure', () => {
    const { player, tuner, saves } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('playing');

    player.last.emit('stalled');
    player.last.emit('playing');
    expect(saves).toHaveLength(1);
  });
});

describe('tuner starting from a given Source (Probar otra fuente)', () => {
  const MEGA = channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8', 'https://c/mega.m3u8');
  const urls = (player: ReturnType<typeof fakePlayer>) => player.loads.map((load) => load.url);

  it('tries the given Source first and reports it', () => {
    const { player, tuner, current } = setup();
    tuner.tune(MEGA, { from: 1 });

    expect(urls(player)).toEqual(['https://b/mega.m3u8']);
    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 0, channelSourceIndex: 1 });

    player.last.emit('playing');
    expect(current()).toMatchObject({ status: 'playing', channelSourceIndex: 1 });
  });

  it('goes on with the following Sources and wraps around, so the one it left is tried last', () => {
    const { player, tuner, current } = setup();
    tuner.tune(MEGA, { from: 1 });

    player.last.emit('error');
    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 1, channelSourceIndex: 2 });
    player.last.emit('error');
    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 2, channelSourceIndex: 0 });
    player.last.emit('playing');

    expect(urls(player)).toEqual(['https://b/mega.m3u8', 'https://c/mega.m3u8', 'https://a/mega.m3u8']);
    expect(current()).toMatchObject({ status: 'playing', channelSourceIndex: 0 });
  });

  it('is Canal no disponible only when every Source failed, the one it started from included', () => {
    const { player, clock, tuner, current } = setup();
    tuner.tune(MEGA, { from: 2 });

    player.last.emit('error');
    clock.advance(8000);
    expect(current()).toMatchObject({ status: 'connecting', channelSourceIndex: 1 });
    player.last.emit('error');

    expect(urls(player)).toEqual(['https://c/mega.m3u8', 'https://a/mega.m3u8', 'https://b/mega.m3u8']);
    expect(current()).toMatchObject({ status: 'unavailable', channelSourceIndex: 1 });
  });

  it('starting from the first Source is the usual tune', () => {
    const { player, tuner } = setup();
    tuner.tune(MEGA, { from: 0 });
    player.last.emit('error');
    player.last.emit('error');

    expect(urls(player)).toEqual(['https://a/mega.m3u8', 'https://b/mega.m3u8', 'https://c/mega.m3u8']);
  });

  it("keeps `sourceIndex` as the position in the order tried and `channelSourceIndex` as the Channel's own, with no `from`", () => {
    const { player, tuner, current } = setup();
    tuner.tune(MEGA);
    player.last.emit('error');

    expect(current()).toMatchObject({ status: 'connecting', sourceIndex: 1, channelSourceIndex: 1 });
  });

  it('retries a broken Source from the one the viewer chose', () => {
    const { player, tuner, current } = setup();
    tuner.tune(MEGA, { from: 1 });
    player.last.emit('playing');
    player.last.emit('error');

    expect(current()).toMatchObject({ status: 'lost', channelSourceIndex: 1 });
    expect(player.last.url).toBe('https://b/mega.m3u8');
  });

  it('a Channel with one Source has nowhere else to go', () => {
    const { player, tuner, current } = setup();
    tuner.tune(channel('Radio', 'https://a/radio.m3u8'), { from: 0 });
    player.last.emit('error');

    expect(current()).toMatchObject({ status: 'unavailable' });
  });
});

describe('tuner starting from a given Source, with a memory of Sources', () => {
  const MEGA = channel('Mega', 'https://a/mega.m3u8', 'https://b/mega.m3u8', 'https://c/mega.m3u8');

  function setupWithMemory() {
    const player = fakePlayer();
    const clock = fakeClock();
    const states: TunerState[] = [];
    const memory = createSourceMemory({ save: () => {} });
    const tuner = createTuner({ player, clock, sourceTimeoutMs: 8000, memory, memoryRef: (tuned) => `lista\n${tuned.key}`, onChange: (state) => states.push(state) });
    return { player, tuner, current: () => states.at(-1) };
  }

  it('counts Sources the way the Lista does, whatever the memory says, and remembers the one that plays', () => {
    const { player, tuner, current } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('error');
    player.last.emit('error');
    player.last.emit('playing');
    expect(player.last.url).toBe('https://c/mega.m3u8');

    // C is remembered, so it would go first; the viewer asks for the one after it, which is A.
    player.loads.length = 0;
    tuner.tune(MEGA, { from: 0 });
    expect(player.last.url).toBe('https://a/mega.m3u8');
    expect(current()).toMatchObject({ status: 'connecting', channelSourceIndex: 0 });
    player.last.emit('playing');

    // A is the usual first Source: nothing to remember, the Channel opens on it.
    player.loads.length = 0;
    tuner.tune(MEGA);
    expect(player.loads.map((load) => load.url)).toEqual(['https://a/mega.m3u8']);
  });

  it('opens on the chosen Source the next time', () => {
    const { player, tuner } = setupWithMemory();
    tuner.tune(MEGA);
    player.last.emit('playing');

    tuner.tune(MEGA, { from: 1 });
    player.last.emit('playing');

    player.loads.length = 0;
    tuner.tune(MEGA);
    expect(player.loads.map((load) => load.url)).toEqual(['https://b/mega.m3u8']);
  });
});

describe('nextSourceIndex', () => {
  it('is the Source after the one playing, and from the last it goes back to the first', () => {
    expect(nextSourceIndex(0, 3)).toBe(1);
    expect(nextSourceIndex(1, 3)).toBe(2);
    expect(nextSourceIndex(2, 3)).toBe(0);
    expect(nextSourceIndex(0, 1)).toBe(0);
  });
});
