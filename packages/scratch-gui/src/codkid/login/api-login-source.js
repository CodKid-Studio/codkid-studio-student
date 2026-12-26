/**
 * Login source (see login-source.js) that talks to the Student API.
 */
import {OFFLINE, StudentApiError} from '../api/student-api';

/** Error code when the app was opened without a school link and none is remembered. */
const NO_SCHOOL = 'no_school';

// Seat 2 comes before Seat 10.
const byName = (a, b) => a.firstName.localeCompare(b.firstName, 'en', {numeric: true});

/**
 * @param {object} api - from createStudentApi()
 * @param {?string} tenant - school code, or null when unknown
 * @returns {object} a login source
 */
const createApiLoginSource = (api, tenant) => ({
    listClasses () {
        if (!tenant) return Promise.reject(new StudentApiError(NO_SCHOOL, 0));
        return api.listClasses(tenant).then(body => body.classes);
    },
    listStudents (classId) {
        return api.listStudents(classId).then(body => body.students.slice().sort(byName));
    },
    login (attempt) {
        return api.login(attempt).then(
            ({token, expiresAt, student}) => ({ok: true, token, expiresAt, student}),
            error => {
                if (error.code === OFFLINE) throw error;
                return {ok: false, code: error.code};
            }
        );
    }
});

export {createApiLoginSource as default, NO_SCHOOL};
