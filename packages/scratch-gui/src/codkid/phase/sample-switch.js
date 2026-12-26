/**
 * Swaps the student's work and the finished game (the lesson's sample) in the one editor VM, for
 * `play` mode (S-15). The work is kept in memory while the game is open and comes back unchanged.
 */
import {StudentApiError} from '../api/student-api';

class SampleSwitch {
    /**
     * @param {object} api - from createStudentApi()
     * @param {function(): Promise<object>} whenEditorReady - see editor/editor-bridge.jsx
     */
    constructor (api, whenEditorReady) {
        this.api = api;
        this.whenEditorReady = whenEditorReady;
        this.work = null; // the student's .sb3 while the game is open
        this.wanted = false;
        this.queue = Promise.resolve();
    }

    /**
     * Switches run one after another; one that is no longer wanted is skipped.
     * @param {boolean} play - true for the finished game, false for the student's work
     * @returns {Promise} resolves when the switch is done; rejects when it failed (call again to retry)
     */
    show (play) {
        this.wanted = play;
        const run = () => {
            if (this.wanted !== play) return null;
            return play ? this.openSample() : this.openWork();
        };
        this.queue = this.queue.then(run, run);
        return this.queue;
    }

    async openSample () {
        if (this.work) return;
        const editor = await this.whenEditorReady();
        // The URLs of the first bundle may be too old by now, so ask again.
        const {sampleUrl} = await this.api.getLesson();
        if (!sampleUrl) throw new StudentApiError('no_sample', 0);
        const sample = await this.api.downloadProject(sampleUrl);
        editor.vm.stopAll();
        const work = await (await editor.vm.saveProjectSb3()).arrayBuffer();
        // From here the VM may hold the game: keep the work first.
        this.work = work;
        editor.onSetFullScreen(false);
        editor.onSetPlayer(true);
        try {
            await editor.vm.loadProject(sample);
        } catch (e) {
            await this.openWork();
            throw e;
        }
    }

    async openWork () {
        if (!this.work) return;
        const editor = await this.whenEditorReady();
        editor.vm.stopAll();
        await editor.vm.loadProject(this.work);
        this.work = null;
        editor.onSetFullScreen(false);
        editor.onSetPlayer(false);
    }
}

export default SampleSwitch;
