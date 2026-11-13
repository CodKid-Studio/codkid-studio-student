/**
 * CodKid auto-save (S-07). Pure logic: no VM, no DOM. The save session (save-session.js) gives
 * it `capture` (VM → bytes) and `upload` (API), and tests give it fakes.
 *
 * Rules:
 * - Save a few seconds after the last change (debounce), but at least every `maxWaitMs` while
 *   changes keep coming (e.g. a running project that keeps moving sprites).
 * - Every save is written to this iPad first, then uploaded. Status: saving → saved, or
 *   "local" (Saved on this iPad) when the upload fails.
 * - Failed uploads are retried with backoff (2 s, 4 s, … 60 s), and right away when the
 *   browser comes back online. Only the newest copy is kept and sent.
 * - 401: stop retrying (the app goes back to login; the copy stays on the iPad and is sent
 *   after the next login). 400: the server will never take this copy → status "error".
 */
import {ERROR_CODES} from '../api/contract';

const STATUSES = ['idle', 'saving', 'saved', 'local', 'error'];

const DEFAULTS = {
    debounceMs: 3000,
    maxWaitMs: 20000,
    retryMinMs: 2000,
    retryMaxMs: 60000
};

/**
 * @param {object} options - see below.
 * @param {string} options.key - local store key (student + material).
 * @param {string} options.studentId - who.
 * @param {string} options.materialId - which material.
 * @param {function(): Promise.<{project: ArrayBuffer, thumbnail: ?ArrayBuffer}>} options.capture - take a copy.
 * @param {function(object): Promise.<{saveId: string, savedAt: string}>} options.upload - send a record.
 * @param {object} options.store - local store (local-store.js).
 * @param {function(): ?object} [options.getStep] - step state saved with the copy.
 * @param {function(): number} [options.now] - clock.
 * @param {function(): boolean} [options.isOnline] - network state.
 * @param {{set: function, clear: function}} [options.timers] - setTimeout / clearTimeout.
 * @returns {object} the auto-saver.
 */
