import getApiBaseUrl from '../../../src/codkid/api/base-url';
import createStudentApi, {OFFLINE} from '../../../src/codkid/api/student-api';
import createApiLoginSource, {NO_SCHOOL} from '../../../src/codkid/login/api-login-source';
import configureLogin from '../../../src/codkid/login/configure-login';
import {parseLoginLink, recallTenant, rememberTenant} from '../../../src/codkid/login/login-link';
import {isLoginSource} from '../../../src/codkid/login/login-source';
import sampleLoginSource from '../../../src/codkid/login/sample-login-source';

const CLASS_ID = 'c1000000-0000-4000-8000-000000000001';
const STUDENT_ID = 'd1000000-0000-4000-8000-000000000001';

const answer = (status, body) => Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body)
});
const failure = (status, code) => answer(status, {error: {code, message: 'Message.'}});

const makeStorage = (initial = {}) => {
    const data = {...initial};
    return {
        data,
        getItem: key => (key in data ? data[key] : null),
        setItem: (key, value) => {
            data[key] = value;
        }
    };
};

// The error a promise rejects with (jest 21's `rejects` cannot match custom errors).
const errorOf = promise => promise.then(() => {
    throw new Error('Expected a rejection');
}, e => e);

describe('CodKid API base URL', () => {
    test('uses the build value, or port 3000 of the page host', () => {
        expect(getApiBaseUrl('https://api.example.com/', null)).toBe('https://api.example.com');
        expect(getApiBaseUrl('', {protocol: 'http:', hostname: 'codkid-dev'})).toBe('http://codkid-dev:3000');
        expect(getApiBaseUrl('', {protocol: 'file:', hostname: ''})).toBe('http://localhost:3000');
    });
});

describe('CodKid student API client (login)', () => {
    const make = fetch => createStudentApi({baseUrl: 'http://api', fetch, timeoutMs: 20});

    test('calls the endpoints of the contract', async () => {
        const fetch = jest.fn(() => answer(200, {classes: []}));
        const api = make(fetch);
        await api.listClasses('tis');
        await api.listStudents(CLASS_ID);
        await api.login({classId: CLASS_ID, studentId: STUDENT_ID, pictures: ['cat', 'star', 'apple']});
        expect(fetch.mock.calls.map(call => call[0])).toEqual([
            'http://api/student/tenants/tis/classes',
            `http://api/student/classes/${CLASS_ID}/students`,
            'http://api/student/login'
        ]);
        const options = fetch.mock.calls[2][1];
        expect(options.method).toBe('POST');
        expect(JSON.parse(options.body)).toEqual({
            classId: CLASS_ID, studentId: STUDENT_ID, pictures: ['cat', 'star', 'apple']
        });
    });

    test('rejects with the API code', async () => {
        const error = await errorOf(make(() => failure(404, 'not_found')).listClasses('nope'));
        expect(error.code).toBe('not_found');
        expect(error.status).toBe(404);
    });

    test('rejects as offline without a usable answer', async () => {
        const cases = [
            () => Promise.reject(new TypeError('Failed to fetch')),
            () => Promise.resolve({ok: false, status: 502, json: () => Promise.reject(new SyntaxError('<html>'))}),
            () => new Promise(() => {}) // never answers
        ];
        for (const fetch of cases) {
            expect((await errorOf(make(fetch).listClasses('tis'))).code).toBe(OFFLINE);
        }
    });
});

