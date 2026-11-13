/**
 * DEV / TEST ONLY: an in-app mock of the student API that follows
 * docs/contracts/student-api.yaml, plus the proposed endpoints of docs/api-requests.md (R-4).
 *
 * It is a `fetch` replacement: `createMockServer().fetch(url, init)`. Its data (sessions, wrong
 * tries, saves) is kept in localStorage, so a page reload keeps the student's work, as with the
 * real server. When the browser is offline (`navigator.onLine === false`, e.g. Playwright's
 * `context.setOffline(true)`), every request fails like a real network error.
 */
import {decodeBase64, encodeBase64} from './base64';
import {MOCK_LESSONS, MOCK_STUDENTS, MOCK_TENANTS} from './fixtures';
import STARTER_SB3_BASE64 from './starter-sb3';

const MOCK_ORIGIN = 'https://mock.codkid.invalid';
const STATE_KEY = 'codkid.mock';
const MAX_SAVES = 50;
const MAX_SAVES_WITH_DATA = 3;
const MAX_WRONG_TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;
const TOKEN_MS = 4 * 60 * 60 * 1000;

const emptyState = () => ({tokens: {}, wrongTries: {}, lockedUntil: {}, saves: {}});

const createResponse = (status, body, bytes) => ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(typeof body === 'undefined' ? null : JSON.parse(JSON.stringify(body))),
    arrayBuffer: () => Promise.resolve(bytes ? bytes.slice(0) : new ArrayBuffer(0))
});

const errorResponse = (status, code, message) => createResponse(status, {error: {code, message}});

const readBlob = blob => {
    if (!blob) return Promise.resolve(null);
    if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
    });
};

let idCounter = 0;
const makeUuid = () => {
    idCounter = (idCounter + 1) % 0xffff;
    const random = () => Math.floor(Math.random() * 0x10000).toString(16)
        .padStart(4, '0');
    return `${random()}${random()}-${random()}-4${random().slice(1)}-8${random().slice(1)}-` +
        `${idCounter.toString(16).padStart(4, '0')}${random()}${random()}`;
};

/**
 * @param {object} [options] - for tests.
 * @param {Storage} [options.storage] - where to keep the mock data (default: window.localStorage).
 * @param {function(): number} [options.now] - clock.
 * @param {function(): boolean} [options.isOnline] - network state (default: navigator.onLine).
 * @returns {object} the mock server: `fetch`, `reset`, `getState`, `baseUrl`.
 */
