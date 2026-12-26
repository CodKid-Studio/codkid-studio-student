/**
 * Drop-in for ReactDOM.render(element, target) in the playground (render-gui.jsx): the student
 * login screen comes first (S-01), and the element (the editor) mounts after a successful login.
 */
import React from 'react';
import ReactDOM from 'react-dom';

import configureLogin from './configure-login';
import LoginGate from './login-gate.jsx';

const renderAfterLogin = (element, target) => {
    ReactDOM.render(
        <LoginGate {...configureLogin(window)}>{element}</LoginGate>,
        target
    );
};

export default renderAfterLogin;