describe('CodKid API login source', () => {
    const attempt = {classId: CLASS_ID, studentId: STUDENT_ID, pictures: ['cat', 'star', 'apple']};
    const withFetch = (fetch, tenant = 'tis') =>
        createApiLoginSource(createStudentApi({baseUrl: 'http://api', fetch}), tenant);

    test('unwraps the lists and the login', async () => {
        const student = {id: STUDENT_ID, firstName: 'Aiko', displayColor: '#e4572e'};
        const source = withFetch(url => answer(200, {
            classes: [{id: CLASS_ID, name: 'Grade 4'}],
            students: [student],
            ...(url.endsWith('/login') ? {token: 't', expiresAt: 'later', student} : {})
        }));
        expect(isLoginSource(source)).toBe(true);
        expect(await source.listClasses()).toEqual([{id: CLASS_ID, name: 'Grade 4'}]);
        expect(await source.listStudents(CLASS_ID)).toEqual([student]);
        expect(await source.login(attempt)).toEqual({ok: true, token: 't', expiresAt: 'later', student});
    });

    test('sorts seats by number', async () => {
        const seats = ['Seat 1', 'Seat 10', 'Seat 2'].map(firstName => ({id: firstName, firstName}));
        const students = await withFetch(() => answer(200, {students: seats})).listStudents(CLASS_ID);
        expect(students.map(s => s.firstName)).toEqual(['Seat 1', 'Seat 2', 'Seat 10']);
    });

    test('login: API codes are answers, offline is a rejection', async () => {
        expect(await withFetch(() => failure(401, 'wrong_pictures')).login(attempt))
            .toEqual({ok: false, code: 'wrong_pictures'});
        expect(await withFetch(() => failure(423, 'locked')).login(attempt)).toEqual({ok: false, code: 'locked'});
        const offline = withFetch(() => Promise.reject(new Error('offline')));
        expect((await errorOf(offline.login(attempt))).code).toBe(OFFLINE);
    });

    test('no school: does not call the API', async () => {
        const fetch = jest.fn();
        expect((await errorOf(withFetch(fetch, null).listClasses())).code).toBe(NO_SCHOOL);
        expect(fetch).not.toHaveBeenCalled();
    });
});

describe('CodKid login link', () => {
    test('reads the school link and the login card', () => {
        expect(parseLoginLink('?tenant=tis')).toEqual({tenant: 'tis', card: null});
        expect(parseLoginLink(`?tenant=tis&class=${CLASS_ID}&student=${STUDENT_ID}`))
            .toEqual({tenant: 'tis', card: {classId: CLASS_ID, studentId: STUDENT_ID}});
    });

    test('ignores values that do not look right', () => {
        ['', '?tenant=', '?tenant=../x', '?tenant=%', '?tenant=TIS'].forEach(search =>
            expect(parseLoginLink(search)).toEqual({tenant: null, card: null}));
        expect(parseLoginLink(`?tenant=tis&class=1&student=${STUDENT_ID}`).card).toBe(null);
        expect(parseLoginLink(`?tenant=tis&class=${CLASS_ID}`).card).toBe(null);
    });

    test('remembers only the school, and copes with blocked storage', () => {
        const storage = makeStorage();
        rememberTenant('tis', storage);
        expect(recallTenant(storage)).toBe('tis');
        expect(Object.keys(storage.data)).toEqual(['codkid.tenant']);
        expect(() => rememberTenant('tis', null)).not.toThrow();
        expect(recallTenant(null)).toBe(null);
    });
});

describe('CodKid configureLogin', () => {
    const env = (search, stored) => ({
        location: {search, protocol: 'http:', hostname: 'codkid-dev'},
        localStorage: makeStorage(stored),
        fetch: jest.fn(() => answer(200, {classes: []}))
    });

    test('uses the API of the page host with the school of the link', async () => {
        const e = env('?tenant=demo', {'codkid.tenant': 'tis'});
        await configureLogin(e).source.listClasses();
        expect(e.fetch.mock.calls[0][0]).toBe('http://codkid-dev:3000/student/tenants/demo/classes');
        expect(e.localStorage.data['codkid.tenant']).toBe('demo');
    });

    test('uses the remembered school without a link', async () => {
        const e = env('', {'codkid.tenant': 'tis'});
        await configureLogin(e).source.listClasses();
        expect(e.fetch.mock.calls[0][0]).toBe('http://codkid-dev:3000/student/tenants/tis/classes');
    });

    test('?login=sample uses the sample data', () => {
        expect(configureLogin(env('?login=sample'))).toEqual({api: null, source: sampleLoginSource, card: null});
    });
});
