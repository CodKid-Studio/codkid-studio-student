/**
 * Where the login screen gets its data (S-01). The screen only talks to this interface, so the
 * sample data used now can be swapped for the HTTP API later (a separate issue) with
 * setLoginSource().
 *
 * A login source has three async methods:
 *   listClasses()             → [{id, name}]
 *   listStudents(classId)     → [{id, firstName, displayColor}]
 *   login({classId, studentId, pictures})
 *       → {ok: true, token, expiresAt, student: {id, firstName, displayColor}}
 *       → {ok: false, code}  code: 'wrong_pictures' | 'locked' | any other API error code
 * Methods reject (throw) only when the data cannot be reached (for example, no network).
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
