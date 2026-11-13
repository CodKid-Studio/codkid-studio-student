/**
 * CodKid save session (S-07): connects the auto-saver to the lesson, the VM, the step guide and
 * the browser (online / tab hidden / page closing). One per signed-in child.
 */
import log from '../../lib/log';
import {chooseServerProject} from '../lesson/lesson-session';
import {createAutoSaver, shouldUseLocalCopy} from './auto-saver';
import {createVmCapture} from './capture';
import {createIndexedDbStore, recordKey} from './local-store';

const SB3_TYPE = 'application/x.scratch.sb3';

/**
 * @param {object} params - inputs.
 * @param {object} params.client - API client.
 * @param {{id: string}} params.student - who is signed in.
 * @param {object} [params.store] - local store (default: IndexedDB).
 * @param {object} [params.saverOptions] - extra auto-saver options (tests).
 * @returns {object} the save session.
 */
const createSaveSession = ({client, student, store, saverOptions}) => {
    const localStore = store || createIndexedDbStore();
    let saver = null;
    let lesson = null;
    let status = 'idle';
    const statusListeners = [];
    const detachers = [];

    const setStatus = next => {
        status = next;
        statusListeners.slice().forEach(listener => listener(next));
    };

    const upload = record => client.saveCurrentProject({
        project: new Blob([record.project], {type: SB3_TYPE}),
        thumbnail: record.thumbnail ? new Blob([record.thumbnail], {type: 'image/png'}) : null
    });

    return {
        /**
         * Download what the lesson gate should open, in order. The copy on this iPad comes first
         * when it is newer than the server's and was never uploaded.
         * @param {object} bundle - the lesson bundle.
         * @returns {Promise.<Array.<{kind: string, bytes: ArrayBuffer}>>} projects to try.
         */
        prepareProjects: bundle => {
            lesson = bundle;
            const key = recordKey(student.id, bundle.material.id);
            const server = chooseServerProject(bundle);
            const download = choice => client.downloadProject(choice.url)
                .then(bytes => ({kind: choice.kind, savedAt: choice.savedAt, bytes}));
            return localStore.get(key).catch(() => null)
                .then(local => {
                    const useLocal = shouldUseLocalCopy(local, bundle.latestSave);
                    const downloads = [download(server)];
                    if (server.kind !== 'starter') {
                        downloads.push(download({kind: 'starter', url: bundle.starterUrl, savedAt: null}));
                    }
                    return Promise.all(downloads).then(projects => (useLocal ?
                        [{kind: 'local',
                            savedAt: new Date(local.localSavedAt).toISOString(),
                            bytes: local.project}].concat(projects) :
                        projects));
                });
        },

        /**
         * Start auto-saving once the project is in the VM.
         * @param {VirtualMachine} vm - the VM.
         * @param {object} stepStore - the step guide store.
         */
        attach: (vm, stepStore) => {
            if (saver || !lesson) return;
            saver = createAutoSaver(Object.assign({
                key: recordKey(student.id, lesson.material.id),
                studentId: student.id,
                materialId: lesson.material.id,
                capture: createVmCapture(vm),
                upload,
                store: localStore,
                getStep: () => (stepStore ? stepStore.getState() : null),
                onError: error => log.warn('CodKid auto-save: could not take a copy of the project', error)
            }, saverOptions));
            detachers.push(saver.subscribe(setStatus));
            setStatus('saved');

            const handleChange = () => saver.markChanged();
            vm.on('PROJECT_CHANGED', handleChange);
            detachers.push(() => vm.removeListener('PROJECT_CHANGED', handleChange));

            // Save on every step change ("step position is saved with the work").
            if (stepStore) {
                detachers.push(stepStore.subscribe((state, reason) => {
                    saver.saveNow(reason === 'back' ? 'auto' : 'step');
                }));
            }

            if (typeof window === 'object') {
                const handleOnline = () => saver.handleOnline();
                const handleHidden = () => {
                    if (document.visibilityState === 'hidden' && saver.hasUnsavedChanges()) saver.saveNow('hidden');
                };
                const handlePageHide = () => {
                    if (saver.hasUnsavedChanges()) saver.saveNow('hidden');
                };
                window.addEventListener('online', handleOnline);
                document.addEventListener('visibilitychange', handleHidden);
                window.addEventListener('pagehide', handlePageHide);
                detachers.push(() => {
                    window.removeEventListener('online', handleOnline);
                    document.removeEventListener('visibilitychange', handleHidden);
                    window.removeEventListener('pagehide', handlePageHide);
                });
            }
            // A copy from this iPad that was opened at login is sent now.
            saver.uploadPending();
        },

        /**
         * Save what is not saved yet (logout). Resolves after the copy is on the iPad and the
         * upload was tried, or after `timeoutMs`.
         * @param {string} reason - why.
         * @param {number} [timeoutMs] - max wait.
         * @returns {Promise} done.
         */
        flush: (reason, timeoutMs = 5000) => {
            if (!saver) return Promise.resolve();
            const work = saver.hasUnsavedChanges() ? saver.saveNow(reason) : saver.uploadPending();
            return Promise.race([
                work,
                new Promise(resolve => setTimeout(resolve, timeoutMs))
            ]).catch(error => log.warn('CodKid auto-save: flush failed', error));
        },

        /** @returns {string} the auto-save status. */
        getStatus: () => status,
        /**
         * @param {function(string)} listener - status listener.
         * @returns {function} call it to stop listening.
         */
        subscribeStatus: listener => {
            statusListeners.push(listener);
            return () => {
                const at = statusListeners.indexOf(listener);
                if (at >= 0) statusListeners.splice(at, 1);
            };
        },

        /**
         * The save history for "My saves": from the API when it has the endpoint
         * (docs/api-requests.md R-4), else the saves made on this iPad in this session.
         * Saves still waiting on this iPad are always listed first.
         * @returns {Promise.<Array.<{time: number, reason: string, step: ?object, onIpad: boolean}>>} rows.
         */
        listHistory: () => {
            const sessionLog = saver ? saver.getLog() : [];
            const waiting = sessionLog.filter(entry => !entry.uploaded).map(entry => ({
                time: entry.localSavedAt, reason: entry.reason, step: entry.step, onIpad: true
            }));
            return client.listSaves()
                .catch(() => null)
                .then(saves => {
                    if (saves === null) {
                        return waiting.concat(sessionLog.filter(entry => entry.uploaded).map(entry => ({
                            time: entry.localSavedAt, reason: entry.reason, step: entry.step, onIpad: false
                        })));
                    }
                    return waiting.concat(saves.map(save => ({
                        time: Date.parse(save.savedAt),
                        reason: save.kind === 'step' ? 'step' : 'auto',
                        step: typeof save.step === 'number' ? {index: save.step} : null,
                        onIpad: false
                    })));
                });
        },

        detach: () => {
            detachers.splice(0).forEach(fn => fn());
            if (saver) saver.dispose();
            saver = null;
        }
    };
};

export {createSaveSession};
