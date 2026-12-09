/** Release version stamped at build time by the release workflow, or "dev". */
declare const __APP_VERSION__: string;

/** False in the Tizen build, which has only its remote: code behind it is dropped from that bundle. */
declare const __POINTER_UI__: boolean;

/** True only in the web build, the installable app: false in Tizen, where the service worker is compiled out. */
declare const __PWA__: boolean;
