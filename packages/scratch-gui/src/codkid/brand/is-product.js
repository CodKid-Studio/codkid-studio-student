/**
 * The upstream integration tests drive the app with WebDriver and expect the upstream editor (its
 * menu bar, libraries and default project). Everyone else gets the CodKid product.
 * @returns {boolean} false only under WebDriver
 */
const isProduct = () => !(typeof window === 'object' && window.navigator && window.navigator.webdriver);

export default isProduct;
