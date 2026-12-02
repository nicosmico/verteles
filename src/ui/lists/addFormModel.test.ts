import { describe, expect, it } from 'vitest';
import { createAddFormModel } from './addFormModel';

const open = (options: { enterAdvances?: boolean } = {}) => createAddFormModel({ enterAdvances: options.enterAdvances ?? true });

describe('Agregar lista: the form', () => {
  it('opens with focus on the URL field, empty', () => {
    expect(open().view()).toMatchObject({ focus: 'url', url: '', name: '', busy: false, error: null });
  });

  it('proposes the name from the URL while it is typed, and the viewer can edit it', () => {
    const form = open();
    form.setUrl('https://tv.example.com/deportes.m3u');
    expect(form.view().name).toBe('Deportes');
    form.setName('Mis deportes');
    form.setUrl('https://tv.example.com/futbol.m3u');
    expect(form.view().name).toBe('Mis deportes');
  });

  it('an emptied name stays empty while it is edited (the proposal is used when saving)', () => {
    const form = open();
    form.setUrl('https://tv.example.com/deportes.m3u');
    form.setName('');
    expect(form.view().name).toBe('');
    form.setUrl('https://tv.example.com/futbol.m3u');
    expect(form.view().name).toBe('');
  });

  describe('moving focus', () => {
    it('Down goes URL → Nombre → Agregar; Right and Left switch between Agregar and Cancelar; Up goes back to Nombre', () => {
      const form = open();
      form.press('Down');
      expect(form.view().focus).toBe('name');
      form.press('Down');
      expect(form.view().focus).toBe('add');
      form.press('Right');
      expect(form.view().focus).toBe('cancel');
      form.press('Left');
      expect(form.view().focus).toBe('add');
      form.press('Right');
      form.press('Up');
      expect(form.view().focus).toBe('name');
      form.press('Up');
      expect(form.view().focus).toBe('url');
      expect(form.press('Up')).toBe('none');
    });
  });

  describe('keys', () => {
    it('Back cancels from anywhere', () => {
      const form = open();
      form.press('Down');
      expect(form.press('Back')).toBe('cancel');
    });

    it('OK on Cancelar cancels; OK on Agregar submits', () => {
      const form = open();
      form.press('Down');
      form.press('Down');
      expect(form.press('Ok')).toBe('submit');
      form.press('Right');
      expect(form.press('Ok')).toBe('cancel');
    });

    it('OK in a field is the field’s own on a TV (it opens the TV’s keyboard)', () => {
      const form = open({ enterAdvances: false });
      expect(form.press('Ok')).toBe('none');
      expect(form.view().focus).toBe('url');
      form.press('Down');
      expect(form.press('Ok')).toBe('none');
    });

    it('with a keyboard, Enter in the URL goes on to Nombre and in Nombre submits', () => {
      const form = open({ enterAdvances: true });
      expect(form.press('Ok')).toBe('none');
      expect(form.view().focus).toBe('name');
      expect(form.press('Ok')).toBe('submit');
    });
  });

  describe('downloading', () => {
    it('shows busy, refuses a second submit, and Cancelar still works', () => {
      const form = open();
      form.press('Down');
      form.press('Down');
      form.start();
      expect(form.view().busy).toBe(true);
      expect(form.press('Ok')).toBe('none');
      form.press('Right');
      expect(form.press('Ok')).toBe('cancel');
    });

    it('a failure shows its message, frees the form and puts focus on Agregar to try again', () => {
      const form = open();
      form.start();
      form.fail({ title: 'No se pudo descargar la lista', detail: 'Revisa la dirección.', field: 'url' });
      expect(form.view()).toMatchObject({ busy: false, focus: 'add', error: { title: 'No se pudo descargar la lista', field: 'url' } });
    });

    it('typing clears the error', () => {
      const form = open();
      form.fail({ title: 'x', detail: 'y', field: 'url' });
      form.setUrl('https://a.com/x.m3u');
      expect(form.view().error).toBeNull();
    });
  });

  describe('Listas sugeridas por país', () => {
    it('is one step above the URL: Up reaches it, Down goes back to the URL, OK opens the catalog', () => {
      const form = open({ enterAdvances: false });

      form.press('Up');
      expect(form.view().focus).toBe('catalog');
      form.press('Up');
      expect(form.view().focus).toBe('catalog');
      expect(form.press('Ok')).toBe('catalog');
      form.press('Down');
      expect(form.view().focus).toBe('url');
    });

    it('Up from Nombre still goes to the URL', () => {
      const form = open();
      form.press('Down');
      form.press('Up');
      expect(form.view().focus).toBe('url');
    });
  });
});
