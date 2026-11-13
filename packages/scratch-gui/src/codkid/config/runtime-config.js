/**
 * CodKid runtime config. One build works for every environment: the deploy only replaces
 * `static/codkid-config.json` (source: packages/scratch-gui/static/codkid-config.json).
 *
 *   {"apiBaseUrl": "http://localhost:3000", "tenantCode": null}
 *
 * The tenant (school) of a shared iPad is chosen in this order:
 *   1. `?tenant=<code>` in the URL (QR login card or a bookmark), remembered on this iPad
 *   2. the tenant remembered on this iPad (localStorage)
 *   3. `tenantCode` in the config
 *   4. none: the app shows the "Set up this iPad" screen
 *
 * A QR login card opens `?tenant=<code>&class=<classId>&student=<studentId>` (contract): the
 * class and the name are picked for the child, who still taps the 3 pictures.
 */
import queryString from 'query-string';

import {isTenantCode} from '../api/contract';

const CONFIG_URL = 'static/codkid-config.json';
const TENANT_KEY = 'codkid.tenant';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEFAULT_CONFIG = Object.freeze({
    apiBaseUrl: 'http://localhost:3000',
    tenantCode: null
});

const firstParam = value => {
    if (Array.isArray(value)) return value.length > 0 ? value[0] : null;
    return typeof value === 'string' ? value : null;
};

/**
 * @param {*} json - the parsed config file.
 * @returns {{apiBaseUrl: string, tenantCode: ?string}} a clean config (bad values → defaults).
 */
const normalizeRuntimeConfig = json => {
    const config = Object.assign({}, DEFAULT_CONFIG);
    if (json && typeof json === 'object') {
        if (typeof json.apiBaseUrl === 'string' && /^https?:\/\//.test(json.apiBaseUrl)) {
            config.apiBaseUrl = json.apiBaseUrl.replace(/\/+$/, '');
        }
        if (isTenantCode(json.tenantCode)) config.tenantCode = json.tenantCode;
    }
    return config;
};

/**
 * Fetch the runtime config. A missing or broken file gives the defaults (with a warning).
 * @param {function(string, object): Promise} [fetchImpl] - defaults to window.fetch.
 * @returns {Promise.<{apiBaseUrl: string, tenantCode: ?string}>} the config.
 */
const loadRuntimeConfig = fetchImpl => {
    const doFetch = fetchImpl || ((url, init) => window.fetch(url, init));
    return Promise.resolve()
        .then(() => doFetch(CONFIG_URL, {cache: 'no-store'}))
        .then(response => (response.ok ? response.json() : null))
        .catch(() => null)
        .then(normalizeRuntimeConfig);
};

/**
 * Read the QR login card parameters from the URL.
 * @param {string} search - e.g. window.location.search.
 * @returns {{tenant: ?string, classId: ?string, studentId: ?string}} the valid values, else null.
 */
const readQrParams = search => {
    const params = queryString.parse(search || '');
    const tenant = firstParam(params.tenant);
    const classId = firstParam(params.class);
    const studentId = firstParam(params.student);
    return {
        tenant: isTenantCode(tenant) ? tenant : null,
        classId: classId && UUID_PATTERN.test(classId) ? classId : null,
        studentId: studentId && UUID_PATTERN.test(studentId) ? studentId : null
    };
};

/**
 * Parse a scanned QR text: a full URL of the app, or just its query string.
 * @param {string} text - the QR content.
 * @returns {?{tenant: string, classId: ?string, studentId: ?string}} the card, or null when the
 *   text is not a CodKid login card.
 */
const parseLoginCard = text => {
    if (typeof text !== 'string') return null;
    const index = text.indexOf('?');
    const card = readQrParams(index === -1 ? text : text.slice(index));
    return card.tenant ? card : null;
};

const storageGet = (storage, key) => {
    try {
        return storage ? storage.getItem(key) : null;
    } catch (e) {
        return null;
    }
};

const storageSet = (storage, key, value) => {
    try {
        if (storage) storage.setItem(key, value);
    } catch (e) {
        // blocked storage: the tenant just is not remembered
    }
};

const defaultLocalStorage = () => {
    try {
        return typeof window === 'object' ? window.localStorage : null;
    } catch (e) {
        return null;
    }
};

/**
 * Choose the tenant, and remember a tenant from the URL on this iPad.
 * @param {object} params - inputs.
 * @param {string} params.search - URL query string.
 * @param {{tenantCode: ?string}} params.config - runtime config.
 * @param {Storage} [params.storage] - defaults to window.localStorage.
 * @returns {?string} the tenant code, or null.
 */
const resolveTenant = ({search, config, storage}) => {
    const store = typeof storage === 'undefined' ? defaultLocalStorage() : storage;
    const fromUrl = readQrParams(search).tenant;
    if (fromUrl) {
        storageSet(store, TENANT_KEY, fromUrl);
        return fromUrl;
    }
    const remembered = storageGet(store, TENANT_KEY);
    if (isTenantCode(remembered)) return remembered;
    return config && isTenantCode(config.tenantCode) ? config.tenantCode : null;
};

/**
 * Remember a tenant on this iPad (set-up screen, scanned card).
 * @param {string} code - tenant code.
 * @param {Storage} [storage] - defaults to window.localStorage.
 * @returns {boolean} whether the code was valid.
 */
const rememberTenant = (code, storage) => {
    if (!isTenantCode(code)) return false;
    storageSet(typeof storage === 'undefined' ? defaultLocalStorage() : storage, TENANT_KEY, code);
    return true;
};

export {
    CONFIG_URL,
    DEFAULT_CONFIG,
    TENANT_KEY,
    loadRuntimeConfig,
    normalizeRuntimeConfig,
    parseLoginCard,
    readQrParams,
    rememberTenant,
    resolveTenant
};
