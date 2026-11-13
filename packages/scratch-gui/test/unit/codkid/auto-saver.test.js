import {createAutoSaver, shouldUseLocalCopy} from '../../../src/codkid/autosave/auto-saver';
import {createMemoryStore, recordKey} from '../../../src/codkid/autosave/local-store';
import {createSaveSession} from '../../../src/codkid/autosave/save-session';
import {timeAgo} from '../../../src/codkid/autosave/time-ago';
import {ApiError} from '../../../src/codkid/api';

// Manual timers: run them by hand, in time order.
const createClock = () => {
    let time = 1000000;
    let nextId = 1;
    const pending = [];
    return {
        now: () => time,
        timers: {
            set: (fn, ms) => {
                const id = nextId++;
                pending.push({id, at: time + ms, fn});
                return id;
            },
            clear: id => {
                const at = pending.findIndex(t => t.id === id);
                if (at >= 0) pending.splice(at, 1);
            }
        },
        /**
         * Move time forward, running due timers.
         * @param {number} ms - how far.
         */
        advance: ms => {
            const end = time + ms;
            for (;;) {
                pending.sort((a, b) => a.at - b.at);
                if (!pending.length || pending[0].at > end) break;
                const next = pending.shift();
                time = next.at;
                next.fn();
            }
            time = end;
        },
        pendingDelays: () => pending.map(t => t.at - time).sort((a, b) => a - b)
    };
};

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const settle = async () => {
    for (let i = 0; i < 10; i++) await flush(); // eslint-disable-line no-await-in-loop
};

const setup = (opts = {}) => {
    const clock = createClock();
    const store = opts.store || createMemoryStore();
    let online = true;
    let copyNumber = 0;
    const uploads = [];
    let uploadBehaviour = () => Promise.resolve({saveId: 'x', savedAt: new Date(clock.now()).toISOString()});
    const statuses = [];
    const saver = createAutoSaver({
        key: 'k',
        studentId: 's',
        materialId: 'm',
        capture: () => {
            copyNumber++;
            return Promise.resolve({project: new Uint8Array([copyNumber]).buffer, thumbnail: null});
        },
        upload: record => {
            uploads.push(new Uint8Array(record.project)[0]);
            return uploadBehaviour(record);
        },
        store,
        getStep: () => ({index: 1, completed: false}),
        now: clock.now,
        timers: clock.timers,
        isOnline: () => online
    });
    saver.subscribe(status => statuses.push(status));
    return {
        clock, store, saver, uploads, statuses,
        setOnline: value => {
            online = value;
        },
        failUploadsWith: error => {
            uploadBehaviour = () => Promise.reject(error);
        },
        succeedUploads: () => {
            uploadBehaviour = () => Promise.resolve({saveId: 'x', savedAt: new Date(clock.now()).toISOString()});
        }
    };
};

