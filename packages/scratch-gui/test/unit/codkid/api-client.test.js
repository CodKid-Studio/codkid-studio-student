import {createApiClient, createSession, isOffline, isRetryable, PICTURE_IDS} from '../../../src/codkid/api';
import {createMockServer} from '../../../src/codkid/api/mock/mock-server';
import {CLASS_3A, CLASS_3B, MOCK_STUDENTS} from '../../../src/codkid/api/mock/fixtures';
import {decodeBase64, encodeBase64} from '../../../src/codkid/api/mock/base64';

const memoryStorage = () => {
    const data = {};
    return {
        getItem: key => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
        setItem: (key, value) => {
            data[key] = String(value);
        },
        removeItem: key => {
            delete data[key];
        },
        data
    };
};

// A FormData stand-in: jsdom's old FormData cannot be read back.
const fakeBlob = bytes => ({arrayBuffer: () => Promise.resolve(new Uint8Array(bytes).buffer)});

const aiko = MOCK_STUDENTS.find(s => s.firstName === 'Aiko');
const leo = MOCK_STUDENTS.find(s => s.firstName === 'Leo');
const mia = MOCK_STUDENTS.find(s => s.firstName === 'Mia');

const setup = (opts = {}) => {
    let online = true;
    let time = 1000000;
    const server = createMockServer({
        storage: opts.storage || memoryStorage(),
        now: () => time,
        isOnline: () => online
    });
    const session = createSession({storage: memoryStorage(), now: () => time});
    const unauthorized = [];
    const client = createApiClient({
        baseUrl: server.baseUrl,
        fetchImpl: server.fetch,
        getToken: () => session.getToken(),
        onUnauthorized: error => unauthorized.push(error)
    });
    return {
        server, session, client, unauthorized,
        setOnline: value => {
            online = value;
        },
        advance: ms => {
            time += ms;
        }
    };
};

const signIn = ({client, session}, student) => client.login({
    classId: student.classId, studentId: student.id, pictures: student.pictures
}).then(result => {
    session.set(Object.assign({classId: student.classId, tenantCode: 'demo'}, result));
    return result;
});

