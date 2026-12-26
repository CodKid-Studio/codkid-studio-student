/**
 * Decides where the login data comes from, once, before the first render (S-01):
 * the Student API, or the sample data with `?login=sample` (developers, no API needed).
 */
import getApiBaseUrl from '../api/base-url';
import createStudentApi from '../api/student-api';
import createApiLoginSource from './api-login-source';
import {parseLoginLink, recallTenant, rememberTenant} from './login-link';
import sampleLoginSource from './sample-login-source';
import {getSession} from './session';

/**
 * @param {object} env - the browser's `window`, or a stand-in for tests
 * @returns {{api: ?object, source: object, card: ?{classId: string, studentId: string}}} the API client
 *   (null with the sample data), and the props for LoginGate
 */
const configureLogin = env => {
    const search = env.location.search;
    if (/[?&]login=sample(?:&|$)/.test(search)) return {api: null, source: sampleLoginSource, card: null};

    const link = parseLoginLink(search);
    let storage = null;
    try {
        storage = env.localStorage;
    } catch { /* blocked: login-link.js copes with null */ }
    if (link.tenant) rememberTenant(link.tenant, storage);
    const api = createStudentApi({
        baseUrl: getApiBaseUrl(process.env.CODKID_API_URL, env.location),
        fetch: (...args) => env.fetch(...args),
        getToken: () => (getSession() || {}).token
    });
    return {
        api,
        source: createApiLoginSource(api, link.tenant || recallTenant(storage)),
        card: link.card
    };
};

export default configureLogin;