describe('CodKid auto-save (S-07)', () => {
    test('saves 3 s after the last change, not on every change', async () => {
        const t = setup();
        t.saver.markChanged();
        t.clock.advance(2000);
        t.saver.markChanged();
        t.clock.advance(2000);
        expect(t.uploads).toEqual([]);
        t.clock.advance(1000);
        await settle();
        expect(t.uploads).toEqual([1]);
        expect(t.saver.getStatus()).toBe('saved');
        expect(t.statuses).toEqual(['saving', 'saved']);
        const record = await t.store.get('k');
        expect(record.uploaded).toBe(true);
        expect(record.step).toEqual({index: 1, completed: false});
    });

    test('keeps saving at least every 20 s while changes keep coming', async () => {
        const t = setup();
        for (let i = 0; i < 12; i++) {
            t.saver.markChanged();
            t.clock.advance(1900);
        }
        await settle();
        expect(t.uploads.length).toBe(1);
    });

    test('offline: copy kept on the iPad ("Saved on this iPad"), sent when back online', async () => {
        const t = setup();
        t.setOnline(false);
        t.saver.markChanged();
        t.clock.advance(3000);
        await settle();
        expect(t.saver.getStatus()).toBe('local');
        expect(t.uploads).toEqual([]);
        const kept = await t.store.get('k');
        expect(kept.uploaded).toBe(false);
        expect(new Uint8Array(kept.project)[0]).toBe(1);

        // More work while offline: only the newest copy is kept and sent.
        t.saver.markChanged();
        t.clock.advance(3000);
        await settle();
        expect(new Uint8Array((await t.store.get('k')).project)[0]).toBe(2);

        t.setOnline(true);
        await t.saver.handleOnline();
        await settle();
        expect(t.uploads).toEqual([2]);
        expect(t.saver.getStatus()).toBe('saved');
        expect((await t.store.get('k')).uploaded).toBe(true);
    });

    test('API failure: retries with backoff 2 s, 4 s, 8 s …', async () => {
        const t = setup();
        t.failUploadsWith(new ApiError(503, 'http_error'));
        await t.saver.saveNow('auto');
        await settle();
        expect(t.saver.getStatus()).toBe('local');
        expect(t.clock.pendingDelays()).toEqual([2000]);
        t.clock.advance(2000);
        await settle();
        expect(t.uploads).toEqual([1, 1]);
        expect(t.clock.pendingDelays()).toEqual([4000]);
        t.succeedUploads();
        t.clock.advance(4000);
        await settle();
        expect(t.uploads).toEqual([1, 1, 1]);
        expect(t.saver.getStatus()).toBe('saved');
        expect(t.clock.pendingDelays()).toEqual([]);
    });

    test('network error from the client counts as offline and is retried', async () => {
        const t = setup();
        t.failUploadsWith(new ApiError(0, 'offline'));
        await t.saver.saveNow('auto');
        await settle();
        expect(t.saver.getStatus()).toBe('local');
        expect(t.clock.pendingDelays()).toEqual([2000]);
    });

    test('401: keep the copy, stop retrying (it is sent after the next login)', async () => {
        const t = setup();
        t.failUploadsWith(new ApiError(401, 'unauthorized'));
        await t.saver.saveNow('auto');
        await settle();
        expect(t.saver.getStatus()).toBe('local');
        expect(t.clock.pendingDelays()).toEqual([]);
        expect((await t.store.get('k')).uploaded).toBe(false);
    });

    test('400: the server will not take it → "Not saved", no retry, copy kept', async () => {
        const t = setup();
        t.failUploadsWith(new ApiError(400, 'validation_failed'));
        await t.saver.saveNow('auto');
        await settle();
        expect(t.saver.getStatus()).toBe('error');
        expect(t.clock.pendingDelays()).toEqual([]);
        expect(await t.store.get('k')).not.toBeNull();
    });

    test('a save asked for during an upload runs right after it', async () => {
        const t = setup();
        const first = t.saver.saveNow('auto');
        const second = t.saver.saveNow('step'); // asked while the first is busy
        await first;
        await second;
        await settle();
        expect(t.uploads).toEqual([1, 2]);
        expect(t.saver.getLog().map(entry => entry.reason)).toEqual(['step', 'auto']);
        expect(new Uint8Array((await t.store.get('k')).project)[0]).toBe(2);
    });

    test('uploadPending sends a copy left on the iPad (e.g. from before login)', async () => {
        const store = createMemoryStore();
        await store.put({key: 'k', studentId: 's', materialId: 'm', project: new Uint8Array([9]).buffer,
            thumbnail: null, localSavedAt: 5, uploaded: false});
        const t = setup({store});
        await t.saver.uploadPending();
        await settle();
        expect(t.uploads).toEqual([9]);
        expect((await store.get('k')).uploaded).toBe(true);
        await t.saver.uploadPending(); // already sent: nothing
        expect(t.uploads).toEqual([9]);
    });

    test('a capture failure shows "Not saved"', async () => {
        const store = createMemoryStore();
        const saver = createAutoSaver({
            key: 'k', studentId: 's', materialId: 'm', store,
            capture: () => Promise.reject(new Error('vm')),
            upload: () => Promise.resolve({})
        });
        await saver.saveNow('auto');
        expect(saver.getStatus()).toBe('error');
    });
});

