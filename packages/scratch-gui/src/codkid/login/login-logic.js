/**
 * Pure helpers of the login screen (S-01), kept apart from React so they are easy to test.
 */
import {ERROR_CODES, isPictureId} from '../api/contract';

const KEY_LENGTH = 3;

/**
 * @param {Array.<string>} slots - pictures tapped so far.
 * @param {string} pictureId - the tapped picture.
 * @returns {Array.<string>} the new slots (unchanged when full or the id is unknown).
 */
const addPicture = (slots, pictureId) => {
    if (slots.length >= KEY_LENGTH || !isPictureId(pictureId)) return slots;
    return slots.concat([pictureId]);
};

/**
 * @param {Array.<string>} slots - pictures tapped so far.
 * @returns {Array.<string>} the slots without the last picture.
 */
const removeLastPicture = slots => slots.slice(0, -1);

const isKeyComplete = slots => slots.length === KEY_LENGTH;

/**
 * What the login screen shows after a failed login.
 * @param {*} error - the ApiError.
 * @returns {string} one of: wrongKey, locked, offline, busy, error.
 */
const loginFailureKind = error => {
    const code = error && error.code;
    if (code === ERROR_CODES.WRONG_PICTURES) return 'wrongKey';
    if (code === ERROR_CODES.LOCKED) return 'locked';
    if (code === ERROR_CODES.OFFLINE) return 'offline';
    if (code === ERROR_CODES.RATE_LIMITED) return 'busy';
    return 'error';
};

/**
 * Choose the class to show first: the QR card's class, else the one used last on this iPad,
 * else the only class. Otherwise none (the child picks one).
 * @param {Array.<{id: string}>} classes - classes of the school.
 * @param {?string} cardClassId - from the QR card.
 * @param {?string} lastClassId - remembered on this iPad.
 * @returns {?string} the class id, or null.
 */
const chooseInitialClass = (classes, cardClassId, lastClassId) => {
    const has = id => !!id && classes.some(c => c.id === id);
    if (has(cardClassId)) return cardClassId;
    if (has(lastClassId)) return lastClassId;
    return classes.length === 1 ? classes[0].id : null;
};

/**
 * @param {string} firstName - the student's first name.
 * @returns {string} the letter shown on the avatar.
 */
const initialOf = firstName => (typeof firstName === 'string' && firstName.length > 0 ?
    Array.from(firstName)[0].toUpperCase() : '?');

/**
 * Text colour that keeps contrast high on a display colour (white or dark ink).
 * @param {string} hex - `#rrggbb`.
 * @returns {string} a CSS colour.
 */
const textColorOn = hex => {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!match) return '#ffffff';
    const [r, g, b] = match.slice(1).map(part => {
        const c = parseInt(part, 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    const luminance = (0.2126 * r) + (0.7152 * g) + (0.0722 * b);
    // Contrast against white vs. against #1C2B45: pick the higher.
    const onWhite = 1.05 / (luminance + 0.05);
    const onInk = (luminance + 0.05) / 0.0756;
    return onWhite >= onInk ? '#ffffff' : '#1C2B45';
};

export {
    KEY_LENGTH,
    addPicture,
    chooseInitialClass,
    initialOf,
    isKeyComplete,
    loginFailureKind,
    removeLastPicture,
    textColorOn
};
