/**
 * CodKid student API client. Matches docs/contracts/student-api.yaml (v1.0.0); types are in
 * ./contract.js. This is the only module that talks HTTP to the platform.
 *
 * Error handling lives here, in one place:
 * - Every failure becomes an ApiError (./errors.js). A request that does not reach the server
 *   is code "offline", status 0.
 * - A 401 on a call that needs the student token calls `onUnauthorized` (the app goes back to
 *   the login screen). On login, 401 means `wrong_pictures` and does not call it.
 */
import {ApiError, errorFromResponse, offlineError} from './errors';

/**
 * @typedef {object} ApiClientOptions
 * @property {string} baseUrl - e.g. "http://localhost:3000" (no trailing slash needed).
 * @property {function(string, object): Promise} [fetchImpl] - defaults to window.fetch.
 * @property {function(): ?string} [getToken] - the current session token.
 * @property {function(ApiError)} [onUnauthorized] - called on 401 for token calls.
 */

const trimSlash = url => url.replace(/\/+$/, '');

const readJson = response => {
    if (response.status === 204) return Promise.resolve(null);
    return response.json().catch(() => null);
};

/**
 * @param {ApiClientOptions} options - see above.
 * @returns {object} the client.
 */
const createApiClient = options => {
    const baseUrl = trimSlash(options.baseUrl || '');
    const fetchImpl = options.fetchImpl || ((url, init) => window.fetch(url, init));
    const getToken = options.getToken || (() => null);
    const onUnauthorized = options.onUnauthorized || (() => {});

    const send = (url, init) => Promise.resolve()
        .then(() => fetchImpl(url, init))
        .catch(error => {
            throw offlineError(error);
        });

    /**
     * @param {string} method - HTTP method.
     * @param {string} path - path under the base URL.
     * @param {{json: *, body: *, auth: boolean}} [opts] - body and whether to send the token.
     * @returns {Promise.<*>} the parsed JSON body.
     */
    const request = (method, path, opts = {}) => {
        const headers = {Accept: 'application/json'};
        let body;
        if (typeof opts.json !== 'undefined') {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(opts.json);
        } else if (typeof opts.body !== 'undefined') {
            body = opts.body; // FormData: the browser sets the multipart Content-Type
        }
        if (opts.auth) {
            const token = getToken();
            if (!token) {
                const error = new ApiError(401, 'unauthorized', 'Not signed in');
                onUnauthorized(error);
                return Promise.reject(error);
            }
            headers.Authorization = `Bearer ${token}`;
        }
        return send(`${baseUrl}${path}`, {method, headers, body}).then(response => readJson(response)
            .then(data => {
                if (response.ok) return data;
                const error = errorFromResponse(response.status, data);
                if (opts.auth && response.status === 401) onUnauthorized(error);
                throw error;
            }));
    };

    return {
        /**
         * Login step 1.
         * @param {string} tenantCode - school code.
         * @returns {Promise.<Array.<ClassSummary>>} classes, by name.
         */
        listClasses: tenantCode => request('GET',
            `/student/tenants/${encodeURIComponent(tenantCode)}/classes`)
            .then(data => data.classes),

        /**
         * Login step 2.
         * @param {string} classId - class uuid.
         * @returns {Promise.<Array.<StudentSummary>>} students, by first name.
         */
        listStudents: classId => request('GET',
            `/student/classes/${encodeURIComponent(classId)}/students`)
            .then(data => data.students),

        /**
         * Login step 3. Rejects with code `wrong_pictures` (401) or `locked` (423).
         * @param {{classId: string, studentId: string, pictures: Array.<string>}} params - the key.
         * @returns {Promise.<LoginResult>} the session.
         */
        login: ({classId, studentId, pictures}) => request('POST', '/student/login', {
            json: {classId, studentId, pictures}
        }),

        /**
         * The lesson started in the student's class. Rejects with code `no_lesson` (404).
         * @returns {Promise.<LessonBundle>} the lesson bundle.
         */
        getLesson: () => request('GET', '/student/lesson', {auth: true}),

        /**
         * Auto-save (S-07).
         * @param {{project: Blob, thumbnail: ?Blob}} params - the .sb3 and an optional PNG.
         * @returns {Promise.<SaveResult>} the new save.
         */
        saveCurrentProject: ({project, thumbnail}) => {
            const form = new FormData();
            form.append('project', project, 'project.sb3');
            if (thumbnail) form.append('thumbnail', thumbnail, 'thumbnail.png');
            return request('PUT', '/student/projects/current', {body: form, auth: true});
        },

        /**
         * NOT IN THE CONTRACT YET (docs/api-requests.md R-4): auto-save history.
         * @returns {Promise.<?Array.<object>>} the saves, or null when the server does not have
         *   the endpoint (404).
         */
        listSaves: () => request('GET', '/student/projects/current/saves', {auth: true})
            .then(data => data.saves)
            .catch(error => {
                if (error.status === 404) return null;
                throw error;
            }),

        /**
         * Download a signed project URL (`starterUrl`, `latestSave.url`). No token: the URL is signed.
         * @param {string} url - the signed URL.
         * @returns {Promise.<ArrayBuffer>} the .sb3 bytes.
         */
        downloadProject: url => send(url, {method: 'GET'}).then(response => {
            if (!response.ok) throw new ApiError(response.status, 'download_failed', `HTTP ${response.status}`);
            return response.arrayBuffer();
        })
    };
};

export {createApiClient};
