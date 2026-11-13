/**
 * CodKid student API: types and constants from docs/contracts/student-api.yaml (v1.0.0).
 * The contract belongs to the platform repo. If it changes, update this file to match it;
 * never change the contract here (needs go to docs/api-requests.md).
 */

/** Picture ids of the 3-picture login key (`PictureId` in the contract). */
const PICTURE_IDS = Object.freeze([
    'cat', 'dog', 'fish', 'bird', 'rabbit', 'frog', 'apple', 'banana',
    'star', 'moon', 'sun', 'tree', 'flower', 'car', 'rocket', 'ball'
]);

/** Stable error codes the app switches on (`Error.error.code`). */
const ERROR_CODES = Object.freeze({
    NOT_FOUND: 'not_found',
    UNAUTHORIZED: 'unauthorized',
    WRONG_PICTURES: 'wrong_pictures',
    LOCKED: 'locked',
    NO_LESSON: 'no_lesson',
    VALIDATION_FAILED: 'validation_failed',
    RATE_LIMITED: 'rate_limited',
    // Not from the server: the request did not reach it.
    OFFLINE: 'offline'
});

/** Tenant (school) code pattern, from `GET /student/tenants/{code}/classes`. */
const TENANT_CODE_PATTERN = /^[a-z0-9][a-z0-9-]{1,31}$/;

/**
 * @typedef {object} ClassSummary
 * @property {string} id - uuid
 * @property {string} name - class name
 */

/**
 * @typedef {object} StudentSummary
 * @property {string} id - uuid
 * @property {string} firstName - first name only
 * @property {string} displayColor - `#rrggbb`
 */

/**
 * @typedef {object} LoginResult
 * @property {string} token - bearer token
 * @property {string} expiresAt - ISO date-time
 * @property {StudentSummary} student - who signed in
 */

/**
 * @typedef {object} Step
 * @property {string} text - the step instruction
 * @property {Array.<string>} hints - up to 5 hints
 */

/**
 * @typedef {object} LessonBundle
 * @property {{id: string, title: string, steps: Array.<Step>}} material - the lesson material
 * @property {{schemaVersion: number, definitions: Array.<object>}} teacherBlocks - teacher-block-schema.md
 * @property {?object} blockVisibility - block visibility config, or null for the default palette
 * @property {string} starterUrl - signed URL of the starter .sb3 (10 minutes)
 * @property {?{url: string, savedAt: string}} latestSave - the latest save, or null
 */

/**
 * @typedef {object} SaveResult
 * @property {string} saveId - uuid
 * @property {string} savedAt - ISO date-time
 */

const isPictureId = value => PICTURE_IDS.indexOf(value) !== -1;

const isTenantCode = value => typeof value === 'string' && TENANT_CODE_PATTERN.test(value);

export {
    ERROR_CODES,
    PICTURE_IDS,
    TENANT_CODE_PATTERN,
    isPictureId,
    isTenantCode
};
