/**
 * Where the platform's Student API lives (docs/contracts/student-api.yaml).
 *
 * Production builds set CODKID_API_URL (see webpack.config.js). Without it, the API is expected on
 * port 3000 of the machine that serves this app: true for local development and for the preview.
 * The URL of the page can not change it, so a crafted link never sends a child's pictures elsewhere.
 */
const DEFAULT_PORT = 3000;

/**
 * @param {string} [configured] - the CODKID_API_URL value of this build
 * @param {{protocol: string, hostname: string}} [location] - the page's location
 * @returns {string} base URL without a trailing slash
 */
const getApiBaseUrl = (configured, location) => {
    if (configured) return configured.replace(/\/+$/, '');
    if (!location || !location.hostname) return `http://localhost:${DEFAULT_PORT}`;
    return `${location.protocol}//${location.hostname}:${DEFAULT_PORT}`;
};

export default getApiBaseUrl;
