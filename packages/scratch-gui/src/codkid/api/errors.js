import {ERROR_CODES} from './contract';

/**
 * An error from the student API, or a request that did not reach it (status 0, code "offline").
 */
class ApiError extends Error {
    /**
     * @param {number} status - HTTP status, or 0 when offline.
     * @param {string} code - the contract's error code (see ERROR_CODES).
     * @param {string} message - short English text from the server.
     * @param {*} [details] - extra data from the server.
     */
    constructor (status, code, message, details) {
        super(message || code);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.details = details;
    }
}

/** Fallback codes when the server body is not the contract's error shape. */
const CODE_BY_STATUS = {
    400: ERROR_CODES.VALIDATION_FAILED,
    401: ERROR_CODES.UNAUTHORIZED,
    404: ERROR_CODES.NOT_FOUND,
    423: ERROR_CODES.LOCKED,
    429: ERROR_CODES.RATE_LIMITED
};

/**
 * @param {number} status - HTTP status.
 * @param {*} body - the parsed JSON body, if any.
 * @returns {ApiError} the error.
 */
const errorFromResponse = (status, body) => {
    const error = body && typeof body === 'object' && body.error;
    if (error && typeof error.code === 'string') {
        return new ApiError(status, error.code, error.message, error.details);
    }
    return new ApiError(status, CODE_BY_STATUS[status] || 'http_error', `HTTP ${status}`);
};

const offlineError = cause => new ApiError(0, ERROR_CODES.OFFLINE,
    cause && cause.message ? cause.message : 'offline');

/**
 * @param {*} error - anything thrown.
 * @returns {boolean} whether the request did not reach the server (offline, DNS, CORS, server down).
 */
const isOffline = error => !!error && error.code === ERROR_CODES.OFFLINE;

/**
 * @param {*} error - anything thrown.
 * @returns {boolean} whether it is worth trying the same request again later.
 */
const isRetryable = error => isOffline(error) ||
    (!!error && (error.status === 429 || error.status >= 500));

export {
    ApiError,
    errorFromResponse,
    isOffline,
    isRetryable,
    offlineError
};
