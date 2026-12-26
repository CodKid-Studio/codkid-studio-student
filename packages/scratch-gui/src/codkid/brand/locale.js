import isProduct from './is-product';

/**
 * Students see the language of their class, not of the iPad: the steps name blocks, so both must be
 * in the same language. The API does not send a language yet, so this is always the default, English.
 * Developers can still use `?locale=`.
 * @param {string} search - location.search
 * @returns {?string} the locale to use, or null to detect it like upstream
 */
const getStudentLocale = search => (
    isProduct() && !/[?&](?:locale|lang)=/.test(search) ? 'en' : null
);

export default getStudentLocale;
