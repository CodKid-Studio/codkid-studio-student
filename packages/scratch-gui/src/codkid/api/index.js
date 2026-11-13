/**
 * CodKid: student API (client, session, mock). See docs/plan/student-connect.md.
 */
import queryString from 'query-string';

import {createApiClient} from './client';

export {ERROR_CODES, PICTURE_IDS, isPictureId, isTenantCode} from './contract';
export {ApiError, isOffline, isRetryable} from './errors';
export {createApiClient} from './client';
export {createSession} from './session';

/**
 * @param {string} search - URL query string.
 * @returns {boolean} whether this is a dev build and the URL asks for the mock API (`?codkidMock=1`).
 */
const wantsMockApi = search => process.env.NODE_ENV !== 'production' &&
    queryString.parse(search || '').codkidMock === '1';

/**
 * Create the API client the app uses: the real API, or (dev builds, `?codkidMock=1`) the mock.
 * @param {object} params - inputs.
 * @param {{apiBaseUrl: string}} params.config - runtime config.
 * @param {string} params.search - URL query string.
 * @param {object} params.session - from createSession().
 * @param {function} params.onUnauthorized - called on 401 for token calls.
 * @returns {{client: object, mock: ?object}} the client, and the mock server when used.
 */
const createAppApiClient = ({config, search, session, onUnauthorized}) => {
    let mock = null;
    // Keep the require inside this `if`: webpack drops the mock from production builds.
    if (process.env.NODE_ENV !== 'production') {
        if (wantsMockApi(search)) {
            mock = require('./mock/mock-server').createMockServer();
            if (typeof window === 'object') window.codkidMockServer = mock; // for browser tests
        }
    }
    const client = createApiClient({
        baseUrl: mock ? mock.baseUrl : config.apiBaseUrl,
        fetchImpl: mock ? mock.fetch : null,
        getToken: () => session.getToken(),
        onUnauthorized
    });
    return {client, mock};
};

export {createAppApiClient, wantsMockApi};
