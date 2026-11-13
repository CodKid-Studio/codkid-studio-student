import {
    DEFAULT_WORDS,
    addWord,
    finishNumber,
    normalizeWords,
    pressNumberKey,
    removeLastWord,
    startNumber
} from '../../../src/codkid/input-help/input-logic';

const press = (state, keys, allow) => keys.reduce((s, key) => pressNumberKey(s, key, allow), state);

describe('CodKid number pad (S-05)', () => {
    test('the first digit replaces the old value, then digits add up', () => {
        expect(press(startNumber('10'), ['4', '2']).text).toBe('42');
    });

    test('quick values replace everything; delete removes one character', () => {
        expect(press(startNumber('10'), ['quick:50']).text).toBe('50');
        expect(press(startNumber('10'), ['quick:50', 'delete', '5']).text).toBe('55');
        expect(press(startNumber('10'), ['quick:50', '7']).text).toBe('7');
        expect(press(startNumber('10'), ['quick:-10']).text).toBe('-10');
        expect(press(startNumber('10'), ['quick:3']).text).toBe('10'); // not a quick value
    });

    test('minus toggles the sign; dot only once', () => {
        expect(press(startNumber('10'), ['-']).text).toBe('-10');
        expect(press(startNumber('10'), ['-', '-']).text).toBe('10');
        expect(press(startNumber('0'), ['.', '5', '.', '2']).text).toBe('0.52');
        expect(press(startNumber(''), ['-', '.', '5']).text).toBe('-0.5');
    });

    test('no leading zeros', () => {
        expect(press(startNumber('0'), ['0', '0', '7']).text).toBe('7');
    });

    test('fields without decimals or negatives', () => {
        const allow = {decimal: false, negative: false};
        expect(press(startNumber('3'), ['-', '.', 'quick:-10', '4'], allow).text).toBe('4');
    });

    test('finish: empty, minus only and trailing dot become numbers', () => {
        expect(finishNumber('')).toBe('0');
        expect(finishNumber('-')).toBe('0');
        expect(finishNumber('12.')).toBe('12');
        expect(finishNumber('-3.5')).toBe('-3.5');
    });

    test('length is limited', () => {
        const keys = new Array(20).fill('9');
        expect(press(startNumber(''), keys).text).toHaveLength(12);
    });
});

describe('CodKid word picker (S-05)', () => {
    test('words build a phrase; delete removes the last word', () => {
        let phrase = addWord('', 'Go!');
        phrase = addWord(phrase, 'Jump');
        expect(phrase).toBe('Go! Jump');
        expect(removeLastWord(phrase)).toBe('Go!');
        expect(removeLastWord('Go!')).toBe('');
    });

    test('the phrase has a maximum length', () => {
        let phrase = '';
        for (let i = 0; i < 30; i++) phrase = addWord(phrase, 'Hello!');
        expect(phrase.length).toBeLessThanOrEqual(60);
    });

    test('word lists: from the lesson when valid, else the default', () => {
        expect(normalizeWords(undefined)).toEqual(DEFAULT_WORDS);
        expect(normalizeWords([])).toEqual(DEFAULT_WORDS);
        expect(normalizeWords([' Run ', 3, '', 'x'.repeat(30), 'Win!'])).toEqual(['Run', 'Win!']);
    });
});
