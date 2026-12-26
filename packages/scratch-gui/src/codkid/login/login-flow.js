/**
 * The login steps as a pure reducer (S-01): pick class → tap name → tap 3 pictures.
 * The screen (login-screen.jsx) does the async calls and dispatches these actions.
 */
import {PICTURES_PER_KEY} from './pictures';

const STEP_CLASS = 'class';
const STEP_NAME = 'name';
const STEP_PICTURES = 'pictures';

// status: what the current step is doing.
const STATUS_READY = 'ready';
const STATUS_LOADING = 'loading'; // fetching the list for this step
const STATUS_CHECKING = 'checking'; // 3 pictures sent, waiting for the answer
const STATUS_OFFLINE = 'offline'; // the list or the check could not be reached

const initialState = Object.freeze({
    step: STEP_CLASS,
    status: STATUS_LOADING,
    classes: [],
    students: [],
    classId: null,
    studentId: null,
    picks: [],
    error: null // null | 'wrong_pictures' | 'locked' | other API code (also why a list did not load)
});

const OPEN_CARD = 'OPEN_CARD';
const LOAD_START = 'LOAD_START';
const CLASSES_LOADED = 'CLASSES_LOADED';
const STUDENTS_LOADED = 'STUDENTS_LOADED';
const LOAD_FAILED = 'LOAD_FAILED';
const PICK_CLASS = 'PICK_CLASS';
const PICK_STUDENT = 'PICK_STUDENT';
const TAP_PICTURE = 'TAP_PICTURE';
const CLEAR_PICTURES = 'CLEAR_PICTURES';
const LOGIN_REJECTED = 'LOGIN_REJECTED';
const BACK = 'BACK';

const reducer = (state = initialState, action) => {
    switch (action.type) {
    case OPEN_CARD:
        // A login card already says the class; its student is picked when the names arrive.
        return {...initialState, step: STEP_NAME, classId: action.classId};
    case LOAD_START:
        return {...state, status: STATUS_LOADING, error: null};
    case CLASSES_LOADED:
        return {...state, classes: action.classes, status: STATUS_READY};
    case STUDENTS_LOADED:
        // Ignore a late answer for a class the child already left.
        if (state.step !== STEP_NAME || action.classId !== state.classId) return state;
        return {...state, students: action.students, status: STATUS_READY};
    case LOAD_FAILED:
        // Ignore a late failure for a class the child already left.
        if (action.classId && (state.step !== STEP_NAME || action.classId !== state.classId)) return state;
        return {
            ...state,
            status: STATUS_OFFLINE,
            error: action.code || null,
            picks: state.step === STEP_PICTURES ? [] : state.picks
        };
    case PICK_CLASS:
        if (state.step !== STEP_CLASS || state.status !== STATUS_READY) return state;
        return {...state, step: STEP_NAME, classId: action.classId, students: [], status: STATUS_LOADING};
    case PICK_STUDENT:
        if (state.step !== STEP_NAME || state.status !== STATUS_READY) return state;
        return {...state, step: STEP_PICTURES, studentId: action.studentId, picks: [], error: null};
    case TAP_PICTURE: {
        if (state.step !== STEP_PICTURES || state.status !== STATUS_READY) return state;
        if (state.picks.length >= PICTURES_PER_KEY) return state;
        const picks = [...state.picks, action.pictureId];
        return {
            ...state,
            picks,
            error: null,
            status: picks.length === PICTURES_PER_KEY ? STATUS_CHECKING : STATUS_READY
        };
    }
    case CLEAR_PICTURES:
        if (state.step !== STEP_PICTURES || state.status === STATUS_CHECKING) return state;
        return {...state, picks: [], error: null, status: STATUS_READY};
    case LOGIN_REJECTED:
        // Clear the picks so the child can try again right away.
        return {...state, picks: [], error: action.code, status: STATUS_READY};
    case BACK:
        if (state.step === STEP_PICTURES) {
            return {...state, step: STEP_NAME, studentId: null, picks: [], error: null, status: STATUS_READY};
        }
        if (state.step === STEP_NAME) {
            return {...state,
                step: STEP_CLASS,
                classId: null,
                students: [],
                error: null,
                status: state.classes.length ? STATUS_READY : STATUS_LOADING};
        }
        return state;
    default:
        return state;
    }
};

/**
 * @param {object} state - login flow state
 * @returns {boolean} true when the screen should show a Back button
 */
const canGoBack = state => state.step !== STEP_CLASS && state.status !== STATUS_CHECKING;

export {
    reducer as default,
    initialState,
    canGoBack,
    STEP_CLASS, STEP_NAME, STEP_PICTURES,
    STATUS_READY, STATUS_LOADING, STATUS_CHECKING, STATUS_OFFLINE,
    OPEN_CARD, LOAD_START, CLASSES_LOADED, STUDENTS_LOADED, LOAD_FAILED, PICK_CLASS, PICK_STUDENT,
    TAP_PICTURE, CLEAR_PICTURES, LOGIN_REJECTED, BACK
};
