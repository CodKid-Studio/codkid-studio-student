/**
 * Step guide state (S-06): which step of the material the child is on.
 *
 * The top bar (step dots) and the step card (under the stage) are in different parts of the
 * upstream GUI tree, so they share this small store.
 *
 * "Step position is saved with the work": the contract has no field for it yet
 * (docs/api-requests.md R-3), so it is kept on this iPad (localStorage, per student + material).
 */

const keyOf = (studentId, materialId) => `codkid.step.${studentId}.${materialId}`;

const clamp = (value, count) => {
    if (count === 0) return 0;
    const n = Math.floor(Number(value));
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(n, count - 1);
};

/**
 * @param {object} params - inputs.
 * @param {Array.<{text: string, hints: Array.<string>}>} params.steps - the material's steps.
 * @param {string} params.studentId - who.
 * @param {string} params.materialId - which material.
 * @param {Storage} [params.storage] - defaults to window.localStorage.
 * @returns {object} the store.
 */
const createStepStore = ({steps, studentId, materialId, storage}) => {
    const store = typeof storage === 'undefined' ?
        (typeof window === 'object' ? window.localStorage : null) : storage;
    const list = Array.isArray(steps) ? steps : [];
    const key = keyOf(studentId, materialId);
    const listeners = [];

    let saved = null;
    try {
        saved = store ? JSON.parse(store.getItem(key)) : null;
    } catch (e) {
        saved = null;
    }
    let state = {
        index: clamp(saved && saved.index, list.length),
        completed: !!(saved && saved.completed) && list.length > 0
    };

    const persist = () => {
        try {
            if (store) store.setItem(key, JSON.stringify(state));
        } catch (e) {
            // not remembered on this iPad; the child keeps working
        }
    };
    const set = (next, reason) => {
        const changed = next.index !== state.index || next.completed !== state.completed;
        state = next;
        if (!changed) return;
        persist();
        listeners.slice().forEach(listener => listener(state, reason));
    };

    return {
        steps: list,
        /** @returns {boolean} true when the material has no steps ("Free build"). */
        isFreeBuild: () => list.length === 0,
        /** @returns {{index: number, completed: boolean}} the current state. */
        getState: () => state,
        /** @returns {?object} the current step, or null in free build. */
        getStep: () => (list.length ? list[state.index] : null),
        isLast: () => list.length > 0 && state.index === list.length - 1,
        next: () => {
            if (state.index < list.length - 1) set({index: state.index + 1, completed: state.completed}, 'next');
        },
        back: () => {
            if (state.index > 0) set({index: state.index - 1, completed: false}, 'back');
        },
        /** "Done!" on the last step. */
        finish: () => {
            if (list.length > 0 && state.index === list.length - 1) set({index: state.index, completed: true}, 'done');
        },
        /**
         * @param {function({index: number, completed: boolean}, string)} listener - called on change,
         *   with the reason: next, back or done.
         * @returns {function} call it to stop listening.
         */
        subscribe: listener => {
            listeners.push(listener);
            return () => {
                const at = listeners.indexOf(listener);
                if (at >= 0) listeners.splice(at, 1);
            };
        }
    };
};

/**
 * Step dot kinds for the top bar.
 * @param {number} count - number of steps.
 * @param {{index: number, completed: boolean}} state - step state.
 * @returns {Array.<string>} one of done, current, todo per step.
 */
const stepDots = (count, state) => {
    const dots = [];
    for (let i = 0; i < count; i++) {
        if (state.completed || i < state.index) dots.push('done');
        else if (i === state.index) dots.push('current');
        else dots.push('todo');
    }
    return dots;
};

export {createStepStore, keyOf as stepStorageKey, stepDots};
