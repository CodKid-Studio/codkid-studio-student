/**
 * Swaps the student's work and a game to play (the finished game of the lesson, or a friend's
 * work) in the one editor VM (S-15, S-12). The work is kept in memory while a game is open and
 * comes back unchanged.
 */

/**
 * @typedef {object} Game
 * @property {string} key - which game it is
 * @property {function(): Promise<string>} getUrl - gets a fresh signed URL of its .sb3
 */

class ProjectSwitch {
    /**
     * @param {object} api - from createStudentApi()
     * @param {function(): Promise<object>} whenEditorReady - see editor/editor-bridge.jsx
     */
    constructor (api, whenEditorReady) {
        this.api = api;
        this.whenEditorReady = whenEditorReady;
        this.work = null; // the student's .sb3 while a game is open
        this.openKey = null; // the open game, or null
        this.wanted = null;
        this.queue = Promise.resolve();
    }

    // Tasks run one after another, also after a failed one.
    enqueue (task) {
        this.queue = this.queue.then(task, task);
        return this.queue;
    }

    /**
     * A switch that is no longer wanted when its turn comes is skipped.
     * @param {?Game} game - the game to open, or null for the student's work
     * @returns {Promise} resolves when the switch is done; rejects when it failed (call again to retry)
     */
    show (game) {
        const key = game ? game.key : null;
        this.wanted = key;
        return this.enqueue(() => {
            if (this.wanted !== key) return null;
            return game ? this.openGame(game) : this.openWork();
        });
    }

    /**
     * Do something with the student's work in the VM, never in the middle of a switch.
     * @param {function(object): Promise} task - gets the editor
     * @returns {Promise<boolean>} false when a game is open, so the task did not run
     */
    withWork (task) {
        return this.enqueue(async () => {
            if (this.work) return false;
            await task(await this.whenEditorReady());
            return true;
        });
    }

    async openGame ({key, getUrl}) {
        if (this.openKey === key) return;
        const editor = await this.whenEditorReady();
        const game = await this.api.downloadProject(await getUrl());
        editor.vm.stopAll();
        // From the next load on the VM holds a game: keep the work first.
        if (!this.work) this.work = await (await editor.vm.saveProjectSb3()).arrayBuffer();
        editor.onSetFullScreen(false);
        editor.onSetPlayer(true);
        try {
            this.openKey = null;
            await editor.vm.loadProject(game);
            this.openKey = key;
        } catch (e) {
            await this.openWork();
            throw e;
        }
    }

    async openWork () {
        if (!this.work) return;
        const editor = await this.whenEditorReady();
        editor.vm.stopAll();
        this.openKey = null;
        await editor.vm.loadProject(this.work);
        this.work = null;
        editor.onSetFullScreen(false);
        editor.onSetPlayer(false);
    }
}

export default ProjectSwitch;
