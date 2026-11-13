/**
 * Take a copy of the project from the VM: the .sb3 and a PNG of the stage.
 */

const SNAPSHOT_TIMEOUT_MS = 1500;

const blobToArrayBuffer = blob => {
    if (blob && typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
    });
};

/**
 * @param {string} dataUri - `data:image/png;base64,...`.
 * @returns {?ArrayBuffer} the bytes, or null when it is not a base64 data URI.
 */
const dataUriToArrayBuffer = dataUri => {
    const match = /^data:[^;,]*;base64,(.*)$/.exec(dataUri || '');
    if (!match) return null;
    const text = window.atob(match[1]);
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes.buffer;
};

/**
 * A stage snapshot as PNG bytes, or null (no renderer, or the renderer did not draw in time,
 * e.g. while the tab is hidden).
 * @param {VirtualMachine} vm - the VM.
 * @returns {Promise.<?ArrayBuffer>} PNG bytes.
 */
const captureThumbnail = vm => new Promise(resolve => {
    if (!vm.renderer || typeof vm.renderer.requestSnapshot !== 'function') {
        resolve(null);
        return;
    }
    const timer = setTimeout(() => resolve(null), SNAPSHOT_TIMEOUT_MS);
    vm.renderer.requestSnapshot(dataUri => {
        clearTimeout(timer);
        try {
            resolve(dataUriToArrayBuffer(dataUri));
        } catch (e) {
            resolve(null);
        }
    });
});

/**
 * @param {VirtualMachine} vm - the VM.
 * @returns {function(): Promise.<{project: ArrayBuffer, thumbnail: ?ArrayBuffer}>} capture function.
 */
const createVmCapture = vm => () => Promise.all([
    vm.saveProjectSb3().then(blobToArrayBuffer),
    captureThumbnail(vm)
]).then(([project, thumbnail]) => ({project, thumbnail}));

export {createVmCapture, dataUriToArrayBuffer};
