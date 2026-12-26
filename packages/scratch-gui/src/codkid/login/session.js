/**
 * The logged-in student's session (S-01), kept in memory. Later API calls (lesson, auto-save)
 * read the token from here. Nothing is written to browser storage.
 */
let session = null;

const listeners = new Set();

const getSession = () => session;

const setSession = next => {
    session = next ? {token: next.token, expiresAt: next.expiresAt, student: {...next.student}} : null;
    listeners.forEach(listener => listener(session));
};

const clearSession = () => setSession(null);

const subscribeSession = listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

/**
 * Whether the login screen comes first. Two ways to skip it:
 *   - `?login=off` in the URL (developers);
 *   - a WebDriver-controlled browser, so the upstream integration tests (selenium against
 *     build/index.html) still reach the editor. `?login=on` shows it there too, and
 *     so does `?login=sample` (sample data, see configure-login.js).
 * @param {{search: string, webdriver: boolean}} env - location.search and navigator.webdriver
 * @returns {boolean} true to show the login screen
 */
const shouldShowLogin = ({search = '', webdriver = false} = {}) => {
    const match = /[?&]login=(on|off|sample)(?:&|$)/.exec(search);
    if (match) return match[1] !== 'off';
    return !webdriver;
};

export {clearSession, getSession, setSession, shouldShowLogin, subscribeSession};
