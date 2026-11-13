/**
 * CodKid student app entry point: builds `student.html` (webpack.config.js, marked `// CodKid:`).
 * The upstream playground (`index.html`) stays as it is, for the upstream integration tests.
 * Same polyfills and browser check as src/playground/index.jsx.
 */
import 'es6-object-assign/auto';
import 'core-js/fn/array/includes';
import 'core-js/fn/promise/finally';
import 'intl'; // For Safari 9

import React from 'react';
import ReactDOM from 'react-dom';

import AppStateHOC from '../../lib/app-state-hoc.jsx';
import BrowserModalComponent from '../../components/browser-modal/browser-modal.jsx';
import supportedBrowser from '../../lib/supported-browser';

import styles from './student-app.css';

const appTarget = document.createElement('div');
appTarget.className = styles.app;
document.body.appendChild(appTarget);

if (supportedBrowser()) {
    // require here, as in the playground: importing the VM crashes unsupported browsers
    require('./render-student-app.jsx').default(appTarget);
} else {
    BrowserModalComponent.setAppElement(appTarget);
    const WrappedBrowserModalComponent = AppStateHOC(BrowserModalComponent, true /* localesOnly */);
    const handleBack = () => {};
    // eslint-disable-next-line react/jsx-no-bind
    ReactDOM.render(<WrappedBrowserModalComponent onBack={handleBack} />, appTarget);
}
