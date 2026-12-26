import flow, {
    initialState, canGoBack,
    STEP_CLASS, STEP_NAME, STEP_PICTURES,
    STATUS_READY, STATUS_LOADING, STATUS_CHECKING, STATUS_OFFLINE,
    LOAD_START, CLASSES_LOADED, STUDENTS_LOADED, LOAD_FAILED, PICK_CLASS, PICK_STUDENT,
    TAP_PICTURE, CLEAR_PICTURES, LOGIN_REJECTED, BACK
} from '../../../src/codkid/login/login-flow';
import sampleLoginSource from '../../../src/codkid/login/sample-login-source';
import {
    getLoginSource, isLoginSource, resetLoginSource, setLoginSource
} from '../../../src/codkid/login/login-source';
import {LOGIN_PICTURES, PICTURE_IDS} from '../../../src/codkid/login/pictures';
import {
    clearSession, getSession, setSession, shouldShowLogin, subscribeSession
} from '../../../src/codkid/login/session';

const run = (...actions) => actions.reduce(flow, initialState);

const classes = [{id: 'c1', name: 'Class 3A'}];
const students = [{id: 's1', firstName: 'Mia', displayColor: '#e5527a'}];

const atPictures = () => run(
    {type: CLASSES_LOADED, classes},
    {type: PICK_CLASS, classId: 'c1'},
    {type: STUDENTS_LOADED, classId: 'c1', students},
    {type: PICK_STUDENT, studentId: 's1'}
);

describe('CodKid login flow (S-01)', () => {
    test('starts on the class step, loading', () => {
        expect(initialState.step).toBe(STEP_CLASS);
        expect(initialState.status).toBe(STATUS_LOADING);
        expect(canGoBack(initialState)).toBe(false);
    });

    test('class → name → pictures', () => {
        let state = run({type: CLASSES_LOADED, classes});
        expect(state.status).toBe(STATUS_READY);
        state = flow(state, {type: PICK_CLASS, classId: 'c1'});
        expect(state).toMatchObject({step: STEP_NAME, classId: 'c1', status: STATUS_LOADING});
        state = flow(state, {type: STUDENTS_LOADED, classId: 'c1', students});
        expect(state).toMatchObject({step: STEP_NAME, students, status: STATUS_READY});
        state = flow(state, {type: PICK_STUDENT, studentId: 's1'});
        expect(state).toMatchObject({step: STEP_PICTURES, studentId: 's1', picks: []});
    });

    test('ignores taps while a list is loading', () => {
        const state = flow(initialState, {type: PICK_CLASS, classId: 'c1'});
        expect(state.step).toBe(STEP_CLASS);
    });

    test('ignores a late student list for a class the child left', () => {
        let state = run({type: CLASSES_LOADED, classes}, {type: PICK_CLASS, classId: 'c1'}, {type: BACK});
        state = flow(state, {type: STUDENTS_LOADED, classId: 'c1', students});
        expect(state.step).toBe(STEP_CLASS);
        expect(state.students).toEqual([]);
    });

    test('counts picks and starts checking at 3', () => {
        let state = atPictures();
        state = flow(state, {type: TAP_PICTURE, pictureId: 'cat'});
        state = flow(state, {type: TAP_PICTURE, pictureId: 'star'});
        expect(state.picks).toEqual(['cat', 'star']);
        expect(state.status).toBe(STATUS_READY);
        state = flow(state, {type: TAP_PICTURE, pictureId: 'apple'});
        expect(state.picks).toEqual(['cat', 'star', 'apple']);
        expect(state.status).toBe(STATUS_CHECKING);
        expect(canGoBack(state)).toBe(false);
        // A 4th tap while checking does nothing.
        expect(flow(state, {type: TAP_PICTURE, pictureId: 'sun'})).toBe(state);
    });

    test('a wrong answer clears the picks and shows the error', () => {
        let state = atPictures();
        ['cat', 'dog', 'sun'].forEach(pictureId => {
            state = flow(state, {type: TAP_PICTURE, pictureId});
        });
        state = flow(state, {type: LOGIN_REJECTED, code: 'wrong_pictures'});
        expect(state).toMatchObject({picks: [], error: 'wrong_pictures', status: STATUS_READY, step: STEP_PICTURES});
        // The next tap hides the error.
        state = flow(state, {type: TAP_PICTURE, pictureId: 'cat'});
        expect(state.error).toBe(null);
    });

    test('clear empties the picks', () => {
        let state = flow(atPictures(), {type: TAP_PICTURE, pictureId: 'cat'});
        state = flow(state, {type: CLEAR_PICTURES});
        expect(state.picks).toEqual([]);
    });

    test('back goes one step back from every step', () => {
        let state = flow(atPictures(), {type: TAP_PICTURE, pictureId: 'cat'});
        expect(canGoBack(state)).toBe(true);
        state = flow(state, {type: BACK});
        expect(state).toMatchObject({step: STEP_NAME, studentId: null, picks: [], status: STATUS_READY});
        state = flow(state, {type: BACK});
        expect(state).toMatchObject({step: STEP_CLASS, classId: null, students: [], status: STATUS_READY});
        expect(flow(state, {type: BACK})).toBe(state);
    });

    test('offline: picks are cleared and a retry starts loading again', () => {
        let state = flow(atPictures(), {type: TAP_PICTURE, pictureId: 'cat'});
        state = flow(state, {type: LOAD_FAILED});
        expect(state).toMatchObject({status: STATUS_OFFLINE, picks: []});
        state = flow(state, {type: CLEAR_PICTURES});
        expect(state.status).toBe(STATUS_READY);
        expect(flow(initialState, {type: LOAD_START}).status).toBe(STATUS_LOADING);
    });
});

