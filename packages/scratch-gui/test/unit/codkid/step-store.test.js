import {createStepStore, stepDots, stepStorageKey} from '../../../src/codkid/shell/step-store';

const memoryStorage = () => {
    const data = {};
    return {
        getItem: key => (key in data ? data[key] : null),
        setItem: (key, value) => {
            data[key] = String(value);
        },
        data
    };
};

const STEPS = [{text: 'a', hints: []}, {text: 'b', hints: ['h']}, {text: 'c', hints: []}];

describe('CodKid step guide (S-06)', () => {
    test('next / back / done, with change reasons', () => {
        const store = createStepStore({steps: STEPS, studentId: 's', materialId: 'm', storage: memoryStorage()});
        const reasons = [];
        store.subscribe((state, reason) => reasons.push(`${reason}:${state.index}:${state.completed}`));
        expect(store.getState()).toEqual({index: 0, completed: false});
        store.back(); // nothing before step 1
        store.next();
        store.next();
        store.next(); // nothing after the last step
        expect(store.isLast()).toBe(true);
        store.finish();
        store.finish(); // no change, no event
        store.back();
        expect(reasons).toEqual(['next:1:false', 'next:2:false', 'done:2:true', 'back:1:false']);
        expect(store.getStep().text).toBe('b');
    });

    test('finish only on the last step', () => {
        const store = createStepStore({steps: STEPS, studentId: 's', materialId: 'm', storage: memoryStorage()});
        store.finish();
        expect(store.getState().completed).toBe(false);
    });

    test('position is kept on this iPad per student + material', () => {
        const storage = memoryStorage();
        const first = createStepStore({steps: STEPS, studentId: 's', materialId: 'm', storage});
        first.next();
        expect(JSON.parse(storage.getItem(stepStorageKey('s', 'm')))).toEqual({index: 1, completed: false});
        expect(createStepStore({steps: STEPS, studentId: 's', materialId: 'm', storage}).getState().index).toBe(1);
        expect(createStepStore({steps: STEPS, studentId: 'other', materialId: 'm', storage}).getState().index)
            .toBe(0);
    });

    test('a saved position past the end (fewer steps now) is clamped', () => {
        const storage = memoryStorage();
        storage.setItem(stepStorageKey('s', 'm'), JSON.stringify({index: 9, completed: false}));
        expect(createStepStore({steps: STEPS, studentId: 's', materialId: 'm', storage}).getState().index).toBe(2);
        storage.setItem(stepStorageKey('s', 'm'), '{broken');
        expect(createStepStore({steps: STEPS, studentId: 's', materialId: 'm', storage}).getState().index).toBe(0);
    });

    test('no steps → free build', () => {
        const store = createStepStore({steps: [], studentId: 's', materialId: 'm', storage: null});
        expect(store.isFreeBuild()).toBe(true);
        expect(store.getStep()).toBeNull();
        store.next();
        store.finish();
        expect(store.getState()).toEqual({index: 0, completed: false});
    });

    test('step dots', () => {
        expect(stepDots(3, {index: 1, completed: false})).toEqual(['done', 'current', 'todo']);
        expect(stepDots(3, {index: 2, completed: true})).toEqual(['done', 'done', 'done']);
        expect(stepDots(0, {index: 0, completed: false})).toEqual([]);
    });
});