describe('CodKid auto-save: which project opens after login', () => {
    const local = {project: new ArrayBuffer(1), uploaded: false, localSavedAt: Date.parse('2026-11-14T10:00:00Z')};
    test('local copy wins when not uploaded and newer than the server', () => {
        expect(shouldUseLocalCopy(local, null)).toBe(true);
        expect(shouldUseLocalCopy(local, {savedAt: '2026-11-14T09:59:00Z'})).toBe(true);
        expect(shouldUseLocalCopy(local, {savedAt: '2026-11-14T10:01:00Z'})).toBe(false);
        expect(shouldUseLocalCopy(Object.assign({}, local, {uploaded: true}), null)).toBe(false);
        expect(shouldUseLocalCopy(null, null)).toBe(false);
    });
});

describe('CodKid save session', () => {
    const lesson = {
        material: {id: 'm1', title: 'T', steps: []},
        starterUrl: 'starter',
        latestSave: {url: 'save', savedAt: '2026-11-14T09:00:00Z'}
    };
    const client = {
        downloadProject: url => Promise.resolve(new Uint8Array([url === 'save' ? 2 : 1]).buffer),
        listSaves: () => Promise.resolve(null)
    };

    test('opens: newer local copy, then the server save, then the starter', async () => {
        const store = createMemoryStore();
        await store.put({key: recordKey('s1', 'm1'), project: new Uint8Array([7]).buffer, uploaded: false,
            localSavedAt: Date.parse('2026-11-14T10:00:00Z')});
        const session = createSaveSession({client, student: {id: 's1'}, store});
        const projects = await session.prepareProjects(lesson);
        expect(projects.map(p => p.kind)).toEqual(['local', 'save', 'starter']);
        expect(new Uint8Array(projects[0].bytes)[0]).toBe(7);
    });

    test('a local copy of another material is not used (R-2)', async () => {
        const store = createMemoryStore();
        await store.put({key: recordKey('s1', 'other'), project: new Uint8Array([7]).buffer, uploaded: false,
            localSavedAt: Date.now()});
        const session = createSaveSession({client, student: {id: 's1'}, store});
        const projects = await session.prepareProjects(lesson);
        expect(projects.map(p => p.kind)).toEqual(['save', 'starter']);
    });

    test('no save yet: only the starter', async () => {
        const session = createSaveSession({client, student: {id: 's1'}, store: createMemoryStore()});
        const projects = await session.prepareProjects(Object.assign({}, lesson, {latestSave: null}));
        expect(projects.map(p => p.kind)).toEqual(['starter']);
    });

    test('history falls back to this session when the API has no list (R-4)', async () => {
        const session = createSaveSession({client, student: {id: 's1'}, store: createMemoryStore()});
        expect(await session.listHistory()).toEqual([]);
        const withApi = createSaveSession({
            client: Object.assign({}, client, {
                listSaves: () => Promise.resolve([{saveId: 'a', savedAt: '2026-11-14T10:00:00Z', kind: 'auto'}])
            }),
            student: {id: 's1'},
            store: createMemoryStore()
        });
        const rows = await withApi.listHistory();
        expect(rows).toEqual([{time: Date.parse('2026-11-14T10:00:00Z'), reason: 'auto', step: null, onIpad: false}]);
    });
});

describe('CodKid time ago', () => {
    test('labels', () => {
        const now = 10 * 24 * 3600 * 1000;
        expect(timeAgo(now - 10000, now)).toEqual({id: 'justNow', n: 0});
        expect(timeAgo(now - (5 * 60000), now)).toEqual({id: 'minAgo', n: 5});
        expect(timeAgo(now - (3 * 3600000), now)).toEqual({id: 'hoursAgo', n: 3});
        expect(timeAgo(now - (2 * 86400000), now)).toEqual({id: 'daysAgo', n: 2});
        expect(timeAgo(now + 5000, now)).toEqual({id: 'justNow', n: 0});
    });
});