const createAutoSaver = options => {
    const settings = Object.assign({}, DEFAULTS, options);
    const {key, studentId, materialId, capture, upload, store} = settings;
    const now = settings.now || (() => Date.now());
    const isOnline = settings.isOnline || (() => typeof navigator !== 'object' || navigator.onLine !== false);
    const timers = settings.timers || {
        set: (fn, ms) => setTimeout(fn, ms),
        clear: id => clearTimeout(id)
    };
    const getStep = settings.getStep || (() => null);

    let status = 'idle';
    let disposed = false;
    let busy = null; // the running save/upload promise
    let queued = null; // reason of a save asked for while busy
    let dirtySince = null;
    let debounceTimer = null;
    let retryTimer = null;
    let retryDelay = settings.retryMinMs;
    let stopRetrying = false;
    const listeners = [];
    const log = [];

    const setStatus = next => {
        if (next === status) return;
        status = next;
        listeners.slice().forEach(listener => listener(status));
    };

    const clearDebounce = () => {
        if (debounceTimer !== null) timers.clear(debounceTimer);
        debounceTimer = null;
    };

    const clearRetry = () => {
        if (retryTimer !== null) timers.clear(retryTimer);
        retryTimer = null;
    };

    const scheduleRetry = () => {
        clearRetry();
        if (disposed || stopRetrying) return;
        const delay = retryDelay;
        retryDelay = Math.min(retryDelay * 2, settings.retryMaxMs);
        retryTimer = timers.set(() => {
            retryTimer = null;
            uploadPending(); // eslint-disable-line no-use-before-define
        }, delay);
    };

    const markLogUploaded = record => {
        log.forEach(entry => {
            if (entry.localSavedAt <= record.localSavedAt) entry.uploaded = true;
        });
    };

    /**
     * Upload a stored record; keep it on the iPad on failure.
     * @param {object} record - from the local store.
     * @returns {Promise} done (never rejects).
     */
    const uploadRecord = record => {
        if (!isOnline()) {
            setStatus('local');
            scheduleRetry();
            return Promise.resolve();
        }
        setStatus('saving');
        return Promise.resolve()
            .then(() => upload(record))
            .then(result => {
                retryDelay = settings.retryMinMs;
                clearRetry();
                markLogUploaded(record);
                // Mark as uploaded only if no newer copy was written meanwhile.
                return store.get(key).then(current => {
                    if (current && current.localSavedAt === record.localSavedAt) {
                        return store.put(Object.assign({}, current, {
                            uploaded: true, serverSavedAt: result && result.savedAt
                        }));
                    }
                })
                    .catch(() => null)
                    .then(() => setStatus('saved'));
            })
            .catch(error => {
                const code = error && error.code;
                if (error && error.status === 401) {
                    stopRetrying = true;
                    setStatus('local');
                } else if (error && error.status === 400 && code !== ERROR_CODES.RATE_LIMITED) {
                    setStatus('error');
                } else {
                    setStatus('local');
                    scheduleRetry();
                }
            });
    };

    const runExclusive = task => {
        busy = task().then(() => {
            busy = null;
            if (queued && !disposed) {
                const reason = queued;
                queued = null;
                return saveNow(reason); // eslint-disable-line no-use-before-define
            }
        });
        return busy;
    };

    /**
     * Save now: copy → this iPad → upload.
     * @param {string} [reason] - auto, step, logout, hidden.
     * @returns {Promise} resolves when the copy is on the iPad and the upload was tried.
     */
    const saveNow = reason => {
        if (disposed) return Promise.resolve();
        clearDebounce();
        if (busy) {
            queued = reason || 'auto';
            return busy;
        }
        return runExclusive(() => {
            dirtySince = null;
            setStatus('saving');
            return Promise.resolve()
                .then(() => capture())
                .then(copy => {
                    const record = {
                        key,
                        studentId,
                        materialId,
                        project: copy.project,
                        thumbnail: copy.thumbnail || null,
                        step: getStep(),
                        localSavedAt: now(),
                        uploaded: false,
                        serverSavedAt: null
                    };
                    log.unshift({localSavedAt: record.localSavedAt,
                        reason: reason || 'auto',
                        step: record.step,
                        uploaded: false});
                    return store.put(record)
                        .catch(() => null) // the upload still goes ahead
                        .then(() => uploadRecord(record));
                })
                .catch(error => {
                    if (settings.onError) settings.onError(error);
                    setStatus('error');
                });
        });
    };

    /**
     * Upload the copy on this iPad if it was not sent yet (retry, back online, after login).
     * @returns {Promise} done.
     */
    const uploadPending = () => {
        if (disposed || busy) return busy || Promise.resolve();
        return runExclusive(() => store.get(key)
            .then(record => {
                if (record && !record.uploaded) return uploadRecord(record);
            })
            .catch(() => null));
    };

    return {
        /** @returns {string} one of STATUSES. */
        getStatus: () => status,
        /** @returns {Array.<object>} saves made in this session, newest first. */
        getLog: () => log.map(entry => Object.assign({}, entry)),
        /**
         * @param {function(string)} listener - called with the new status.
         * @returns {function} call it to stop listening.
         */
        subscribe: listener => {
            listeners.push(listener);
            return () => {
                const at = listeners.indexOf(listener);
                if (at >= 0) listeners.splice(at, 1);
            };
        },
        /** The project changed: save after a quiet moment. */
        markChanged: () => {
            if (disposed) return;
            const time = now();
            if (dirtySince === null) dirtySince = time;
            clearDebounce();
            const wait = Math.max(0, Math.min(settings.debounceMs, (dirtySince + settings.maxWaitMs) - time));
            debounceTimer = timers.set(() => {
                debounceTimer = null;
                saveNow('auto');
            }, wait);
        },
        /** @returns {boolean} whether there are changes not copied yet. */
        hasUnsavedChanges: () => dirtySince !== null,
        saveNow,
        uploadPending,
        /**
         * Back online: try now instead of waiting for the backoff.
         * @returns {Promise} done.
         */
        handleOnline: () => {
            if (stopRetrying || disposed) return Promise.resolve();
            retryDelay = settings.retryMinMs;
            clearRetry();
            return uploadPending();
        },
        dispose: () => {
            disposed = true;
            clearDebounce();
            clearRetry();
            listeners.length = 0;
        }
    };
};

/**
 * Which project to open after login (S-07 "never lose work"): the copy on this iPad wins when it
 * was not uploaded and is newer than the server's latest save.
 * @param {?object} local - the local record for this student + material.
 * @param {?{savedAt: string}} latestSave - from the lesson bundle.
 * @returns {boolean} whether to open the local copy.
 */
const shouldUseLocalCopy = (local, latestSave) => {
    if (!local || local.uploaded || !local.project) return false;
    if (!latestSave) return true;
    const serverTime = Date.parse(latestSave.savedAt);
    return !(serverTime >= local.localSavedAt);
};

export {STATUSES, createAutoSaver, shouldUseLocalCopy};
