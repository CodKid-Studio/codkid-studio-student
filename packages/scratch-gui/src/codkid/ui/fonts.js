/**
 * Nunito (SIL Open Font License 1.1, see ./fonts/OFL.txt), bundled with the app: no font CDN.
 * Weights 600–900, Latin subset. Call installFonts() once at start.
 */
import nunito600 from './fonts/nunito-latin-600-normal.woff2?resource';
import nunito700 from './fonts/nunito-latin-700-normal.woff2?resource';
import nunito800 from './fonts/nunito-latin-800-normal.woff2?resource';
import nunito900 from './fonts/nunito-latin-900-normal.woff2?resource';

const FILES = {600: nunito600, 700: nunito700, 800: nunito800, 900: nunito900};

let installed = false;

const installFonts = () => {
    if (installed || typeof document !== 'object') return;
    installed = true;
    const css = Object.keys(FILES).map(weight => `@font-face {
    font-family: 'Nunito';
    font-style: normal;
    font-weight: ${weight};
    font-display: swap;
    src: url(${JSON.stringify(FILES[weight])}) format('woff2');
}`)
        .join('\n');
    const style = document.createElement('style');
    style.setAttribute('data-codkid', 'fonts');
    style.textContent = css;
    document.head.appendChild(style);
};

export {installFonts};