const createMockServer = (options = {}) => {
    const storage = 'storage' in options ? options.storage :
        (typeof window === 'object' ? window.localStorage : null);
    const now = options.now || (() => Date.now());
    const browserOnline = options.isOnline ||
        (() => typeof navigator !== 'object' || navigator.onLine !== false);
    let networkDown = false; // set by tests: the mock's "network" fails while the browser is online
    const isOnline = () => !networkDown && browserOnline();

    const load = () => {
        try {
            const raw = storage && storage.getItem(STATE_KEY);
            return raw ? Object.assign(emptyState(), JSON.parse(raw)) : emptyState();
        } catch (e) {
            return emptyState();
        }
    };
    let state = load();
    const persist = () => {
        try {
            if (storage) storage.setItem(STATE_KEY, JSON.stringify(state));
        } catch (e) {
            // Quota: drop the oldest project data and keep going in memory.
        }
    };

    const studentOfToken = headers => {
        const auth = headers && (headers.Authorization || headers.authorization);
        const match = /^Bearer (.+)$/.exec(auth || '');
        const entry = match && state.tokens[match[1]];
        if (!entry || entry.expiresAt <= now()) return null;
        return MOCK_STUDENTS.find(s => s.id === entry.studentId) || null;
    };

    const publicStudent = s => ({id: s.id, firstName: s.firstName, displayColor: s.displayColor});

    const savesOf = studentId => state.saves[studentId] || [];

    const handleLogin = body => {
        let json;
        try {
            json = JSON.parse(body);
        } catch (e) {
            return errorResponse(400, 'validation_failed', 'Bad request');
        }
        if (!json || !Array.isArray(json.pictures) || json.pictures.length !== 3 ||
            typeof json.classId !== 'string' || typeof json.studentId !== 'string') {
            return errorResponse(400, 'validation_failed', 'Bad request');
        }
        const student = MOCK_STUDENTS.find(s => s.id === json.studentId && s.classId === json.classId);
        if (!student) return errorResponse(401, 'wrong_pictures', 'Not this key.');
        if (student.alwaysLocked || (state.lockedUntil[student.id] || 0) > now()) {
            return errorResponse(423, 'locked', 'Please ask your teacher.');
        }
        if (json.pictures.join(',') !== student.pictures.join(',')) {
            const tries = (state.wrongTries[student.id] || 0) + 1;
            state.wrongTries[student.id] = tries;
            if (tries >= MAX_WRONG_TRIES) {
                state.lockedUntil[student.id] = now() + LOCK_MS;
                state.wrongTries[student.id] = 0;
                persist();
                return errorResponse(423, 'locked', 'Please ask your teacher.');
            }
            persist();
            return errorResponse(401, 'wrong_pictures', 'Not this key.');
        }
        state.wrongTries[student.id] = 0;
        const token = `mock-${makeUuid()}`;
        const expiresAt = now() + TOKEN_MS;
        state.tokens[token] = {studentId: student.id, expiresAt};
        persist();
        return createResponse(200, {
            token,
            expiresAt: new Date(expiresAt).toISOString(),
            student: publicStudent(student)
        });
    };

    const handleLesson = student => {
        const lesson = MOCK_LESSONS[student.classId];
        if (!lesson) return errorResponse(404, 'no_lesson', 'Wait for your teacher.');
        const latest = savesOf(student.id).find(save => save.materialId === lesson.material.id && save.data);
        return createResponse(200, {
            material: lesson.material,
            teacherBlocks: lesson.teacherBlocks,
            blockVisibility: lesson.blockVisibility,
            starterUrl: `${MOCK_ORIGIN}/files/starter.sb3?sig=mock`,
            latestSave: latest ?
                {url: `${MOCK_ORIGIN}/files/saves/${latest.saveId}.sb3?sig=mock`, savedAt: latest.savedAt} :
                null
        });
    };

    const handleSave = (student, body) => {
        const lesson = MOCK_LESSONS[student.classId];
        if (!lesson) return Promise.resolve(errorResponse(404, 'no_lesson', 'Wait for your teacher.'));
        const project = body && typeof body.get === 'function' ? body.get('project') : null;
        if (!project) return Promise.resolve(errorResponse(400, 'validation_failed', 'No project.'));
        const thumbnail = body.get('thumbnail');
        return Promise.all([readBlob(project), readBlob(thumbnail)]).then(([bytes, thumb]) => {
            const save = {
                saveId: makeUuid(),
                savedAt: new Date(now()).toISOString(),
                materialId: lesson.material.id,
                size: bytes.byteLength,
                hasThumbnail: !!thumb,
                data: encodeBase64(bytes)
            };
            const list = [save].concat(savesOf(student.id)).slice(0, MAX_SAVES);
            list.forEach((entry, index) => {
                if (index >= MAX_SAVES_WITH_DATA) delete entry.data;
            });
            state.saves[student.id] = list;
            persist();
            return createResponse(200, {saveId: save.saveId, savedAt: save.savedAt});
        });
    };

    const handleFile = path => {
        if (path === '/files/starter.sb3') return createResponse(200, null, decodeBase64(STARTER_SB3_BASE64));
        const match = /^\/files\/saves\/([^/]+)\.sb3$/.exec(path);
        if (match) {
            for (const studentId of Object.keys(state.saves)) {
                const save = savesOf(studentId).find(entry => entry.saveId === match[1]);
                if (save && save.data) return createResponse(200, null, decodeBase64(save.data));
            }
        }
        return createResponse(404, null);
    };

    const route = (method, path, init) => {
        let match;
        if (method === 'GET' && path.indexOf('/files/') === 0) return handleFile(path);
        if (method === 'GET' && (match = /^\/student\/tenants\/([^/]+)\/classes$/.exec(path))) {
            const classes = MOCK_TENANTS[decodeURIComponent(match[1])];
            return classes ? createResponse(200, {classes}) : errorResponse(404, 'not_found', 'No such school.');
        }
        if (method === 'GET' && (match = /^\/student\/classes\/([^/]+)\/students$/.exec(path))) {
            const classId = decodeURIComponent(match[1]);
            const students = MOCK_STUDENTS.filter(s => s.classId === classId).map(publicStudent);
            return students.length ? createResponse(200, {students}) :
                errorResponse(404, 'not_found', 'No such class.');
        }
        if (method === 'POST' && path === '/student/login') return handleLogin(init.body);
        const student = studentOfToken(init.headers);
        const needsToken = ['/student/lesson', '/student/projects/current', '/student/projects/current/saves'];
        if (needsToken.indexOf(path) !== -1 && !student) {
            return errorResponse(401, 'unauthorized', 'Please sign in.');
        }
        if (method === 'GET' && path === '/student/lesson') return handleLesson(student);
        if (method === 'PUT' && path === '/student/projects/current') return handleSave(student, init.body);
        if (method === 'GET' && path === '/student/projects/current/saves') {
            return createResponse(200, {saves: savesOf(student.id).map(save => ({
                saveId: save.saveId, savedAt: save.savedAt, kind: 'auto', step: null
            }))});
        }
        return errorResponse(404, 'not_found', 'Not found.');
    };

    return {
        baseUrl: MOCK_ORIGIN,
        /**
         * @param {string} url - request URL (must start with the mock base URL).
         * @param {object} [init] - fetch init: method, headers, body.
         * @returns {Promise.<object>} a Response-like object (ok, status, json, arrayBuffer).
         */
        fetch: (url, init = {}) => {
            if (!isOnline()) return Promise.reject(new TypeError('Failed to fetch (offline)'));
            if (url.indexOf(MOCK_ORIGIN) !== 0) return Promise.reject(new TypeError(`Mock: unknown URL ${url}`));
            const path = url.slice(MOCK_ORIGIN.length).split('?')[0];
            return Promise.resolve().then(() => route((init.method || 'GET').toUpperCase(), path, init));
        },
        /**
         * Make every request fail like a network error (true) or work again (false).
         * Browser tests use it where the browser's own offline mode cannot be used.
         * @param {boolean} down - whether the network is down.
         */
        setNetworkDown: down => {
            networkDown = !!down;
        },
        /** Forget all mock data (sessions, wrong tries, saves). */
        reset: () => {
            state = emptyState();
            persist();
        },
        /** @returns {object} a copy of the mock data, for tests. */
        getState: () => JSON.parse(JSON.stringify(state))
    };
};

export {MOCK_ORIGIN, STATE_KEY, createMockServer};
