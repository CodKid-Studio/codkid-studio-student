/**
 * Tiny base64 helpers for the mock API (no Node or browser globals needed, so jest and the
 * browser behave the same).
 */
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = {};
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET[i]] = i;

/**
 * @param {ArrayBuffer|Uint8Array} data - bytes.
 * @returns {string} base64 text.
 */
const encodeBase64 = data => {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i];
        const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const n = (a << 16) | (b << 8) | c;
        out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
        out += i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63] : '=';
        out += i + 2 < bytes.length ? ALPHABET[n & 63] : '=';
    }
    return out;
};

/**
 * @param {string} text - base64 text.
 * @returns {ArrayBuffer} bytes.
 */
const decodeBase64 = text => {
    const clean = text.replace(/[^A-Za-z0-9+/]/g, '');
    const length = Math.floor(clean.length * 3 / 4);
    const bytes = new Uint8Array(length);
    let j = 0;
    for (let i = 0; i < clean.length; i += 4) {
        const n = (LOOKUP[clean[i]] << 18) | (LOOKUP[clean[i + 1]] << 12) |
            ((LOOKUP[clean[i + 2]] || 0) << 6) | (LOOKUP[clean[i + 3]] || 0);
        if (j < length) bytes[j++] = (n >> 16) & 255;
        if (j < length) bytes[j++] = (n >> 8) & 255;
        if (j < length) bytes[j++] = n & 255;
    }
    return bytes.buffer;
};

export {decodeBase64, encodeBase64};
