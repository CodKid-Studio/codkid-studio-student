/**
 * Saves the student's work by itself (S-07): some seconds after a change, and right away when the
 * app asks for it (a new phase, sharing, leaving the app). A failed save is tried again later.
 */

const IDLE_MS = 3000;
// The API allows 120 saves a minute for a whole classroom behind one address: 30 iPads x 4.
const INTERVAL_MS = 20000;

const dataUrlToBlob = dataUrl => {
    const [head, data] = dataUrl.split(',');
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
    return new Blob([bytes], {type: /:(.*?);/.exec(head)[1]});
};

/**
 * @param {object} vm - the VM
 * @returns {?Blob} a PNG of the stage, or null when there is none (a save works without it)
 */
const takeThumbnail = vm => {
    try {
        let dataUrl = null;
        vm.renderer.requestSnapshot(url => {
            dataUrl = url;
        });
        vm.renderer.draw(); // calls back before it returns
        return dataUrlToBlob(dataUrl);
    } catch {
        return null;
    }
};

class AutoSave {
    /**
     * @param {object} options - options
     * @param {object} options.api - from createStudentApi()
     * @param {string} options.materialId - the material of the open lesson
     * @param {object} options.projectSwitch - ProjectSwitch, so a friend's game is never saved
     * @param {number} [options.idleMs] - wait after a change
     * @param {number} [options.intervalMs] - least time between two automatic saves
     */
    constructor ({api, materialId, projectSwitch, idleMs = IDLE_MS, intervalMs = INTERVAL_MS}) {
        this.api = api;
        this.materialId = materialId;
        this.projectSwitch = projectSwitch;
        this.idleMs = idleMs;
        this.intervalMs = intervalMs;
        this.dirty = false;
        this.lastTry = -Infinity;
        this.stopped = false;
        this.timer = null;
        this.handleChange = this.handleChange.bind(this);
    }
    start (vm) {
        this.vm = vm;
        vm.on('PROJECT_CHANGED', this.handleChange);
    }
    stop () {
        this.stopped = true;
        clearTimeout(this.timer);
        if (this.vm) this.vm.removeListener('PROJECT_CHANGED', this.handleChange);
    }
    handleChange () {
        if (this.projectSwitch.work) return; // a game is open
        this.dirty = true;
        this.schedule();
    }
    schedule () {
        if (this.timer || this.stopped) return;
        const wait = Math.max(this.idleMs, this.lastTry + this.intervalMs - Date.now());
        this.timer = setTimeout(() => {
            this.save().catch(() => {}); // save() has scheduled the next try
        }, wait);
    }
    /**
     * @param {boolean} [force] - save even without changes, so there is something to share
     * @returns {Promise} resolves when the work is saved or had no changes; rejects when it failed
     */
    save (force = false) {
        clearTimeout(this.timer);
        this.timer = null;
        if (this.stopped || !(this.dirty || force)) return Promise.resolve();
        return this.projectSwitch.withWork(async ({vm}) => {
            this.lastTry = Date.now();
            this.dirty = false;
            try {
                await this.upload(vm);
            } catch (e) {
                this.dirty = true;
                throw e;
            }
        }).then(
            ran => {
                if (!ran && this.dirty) this.schedule();
            },
            e => {
                this.schedule();
                throw e;
            }
        );
    }
    async upload (vm) {
        const project = await vm.saveProjectSb3();
        const thumbnail = takeThumbnail(vm);
        // The API saves to the lesson that is running now. When the teacher has just started another
        // material, this work must not become the save of that one.
        const {materialId} = await this.api.getPhase();
        if (materialId !== this.materialId || this.stopped) return;
        await this.api.saveProject(project, thumbnail);
    }
}

export {AutoSave as default, dataUrlToBlob};
