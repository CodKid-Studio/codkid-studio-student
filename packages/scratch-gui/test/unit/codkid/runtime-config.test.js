import {
    loadRuntimeConfig,
    normalizeRuntimeConfig,
    parseLoginCard,
    readQrParams,
    rememberTenant,
    resolveTenant
} from '../../../src/codkid/config/runtime-config';
import {wantsMockApi} from '../../../src/codkid/api';

const memoryStorage = () => {
    const data = {};
    return {
        getItem: key => (key in data ? data[key] : null),
        setItem: (key, value) => {
            data[key] = String(value);
        },
        data
    };
};

const CLASS = 'c3a00000-0000-4000-8000-000000000001';
const STUDENT = 'a1000000-0000-4000-8000-000000000001';

describe('CodKid runtime config', () => {
    test('normalize: good values kept, bad values → defaults', () => {
        expect(normalizeRuntimeConfig({apiBaseUrl: 'https://api.example/', tenantCode: 'demo'}))
            .toEqual({apiBaseUrl: 'https://api.example', tenantCode: 'demo'});
        expect(normalizeRuntimeConfig({apiBaseUrl: 'javascript:alert(1)', tenantCode: 'BAD CODE'}))
            .toEqual({apiBaseUrl: 'http://localhost:3000', tenantCode: null});
        expect(normalizeRuntimeConfig(null).apiBaseUrl).toBe('http://localhost:3000');
    });

    test('load: file → config; missing file → defaults', () => {
        const ok = () => Promise.resolve({ok: true, json: () => Promise.resolve({apiBaseUrl: 'http://x.test'})});
        const missing = () => Promise.resolve({ok: false});
        const broken = () => Promise.reject(new Error('net'));
        return Promise.all([loadRuntimeConfig(ok), loadRuntimeConfig(missing), loadRuntimeConfig(broken)])
            .then(([a, b, c]) => {
                expect(a.apiBaseUrl).toBe('http://x.test');
                expect(b.apiBaseUrl).toBe('http://localhost:3000');
                expect(c.tenantCode).toBeNull();
            });
    });

    test('QR card params', () => {
        expect(readQrParams(`?tenant=demo&class=${CLASS}&student=${STUDENT}`))
            .toEqual({tenant: 'demo', classId: CLASS, studentId: STUDENT});
        expect(readQrParams('?tenant=Bad!&class=nope&student=1'))
            .toEqual({tenant: null, classId: null, studentId: null});
    });

    test('parse a scanned card (full URL or query)', () => {
        expect(parseLoginCard(`https://student.example/?tenant=demo&class=${CLASS}&student=${STUDENT}`))
            .toEqual({tenant: 'demo', classId: CLASS, studentId: STUDENT});
        expect(parseLoginCard('tenant=demo')).toEqual({tenant: 'demo', classId: null, studentId: null});
        expect(parseLoginCard('https://example.com/hello')).toBeNull();
        expect(parseLoginCard(null)).toBeNull();
    });

    test('tenant: URL (remembered) > remembered > config > none', () => {
        const storage = memoryStorage();
        expect(resolveTenant({search: '', config: {tenantCode: null}, storage})).toBeNull();
        expect(resolveTenant({search: '', config: {tenantCode: 'cfg'}, storage})).toBe('cfg');
        expect(resolveTenant({search: '?tenant=demo', config: {tenantCode: 'cfg'}, storage})).toBe('demo');
        // remembered on this iPad
        expect(resolveTenant({search: '', config: {tenantCode: 'cfg'}, storage})).toBe('demo');
        expect(rememberTenant('other', storage)).toBe(true);
        expect(rememberTenant('NOT OK', storage)).toBe(false);
        expect(resolveTenant({search: '', config: {tenantCode: 'cfg'}, storage})).toBe('other');
    });

    test('mock API only with ?codkidMock=1 (dev/test builds)', () => {
        expect(wantsMockApi('?codkidMock=1')).toBe(true);
        expect(wantsMockApi('?codkidMock=0')).toBe(false);
        expect(wantsMockApi('')).toBe(false);
    });
});
