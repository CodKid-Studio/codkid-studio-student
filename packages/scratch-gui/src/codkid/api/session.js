/**
 * CodKid student session: the token from `POST /student/login`.
 *
 * Kept in memory and in sessionStorage. sessionStorage is per tab: a reload keeps the student
 * signed in, closing the tab signs them out. Nothing is kept in localStorage, so the next child
 * on a shared iPad never gets the previous child's session.
 */

const STORAGE_KEY = 'codkid.session';

const safeStorage = storage => ({
    get: () => {
        try {
            return storage ? storage.getItem(STORAGE_KEY) : null;
        } catch (e) {
            return null;
        }
    },
    set: value => {
        try {
            if (storage) storage.setItem(STORAGE_KEY, value);
        } catch (e) {
            // Private mode or blocked storage: the session still lives in memory.
        }
    },
    remove: () => {
        try {
            if (storage) storage.removeItem(STORAGE_KEY);
        } catch (e) {
            // ignore, as above
        }
    }
});

const defaultStorage = () => {
    try {
        return typeof window === 'object' ? window.sessionStorage : null;
    } catch (e) {
        return null;
    }
};

/**
 * @typedef {object} SessionData
 * @property {string} token - bearer token
 * @property {string} expiresAt - ISO date-time
 * @property {{id: string, firstName: string, displayColor: string}} student - who is signed in
 * @property {string} classId - the class picked at login
 * @property {string} tenantCode - the school
 */

const isValidSession = (data, now) => !!data &&
    typeof data.token === 'string' && data.token.length > 0 &&
    !!data.student && typeof data.student.id === 'string' &&
    !(Date.parse(data.expiresAt) <= now);

/**
 * @param {object} [options] - for tests.
 * @param {Storage} [options.storage] - defaults to window.sessionStorage.
 * @param {function(): number} [options.now] - defaults to Date.now.
 * @returns {object} the session store.
 */
const createSession = (options = {}) => {
    const storage = safeStorage('storage' in options ? options.storage : defaultStorage());
    const now = options.now || (() => Date.now());
    let current = null;

    const load = () => {
        const raw = storage.get();
        if (!raw) return null;
        try {
            const data = JSON.parse(raw);
            return isValidSession(data, now()) ? data : null;
        } catch (e) {
            return null;
        }
    };
    current = load();
    if (!current) storage.remove();

    return {
        /** @returns {?SessionData} the session, or null when signed out or expired. */
        get: () => {
            if (current && !isValidSession(current, now())) current = null;
            return current;
        },
        /** @returns {?string} the token, or null. */
        getToken: function () {
            const session = this.get();
            return session ? session.token : null;
        },
        /** @param {SessionData} data - the new session. */
        set: data => {
            current = data;
            storage.set(JSON.stringify(data));
        },
        clear: () => {
            current = null;
            storage.remove();
        }
    };
};

export {STORAGE_KEY, createSession};
