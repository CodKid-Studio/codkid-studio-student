/**
 * Reads the link a class opens the app with (S-01):
 *   ?tenant=<school code>                          the school's link
 *   ?tenant=<code>&class=<id>&student=<id>         the QR code on a login card
 * The school code is remembered on the device, so opening the app without the link (for example
 * from the iPad home screen) still finds the school. Class and student are never stored.
 */
const TENANT_KEY = 'codkid.tenant';
const TENANT_PATTERN = /^[a-z0-9][a-z0-9-]{1,31}$/;
const ID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const getParam = (search, name) => {
    const match = new RegExp(`[?&]${name}=([^&]*)`).exec(search || '');
    if (!match) return null;
    try {
        return decodeURIComponent(match[1]);
    } catch {
        return null;
    }
};

const valid = (value, pattern) => (value && pattern.test(value) ? value : null);

const parseLoginLink = search => {
    const tenant = valid(getParam(search, 'tenant'), TENANT_PATTERN);
    const classId = valid(getParam(search, 'class'), ID_PATTERN);
    const studentId = valid(getParam(search, 'student'), ID_PATTERN);
    return {tenant, card: classId && studentId ? {classId, studentId} : null};
};

// Storage can be blocked (private browsing). The link then has to be used every time.
const rememberTenant = (tenant, storage) => {
    try {
        storage.setItem(TENANT_KEY, tenant);
    } catch { /* not remembered */ }
};

const recallTenant = storage => {
    try {
        return valid(storage.getItem(TENANT_KEY), TENANT_PATTERN);
    } catch {
        return null;
    }
};

export {parseLoginLink, recallTenant, rememberTenant};
