/**
 * Lets the teacher see the screens of the class (O-18): sends a small picture of the stage and the
 * current step every 10 seconds. The API keeps only the latest one. Nothing else leaves the device.
 */

const INTERVAL_MS = 10000;
const WIDTH = 480;
const HEIGHT = 360;
const QUALITY = 0.6;

/**
 * @param {object} vm - the VM
 * @returns {Promise<?Blob>} a small JPEG of the stage, or null when there is none
 */
const takeStagePicture = vm => new Promise(resolve => {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = WIDTH;
        canvas.height = HEIGHT;
        // The WebGL picture can only be read right after it was drawn.
        vm.renderer.draw();
        canvas.getContext('2d').drawImage(vm.renderer.canvas, 0, 0, WIDTH, HEIGHT);
        canvas.toBlob(resolve, 'image/jpeg', QUALITY);
    } catch {
        resolve(null);
    }
});

class StageShare {
    /**
     * @param {object} options - options
     * @param {object} options.api - from createStudentApi()
     * @param {function(): number} options.getStep - the current step, from 0
     * @param {number} [options.intervalMs] - time between two pictures
     * @param {function(object): Promise<?Blob>} [options.takePicture] - for tests
     */
    constructor ({api, getStep, intervalMs = INTERVAL_MS, takePicture = takeStagePicture}) {
        this.api = api;
        this.getStep = getStep;
        this.intervalMs = intervalMs;
        this.takePicture = takePicture;
        this.stopped = false;
        this.timer = null;
        this.send = this.send.bind(this);
    }
    start (vm) {
        this.vm = vm;
        this.send();
    }
    stop () {
        this.stopped = true;
        clearTimeout(this.timer);
    }
    async send () {
        try {
            const picture = document.visibilityState === 'hidden' ? null : await this.takePicture(this.vm);
            if (picture && !this.stopped) await this.api.sendScreen(picture, this.getStep());
        } catch { /* only the latest picture counts: the next one comes soon */ }
        if (!this.stopped) this.timer = setTimeout(this.send, this.intervalMs);
    }
}

export {StageShare as default, takeStagePicture};