describe('CodKid login pictures', () => {
    test('has the 16 picture ids of the student API, each with a word', () => {
        expect(PICTURE_IDS).toEqual([
            'cat', 'dog', 'fish', 'bird', 'rabbit', 'frog', 'apple', 'banana',
            'star', 'moon', 'sun', 'tree', 'flower', 'car', 'rocket', 'ball'
        ]);
        LOGIN_PICTURES.forEach(p => {
            expect(p.label).toMatch(/^[A-Z][a-z]+$/);
            expect(p.emoji).toBeTruthy();
        });
    });
});

describe('CodKid login source', () => {
    afterEach(resetLoginSource);

    test('uses the sample data by default', () => {
        expect(getLoginSource()).toBe(sampleLoginSource);
    });

    test('can be replaced, and rejects objects without the methods', () => {
        const source = {listClasses () {}, listStudents () {}, login () {}};
        expect(isLoginSource(source)).toBe(true);
        setLoginSource(source);
        expect(getLoginSource()).toBe(source);
        expect(() => setLoginSource({listClasses () {}})).toThrow(/listStudents/);
        expect(getLoginSource()).toBe(source);
    });

    test('sample: lists classes and only public student fields', async () => {
        const list = await sampleLoginSource.listClasses();
        expect(list.map(c => c.name)).toEqual(['Class 3A', 'Class 4B']);
        const people = await sampleLoginSource.listStudents('sample-class-3a');
        expect(people.map(s => s.firstName)).toEqual(['Emma', 'Leo', 'Mia']);
        people.forEach(s => expect(Object.keys(s).sort()).toEqual(['displayColor', 'firstName', 'id']));
        expect(await sampleLoginSource.listStudents('nope')).toEqual([]);
    });

    test('sample: login checks the pictures in order', async () => {
        const base = {classId: 'sample-class-3a', studentId: 'sample-mia'};
        const ok = await sampleLoginSource.login({...base, pictures: ['cat', 'star', 'apple']});
        expect(ok).toMatchObject({ok: true, student: {id: 'sample-mia', firstName: 'Mia'}});
        expect(typeof ok.token).toBe('string');
        expect(Date.parse(ok.expiresAt)).toBeGreaterThan(Date.now());
        expect(await sampleLoginSource.login({...base, pictures: ['star', 'cat', 'apple']}))
            .toEqual({ok: false, code: 'wrong_pictures'});
        expect(await sampleLoginSource.login({...base, classId: 'sample-class-4b', pictures: ['cat', 'star', 'apple']}))
            .toEqual({ok: false, code: 'wrong_pictures'});
        expect(await sampleLoginSource.login({classId: 'sample-class-4b', studentId: 'sample-sam',
            pictures: ['cat', 'dog', 'fish']})).toEqual({ok: false, code: 'locked'});
    });
});

describe('CodKid login session', () => {
    afterEach(clearSession);

    test('stores and clears the session, and tells listeners', () => {
        const listener = jest.fn();
        const unsubscribe = subscribeSession(listener);
        setSession({token: 't', expiresAt: 'x', student: {id: 's1', firstName: 'Mia', displayColor: '#000000'}});
        expect(getSession()).toEqual({token: 't', expiresAt: 'x',
            student: {id: 's1', firstName: 'Mia', displayColor: '#000000'}});
        clearSession();
        expect(getSession()).toBe(null);
        expect(listener).toHaveBeenCalledTimes(2);
        unsubscribe();
        setSession({token: 't2', expiresAt: 'x', student: {}});
        expect(listener).toHaveBeenCalledTimes(2);
    });

    test('shouldShowLogin: on by default, off for WebDriver, URL wins', () => {
        expect(shouldShowLogin({search: '', webdriver: false})).toBe(true);
        expect(shouldShowLogin({search: '', webdriver: true})).toBe(false);
        expect(shouldShowLogin({search: '?login=off', webdriver: false})).toBe(false);
        expect(shouldShowLogin({search: '?a=1&login=on', webdriver: true})).toBe(true);
        expect(shouldShowLogin({search: '?login=maybe', webdriver: false})).toBe(true);
        expect(shouldShowLogin()).toBe(true);
    });
});
