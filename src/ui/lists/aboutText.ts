/** What Acerca de says, shared by the TV's Ajustes and the phone's. */
export const ABOUT_LINE = 'Verteles es un reproductor de IPTV; cada persona es responsable de las Listas que carga.';

/** "0.4.0" is shown as "v0.4.0"; "dev" stays as it is. */
export const shownVersion = (version: string) => (/^\d/.test(version) ? `v${version}` : version);