describe('CodKid API client against the mock', () => {
    test('login steps 1 and 2: classes and students', () => {
        const {client} = setup();
        return client.listClasses('demo')
            .then(classes => {
                expect(classes.map(c => c.name)).toEqual(['Class 3A', 'Class 3B']);
                return client.listStudents(CLASS_3A);
            })
            .then(students => {
                expect(students.map(s => s.firstName)).toEqual(['Aiko', 'Ben', 'Chloe', 'Leo']);
                // Only the contract's fields: never the picture key.
                expect(Object.keys(students[0]).sort()).toEqual(['displayColor', 'firstName', 'id']);
            });
    });

    test('unknown tenant is not_found', () => {
        const {client} = setup();
        return client.listClasses('nope').then(() => {
            throw new Error('should fail');
        }, error => {
            expect(error.status).toBe(404);
            expect(error.code).toBe('not_found');
        });
    });

    test('login with the right key gives a session', () => {
        const ctx = setup();
        return signIn(ctx, aiko).then(result => {
            expect(result.student).toEqual({id: aiko.id, firstName: 'Aiko', displayColor: aiko.displayColor});
            expect(typeof result.token).toBe('string');
            expect(ctx.session.getToken()).toBe(result.token);
        });
    });

    test('wrong key → wrong_pictures (401) without calling onUnauthorized', () => {
        const ctx = setup();
        return ctx.client.login({classId: aiko.classId, studentId: aiko.id, pictures: ['sun', 'fish', 'star']})
            .then(() => {
                throw new Error('should fail');
            }, error => {
                expect(error.status).toBe(401);
                expect(error.code).toBe('wrong_pictures');
                expect(ctx.unauthorized).toHaveLength(0);
            });
    });

    test('5 wrong tries lock the student, even with the right key, for 15 minutes', () => {
        const ctx = setup();
        const wrong = () => ctx.client.login({classId: aiko.classId, studentId: aiko.id,
            pictures: ['cat', 'cat', 'cat']}).catch(error => error.code);
        let chain = Promise.resolve();
        const codes = [];
        for (let i = 0; i < 5; i++) chain = chain.then(wrong).then(code => codes.push(code));
        return chain
            .then(() => {
                expect(codes).toEqual(['wrong_pictures', 'wrong_pictures', 'wrong_pictures',
                    'wrong_pictures', 'locked']);
                return signIn(ctx, aiko).catch(error => error);
            })
            .then(error => {
                expect(error.status).toBe(423);
                expect(error.code).toBe('locked');
                ctx.advance(15 * 60 * 1000 + 1);
                return signIn(ctx, aiko);
            })
            .then(result => expect(result.student.firstName).toBe('Aiko'));
    });

    test('a locked student gets 423 locked', () => {
        const ctx = setup();
        return signIn(ctx, leo).catch(error => error)
            .then(error => expect(error.code).toBe('locked'));
    });

    test('lesson bundle has everything to open the lesson', () => {
        const ctx = setup();
        return signIn(ctx, aiko)
            .then(() => ctx.client.getLesson())
            .then(lesson => {
                expect(lesson.material.title).toBe('Crab Walk');
                expect(lesson.material.steps.length).toBeGreaterThan(0);
                expect(lesson.teacherBlocks.schemaVersion).toBe(1);
                expect(lesson.blockVisibility.schemaVersion).toBe(1);
                expect(lesson.latestSave).toBeNull();
                return ctx.client.downloadProject(lesson.starterUrl);
            })
            .then(bytes => {
                const head = new Uint8Array(bytes, 0, 2);
                expect(String.fromCharCode(head[0], head[1])).toBe('PK'); // a zip (.sb3)
            });
    });

    test('class without a started lesson → no_lesson', () => {
        const ctx = setup();
        return signIn(ctx, mia)
            .then(() => ctx.client.getLesson())
            .catch(error => error)
            .then(error => {
                expect(error.status).toBe(404);
                expect(error.code).toBe('no_lesson');
                expect(ctx.unauthorized).toHaveLength(0);
            });
        // CLASS_3B is Mia's class
    });

    test('token calls without a session reject and call onUnauthorized', () => {
        const ctx = setup();
        return ctx.client.getLesson().catch(error => error).then(error => {
            expect(error.status).toBe(401);
            expect(ctx.unauthorized).toHaveLength(1);
        });
    });

    test('expired token → 401 → onUnauthorized', () => {
        const ctx = setup();
        return signIn(ctx, aiko).then(result => {
            ctx.advance(4 * 60 * 60 * 1000 + 1);
            // The session store also drops it, so send the old token by hand.
            const client = createApiClient({
                baseUrl: ctx.server.baseUrl,
                fetchImpl: ctx.server.fetch,
                getToken: () => result.token,
                onUnauthorized: error => ctx.unauthorized.push(error)
            });
            expect(ctx.session.getToken()).toBeNull();
            return client.getLesson().catch(error => error);
        }).then(error => {
            expect(error.status).toBe(401);
            expect(ctx.unauthorized).toHaveLength(1);
        });
    });

    test('save, then the lesson bundle points to the latest save', () => {
        const ctx = setup();
        const form = {get: name => (name === 'project' ? fakeBlob([80, 75, 1, 2]) : null)};
        // Run the client's save through a fake FormData by calling the mock directly.
        return signIn(ctx, aiko)
            .then(() => ctx.server.fetch(`${ctx.server.baseUrl}/student/projects/current`, {
                method: 'PUT', headers: {Authorization: `Bearer ${ctx.session.getToken()}`}, body: form
            }))
            .then(response => response.json())
            .then(saved => {
                expect(typeof saved.saveId).toBe('string');
                return ctx.client.getLesson();
            })
            .then(lesson => {
                expect(lesson.latestSave).not.toBeNull();
                return ctx.client.downloadProject(lesson.latestSave.url);
            })
            .then(bytes => expect(Array.from(new Uint8Array(bytes))).toEqual([80, 75, 1, 2]))
            .then(() => ctx.client.listSaves())
            .then(saves => expect(saves).toHaveLength(1));
    });

    test('offline → ApiError code offline, retryable', () => {
        const ctx = setup();
        ctx.setOnline(false);
        return ctx.client.listClasses('demo').catch(error => error).then(error => {
            expect(error.status).toBe(0);
            expect(isOffline(error)).toBe(true);
            expect(isRetryable(error)).toBe(true);
        });
    });

    test('mock data survives a new mock server (page reload)', () => {
        const storage = memoryStorage();
        const first = setup({storage});
        return signIn(first, aiko).then(() => {
            const second = setup({storage});
            second.session.set(first.session.get());
            return second.client.getLesson();
        }).then(lesson => expect(lesson.material.title).toBe('Crab Walk'));
    });

    test('Class 3B exists and is Mia\'s class', () => {
        expect(mia.classId).toBe(CLASS_3B);
    });
});

