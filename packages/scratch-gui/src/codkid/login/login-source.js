/**
 * Where the login screen gets its data (S-01). The screen only talks to this interface.
 * The app uses the Student API (api-login-source.js, chosen in configure-login.js); the sample
 * data is the fallback for a LoginGate rendered without a source.
 *
 * A login source has three async methods:
 *   listClasses()             → [{id, name}]
 *   listStudents(classId)     → [{id, firstName, displayColor}]
 *   login({classId, studentId, pictures})
 *       → {ok: true, token, expiresAt, student: {id, firstName, displayColor}}
 *       → {ok: false, code}  code: 'wrong_pictures' | 'locked' | any other API error code
 * Methods reject when the data cannot be reached (for example, no network). A list may reject with
 * an error that has a `code`, so the screen can say why ('not_found', 'rate_limited', 'no_school').
 */
import sampleLoginSource from './sample-login-source';

const REQUIRED_METHODS = ['listClasses', 'listStudents', 'login'];

let currentSource = sampleLoginSource;

const isLoginSource = source => !!source &&
    REQUIRED_METHODS.every(name => typeof source[name] === 'function');

const setLoginSource = source => {
    if (!isLoginSource(source)) {
        throw new Error(`A login source needs these methods: ${REQUIRED_METHODS.join(', ')}`);
    }
    currentSource = source;
};

const getLoginSource = () => currentSource;

/** Back to the sample data. For tests. */
const resetLoginSource = () => {
    currentSource = sampleLoginSource;
};

export {getLoginSource, isLoginSource, resetLoginSource, setLoginSource};
