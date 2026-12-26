/**
 * HTTP client for the Student API. The contract is docs/contracts/student-api.yaml.
 *
 * Every method resolves with the JSON body (downloadProject: the file), or rejects with a StudentApiError:
 *   - `code` is the API's error code ('wrong_pictures', 'locked', 'no_lesson', …);
 *   - `code` is OFFLINE when there was no usable answer (no network, timeout, not JSON).
 */
const OFFLINE = 'offline';
const TIMEOUT_MS = 10000;
const FILE_TIMEOUT_MS = 60000; // project files can be large and classroom Wi-Fi slow

class StudentApiError extends Error {
    constructor (code, status, message) {
        super(message || code);
        this.name = 'StudentApiError';
        this.code = code;
        this.status = status;
    }
}

const LOOPBACK = /^(https?:\/\/)(?:localhost|127\.0\.0\.1)(?=[:/])/;

/**
 * A local platform signs file URLs for its own machine (127.0.0.1). When this app is opened from
 * another device, such as an iPad, the files are on the same host as the API.
 * @param {string} url - a signed file URL
 * @param {string} baseUrl - the API base URL
 * @returns {string} a URL this device can reach
 */
const reachableUrl = (url, baseUrl) => {
    const [, host] = /^https?:\/\/([^:/]+)/.exec(baseUrl);
    return url.replace(LOOPBACK, (match, scheme) => `${scheme}${host}`);
};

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
            body = response.status === 204 ? null : await response.json();
        } catch (e) {
            throw new StudentApiError(OFFLINE, response ? response.status : 0, e.message);
        }
        if (!response.ok) {
            const error = (body && body.error) || {};
            throw new StudentApiError(error.code || OFFLINE, response.status, error.message);
        }
        return body;
    };
    const request = (path, options = {}, ms = timeoutMs) => withTimeout(send(path, options), ms);

    const authorized = () => ({headers: {Authorization: `Bearer ${getToken()}`}});
    const put = (path, body) => request(path, {
        method: 'PUT',
        headers: {...authorized().headers, 'Content-Type': 'application/json'},
        body: JSON.stringify(body)
    });

    // Signed storage URLs: no token, and errors are not in the API's format.
    const download = async url => {
        let status = 0;
        try {
            const response = await fetchImpl(reachableUrl(url, baseUrl));
            status = response.status;
            if (response.ok) return await response.arrayBuffer();
        } catch { /* same as a bad answer */ }
        throw new StudentApiError(OFFLINE, status, 'Could not download the file');
    };

    return {
        getLesson: () => request('/student/lesson', authorized()),
        getPhase: () => request('/student/phase', authorized()),
        getQuizAnswers: () => request('/student/quiz', authorized()),
        answerQuiz: (questionIndex, answer) => put(`/student/quiz/${questionIndex}`, {answer}),
        sendProgress: stepIndex => put('/student/progress', {stepIndex}),
        saveProject: (project, thumbnail) => {
            const body = new FormData();
            body.append('project', project, 'project.sb3');
            if (thumbnail) body.append('thumbnail', thumbnail, 'thumbnail.png');
            return request('/student/projects/current', {method: 'PUT', ...authorized(), body}, FILE_TIMEOUT_MS);
        },
        sendScreen: (image, stepIndex) => {
            const body = new FormData();
            body.append('stepIndex', String(stepIndex)); // the API reads it before the image
            body.append('image', image, 'screen.jpg');
            return request('/student/screen', {method: 'PUT', ...authorized(), body});
        },
        shareWork: title => put('/student/gallery/mine', {title}),
        getGallery: async () => {
            const {works, myStamps} = await request('/student/gallery', authorized());
            return {
                myStamps,
                works: works.map(work => ({
                    ...work,
                    thumbnailUrl: work.thumbnailUrl && reachableUrl(work.thumbnailUrl, baseUrl)
                }))
            };
        },
        getWorkUrl: async workId => (
            await request(`/student/gallery/${encodeURIComponent(workId)}`, authorized())
        ).projectUrl,
        giveStamp: (stamp, workId) => put(`/student/gallery/stamps/${stamp}`, {workId}),
        // Only with the token of a teacher's #view= link (view/project-view.jsx).
        getProjectView: () => request('/student/project-view', authorized()),
        downloadProject: url => withTimeout(download(url), FILE_TIMEOUT_MS),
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
