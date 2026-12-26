/**
 * HTTP client for the Student API. The contract is docs/contracts/student-api.yaml.
 *
 * Every method resolves with the JSON body (downloadProject: the file), or rejects with a StudentApiError:
 *   - `code` is the API's error code ('wrong_pictures', 'locked', 'no_lesson', …);
 *   - `code` is OFFLINE when there was no usable answer (no network, timeout, not JSON).
 */
const OFFLINE = 'offline';
const TIMEOUT_MS = 10000;
const DOWNLOAD_TIMEOUT_MS = 60000; // project files can be large and classroom Wi-Fi slow

class StudentApiError extends Error {
    constructor (code, status, message) {
        super(message || code);
        this.name = 'StudentApiError';
        this.code = code;
        this.status = status;
    }
}

const withTimeout = (promise, ms) => {
    let timer;
    const timeout = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(new StudentApiError(OFFLINE, 0, 'No answer in time')), ms);
    });
    const stop = () => clearTimeout(timer);
    promise.then(stop, stop);
    return Promise.race([promise, timeout]);
};

/**
 * @param {object} options - options
 * @param {string} options.baseUrl - API base URL without a trailing slash
 * @param {Function} [options.fetch] - fetch implementation (default: the browser's)
 * @param {Function} [options.getToken] - returns the session token, or null before the login
 * @param {number} [options.timeoutMs] - how long to wait for an answer
 * @returns {object} the API methods
 */
const createStudentApi = ({
    baseUrl,
    fetch: fetchImpl = (...args) => window.fetch(...args),
    getToken = () => null,
    timeoutMs = TIMEOUT_MS
}) => {
    const send = async (path, options) => {
        let response;
        let body;
        try {
            response = await fetchImpl(`${baseUrl}${path}`, options);
            body = await response.json();
        } catch (e) {
            throw new StudentApiError(OFFLINE, response ? response.status : 0, e.message);
        }
        if (!response.ok) {
            const error = (body && body.error) || {};
            throw new StudentApiError(error.code || OFFLINE, response.status, error.message);
        }
        return body;
    };
    const request = (path, options = {}) => withTimeout(send(path, options), timeoutMs);

    const authorized = () => ({headers: {Authorization: `Bearer ${getToken()}`}});

    // Signed storage URLs: no token, and errors are not in the API's format.
    const download = async url => {
        let status = 0;
        try {
            const response = await fetchImpl(url);
            status = response.status;
            if (response.ok) return await response.arrayBuffer();
        } catch { /* same as a bad answer */ }
        throw new StudentApiError(OFFLINE, status, 'Could not download the file');
    };

    return {
        getLesson: () => request('/student/lesson', authorized()),
        downloadProject: url => withTimeout(download(url), DOWNLOAD_TIMEOUT_MS),
        listClasses: tenantCode =>
            request(`/student/tenants/${encodeURIComponent(tenantCode)}/classes`),
        listStudents: classId =>
            request(`/student/classes/${encodeURIComponent(classId)}/students`),
        login: ({classId, studentId, pictures}) => request('/student/login', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({classId, studentId, pictures})
        })
    };
};

export {createStudentApi as default, OFFLINE, StudentApiError};
