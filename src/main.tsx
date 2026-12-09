import { render } from 'solid-js/web';
import { platform } from '@platform';
import { App } from './ui/App';
import './ui/styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// Safari on iPhone only turns a tap into a click on an element that listens for clicks itself or through an
// ancestor. Solid listens on the document, which Safari doesn't count, so a tap on a Channel row or a sheet's
// backdrop did nothing. A listener on the root makes every element of the app tappable.
root.addEventListener('click', () => {});

render(() => <App />, root);
// The web registers its service worker; for Tizen `__PWA__` is false and this line is not even compiled.
if (__PWA__) platform.launched?.();
