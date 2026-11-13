import {
    addPicture,
    chooseInitialClass,
    initialOf,
    isKeyComplete,
    loginFailureKind,
    removeLastPicture,
    textColorOn
} from '../../../src/codkid/login/login-logic';
import {PICTURES, PICTURE_ASSETS, pictureSrc} from '../../../src/codkid/pictures';
import {PICTURE_IDS} from '../../../src/codkid/api/contract';
import {ApiError} from '../../../src/codkid/api';

describe('CodKid login: picture key', () => {
    test('add pictures up to 3, ignore unknown ids', () => {
        let slots = [];
        slots = addPicture(slots, 'cat');
        slots = addPicture(slots, 'not-a-picture');
        slots = addPicture(slots, 'sun');
        expect(isKeyComplete(slots)).toBe(false);
        slots = addPicture(slots, 'sun');
        expect(slots).toEqual(['cat', 'sun', 'sun']);
        expect(isKeyComplete(slots)).toBe(true);
        expect(addPicture(slots, 'dog')).toBe(slots);
        expect(removeLastPicture(slots)).toEqual(['cat', 'sun']);
        expect(removeLastPicture([])).toEqual([]);
    });

    test('failure kinds from API errors', () => {
        expect(loginFailureKind(new ApiError(401, 'wrong_pictures'))).toBe('wrongKey');
        expect(loginFailureKind(new ApiError(423, 'locked'))).toBe('locked');
        expect(loginFailureKind(new ApiError(0, 'offline'))).toBe('offline');
        expect(loginFailureKind(new ApiError(429, 'rate_limited'))).toBe('busy');
        expect(loginFailureKind(new ApiError(500, 'http_error'))).toBe('error');
        expect(loginFailureKind(null)).toBe('error');
    });
});

describe('CodKid login: class and name helpers', () => {
    const classes = [{id: 'a'}, {id: 'b'}];
    test('initial class: card > last used > only class > none', () => {
        expect(chooseInitialClass(classes, 'b', 'a')).toBe('b');
        expect(chooseInitialClass(classes, 'zzz', 'a')).toBe('a');
        expect(chooseInitialClass(classes, null, null)).toBeNull();
        expect(chooseInitialClass([{id: 'x'}], null, null)).toBe('x');
        expect(chooseInitialClass([], 'x', 'y')).toBeNull();
    });

    test('avatar letter', () => {
        expect(initialOf('aiko')).toBe('A');
        expect(initialOf('')).toBe('?');
        expect(initialOf(null)).toBe('?');
    });

    test('avatar text colour keeps contrast', () => {
        expect(textColorOn('#16386b')).toBe('#ffffff');
        expect(textColorOn('#ffe27a')).toBe('#1C2B45');
        expect(textColorOn('bad')).toBe('#ffffff');
    });
});

describe('CodKid login pictures', () => {
    test('one image for every contract picture id, in contract order', () => {
        expect(PICTURES.map(p => p.id)).toEqual(PICTURE_IDS);
        expect(Object.keys(PICTURE_ASSETS).sort()).toEqual(PICTURE_IDS.slice().sort());
        PICTURE_IDS.forEach(id => expect(pictureSrc(id)).toBeTruthy());
        expect(pictureSrc('crab')).toBeNull();
        expect(pictureSrc('constructor')).toBeNull();
    });
});
