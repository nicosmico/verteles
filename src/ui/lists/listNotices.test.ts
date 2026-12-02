import { describe, expect, it } from 'vitest';
import { deleteQuestion, refreshNotice } from './listNotices';

describe('Actualizar says what happened', () => {
  it('up to date, and updated', () => {
    expect(refreshNotice({ status: 'same' })).toEqual({ tone: 'ok', text: 'Ya está al día' });
    expect(refreshNotice({ status: 'updated', channels: 2 })).toEqual({ tone: 'ok', text: 'Lista actualizada · 2 canales' });
    expect(refreshNotice({ status: 'updated', channels: 1 })?.text).toBe('Lista actualizada · 1 canal');
  });

  it('a failure says the copy was kept, and never mentions CORS or networks', () => {
    const download = refreshNotice({ status: 'failed', reason: 'download' });
    expect(download?.tone).toBe('error');
    expect(download?.text).toContain('No se pudo actualizar');
    expect(download?.text).toContain('Se mantiene la copia anterior');
    expect(refreshNotice({ status: 'failed', reason: 'not-m3u' })?.text).toContain('no es una lista M3U');
    expect(refreshNotice({ status: 'failed', reason: 'too-large' })?.text).toContain('demasiado grande');
    // Nobody is waiting for a cancelled Actualizar: it says nothing.
    expect(refreshNotice({ status: 'failed', reason: 'cancelled' })).toBeNull();
    expect(download?.text).not.toMatch(/cors|red\b/i);
  });
});

describe('the Eliminar question', () => {
  it('says how many Favoritos go with the Lista, in the singular or the plural', () => {
    expect(deleteQuestion('Deportes', 3)).toEqual({ title: '¿Eliminar Deportes?', detail: 'Se quitarán 3 Favoritos de esta lista.' });
    expect(deleteQuestion('Deportes', 1).detail).toBe('Se quitará 1 Favorito de esta lista.');
  });

  it('leaves the Favoritos sentence out when there are none', () => {
    expect(deleteQuestion('Deportes', 0)).toEqual({ title: '¿Eliminar Deportes?', detail: null });
  });
});
