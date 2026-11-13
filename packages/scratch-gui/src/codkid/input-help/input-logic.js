/**
 * Input help (S-05), pure logic: the number pad and the word picker.
 */

/** Quick values on the number pad (docs/design/student-ui.md). */
const QUICK_NUMBERS = ['1', '5', '10', '50', '-10', '0', '90', '100'];

/**
 * Default word list. Used until the lesson bundle has a word list (docs/api-requests.md R-5).
 * Short words for 8–11 year olds.
 */
const DEFAULT_WORDS = Object.freeze([
    'Hello!', 'Hi!', 'Bye!', 'Yes', 'No', 'Go!', 'Start!', 'Stop!',
    'Jump', 'Run', 'Win!', 'Game over', 'Score', 'Great!', 'Oops!', 'Help!',
    'I', 'you', 'am', 'can', 'the', 'a', 'cat', 'crab', 'fish', 'star'
]);

const MAX_NUMBER_LENGTH = 12;
const MAX_TEXT_LENGTH = 60;

/**
 * Number pad state: `text` is what the display shows; `fresh` means the next digit replaces it
 * (like selected text when the pad opens).
 * @param {string} value - the field's value when the pad opens.
 * @returns {{text: string, fresh: boolean}} the state.
 */
const startNumber = value => ({text: String(value === null || typeof value === 'undefined' ? '' : value), fresh: true});

/**
 * Press a key on the number pad.
 * @param {{text: string, fresh: boolean}} state - current state.
 * @param {string} key - '0'–'9', '.', '-', 'delete', or a quick value as 'quick:<value>' (e.g. 'quick:-10').
 * @param {{decimal: boolean, negative: boolean}} [allow] - what the field accepts.
 * @returns {{text: string, fresh: boolean}} the new state.
 */
const pressNumberKey = (state, key, allow = {decimal: true, negative: true}) => {
    let text = state.fresh ? '' : state.text;
    if (key.indexOf('quick:') === 0) {
        // A quick value replaces everything.
        const value = key.slice('quick:'.length);
        if (QUICK_NUMBERS.indexOf(value) === -1 || (value[0] === '-' && !allow.negative)) return state;
        return {text: value, fresh: true};
    }
    if (key === 'delete') {
        // Always one character, also right after a quick value (50 → 5).
        return {text: state.text.slice(0, -1), fresh: false};
    }
    if (key === '-') {
        if (!allow.negative) return state;
        const base = state.text;
        return {text: base[0] === '-' ? base.slice(1) : `-${base}`, fresh: false};
    }
    if (key === '.') {
        if (!allow.decimal || text.indexOf('.') !== -1) return {text, fresh: false};
        text = text === '' || text === '-' ? `${text}0.` : `${text}.`;
        return {text, fresh: false};
    }
    if (/^[0-9]$/.test(key)) {
        if (text.replace('-', '').length >= MAX_NUMBER_LENGTH) return {text, fresh: false};
        if (text === '0') text = '';
        if (text === '-0') text = '-';
        return {text: text + key, fresh: false};
    }
    return state;
};

/**
 * The value to put in the block for the number pad's text.
 * @param {string} text - display text.
 * @returns {string} the number as text ('' and '-' become '0'; a trailing '.' is dropped).
 */
const finishNumber = text => {
    let out = text.replace(/\.$/, '');
    if (out === '' || out === '-') out = '0';
    return out;
};

/**
 * Add a word to the phrase (with a space).
 * @param {string} phrase - current phrase.
 * @param {string} word - tapped word.
 * @returns {string} the new phrase (unchanged when it would be too long).
 */
const addWord = (phrase, word) => {
    const next = phrase ? `${phrase} ${word}` : word;
    return next.length > MAX_TEXT_LENGTH ? phrase : next;
};

/**
 * @param {string} phrase - current phrase.
 * @returns {string} the phrase without its last word.
 */
const removeLastWord = phrase => {
    const at = phrase.lastIndexOf(' ');
    return at === -1 ? '' : phrase.slice(0, at);
};

/**
 * @param {*} words - word list from a lesson bundle.
 * @returns {Array.<string>} a clean list, or the default list.
 */
const normalizeWords = words => {
    if (!Array.isArray(words)) return DEFAULT_WORDS.slice();
    const clean = words.filter(w => typeof w === 'string' && w.trim().length > 0 && w.length <= 20)
        .map(w => w.trim())
        .slice(0, 40);
    return clean.length ? clean : DEFAULT_WORDS.slice();
};

export {
    DEFAULT_WORDS,
    QUICK_NUMBERS,
    addWord,
    finishNumber,
    normalizeWords,
    pressNumberKey,
    removeLastWord,
    startNumber
};