describe('CodKid API client: requests and errors', () => {
    const recordingFetch = response => {
        const calls = [];
        const fetchImpl = (url, init) => {
            calls.push({url, init});
            return Promise.resolve(response);
        };
        return {calls, fetchImpl};
    };
    const jsonResponse = (status, body) => ({
        ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body)
    });

    test('paths, methods and bodies follow the contract', () => {
        const {calls, fetchImpl} = recordingFetch(jsonResponse(200, {classes: [], students: []}));
        const client = createApiClient({baseUrl: 'http://api.test/', fetchImpl, getToken: () => 'T'});
        return Promise.all([
            client.listClasses('demo'),
            client.listStudents('c1'),
            client.login({classId: 'c1', studentId: 's1', pictures: ['cat', 'dog', 'sun']}),
            client.getLesson()
        ]).then(() => {
            expect(calls.map(c => `${c.init.method} ${c.url}`)).toEqual([
                'GET http://api.test/student/tenants/demo/classes',
                'GET http://api.test/student/classes/c1/students',
                'POST http://api.test/student/login',
                'GET http://api.test/student/lesson'
            ]);
            expect(JSON.parse(calls[2].init.body)).toEqual({classId: 'c1', studentId: 's1',
                pictures: ['cat', 'dog', 'sun']});
            expect(calls[2].init.headers.Authorization).toBeUndefined();
            expect(calls[3].init.headers.Authorization).toBe('Bearer T');
        });
    });

    test('auto-save sends multipart project and thumbnail with the token', () => {
        const {calls, fetchImpl} = recordingFetch(jsonResponse(200, {saveId: 'x', savedAt: 'y'}));
        const client = createApiClient({baseUrl: 'http://api.test', fetchImpl, getToken: () => 'T'});
        return client.saveCurrentProject({project: new Blob(['a']), thumbnail: new Blob(['b'])}).then(result => {
            expect(result).toEqual({saveId: 'x', savedAt: 'y'});
            expect(calls[0].init.method).toBe('PUT');
            expect(calls[0].url).toBe('http://api.test/student/projects/current');
            expect(calls[0].init.body).toBeInstanceOf(FormData);
            expect(calls[0].init.headers['Content-Type']).toBeUndefined();
        });
    });

    test('a non-contract error body still gives a code from the status', () => {
        const {fetchImpl} = recordingFetch(jsonResponse(500, 'oops'));
        const client = createApiClient({baseUrl: 'http://api.test', fetchImpl});
        return client.listClasses('demo').catch(error => error).then(error => {
            expect(error.status).toBe(500);
            expect(isRetryable(error)).toBe(true);
        });
    });

    test('listSaves: 404 (endpoint not there yet) → null', () => {
        const {fetchImpl} = recordingFetch(jsonResponse(404, {error: {code: 'not_found', message: 'x'}}));
        const client = createApiClient({baseUrl: 'http://api.test', fetchImpl, getToken: () => 'T'});
        return client.listSaves().then(saves => expect(saves).toBeNull());
    });

    test('contract picture ids', () => {
        expect(PICTURE_IDS).toHaveLength(16);
    });
});

describe('CodKid API session', () => {
    test('kept in storage, restored, cleared', () => {
        const storage = memoryStorage();
        const session = createSession({storage, now: () => 0});
        expect(session.get()).toBeNull();
        session.set({token: 't', expiresAt: '2100-01-01T00:00:00Z', student: {id: 's'}});
        expect(createSession({storage, now: () => 0}).getToken()).toBe('t');
        session.clear();
        expect(createSession({storage, now: () => 0}).getToken()).toBeNull();
    });

    test('expired or broken sessions are dropped', () => {
        const storage = memoryStorage();
        storage.setItem('codkid.session', JSON.stringify({token: 't', expiresAt: '2000-01-01T00:00:00Z',
            student: {id: 's'}}));
        expect(createSession({storage, now: () => Date.now()}).get()).toBeNull();
        storage.setItem('codkid.session', '{broken');
        expect(createSession({storage}).get()).toBeNull();
    });

    test('works without storage', () => {
        const session = createSession({storage: null});
        session.set({token: 't', expiresAt: '2100-01-01T00:00:00Z', student: {id: 's'}});
        expect(session.getToken()).toBe('t');
    });
});

describe('CodKid mock base64', () => {
    test('round trip', () => {
        for (const length of [0, 1, 2, 3, 4, 255]) {
            const bytes = new Uint8Array(length).map((_, i) => (i * 37) % 256);
            expect(Array.from(new Uint8Array(decodeBase64(encodeBase64(bytes))))).toEqual(Array.from(bytes));
        }
    });
});
