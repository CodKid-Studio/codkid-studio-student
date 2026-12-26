/**
 * Drop-in for ReactDOM.render(element, target) in the playground (render-gui.jsx): the student
 * login screen comes first (S-01), then the lesson is opened (S-02), and then the element (the editor)
 * mounts. With a teacher's #view= link there is no login and no lesson (O-18).
 */
import React from 'react';
import ReactDOM from 'react-dom';

import getApiBaseUrl from '../api/base-url';
import createStudentApi from '../api/student-api';
import LessonGate from '../lesson/lesson-gate.jsx';
import ProjectView, {takeViewToken} from '../view/project-view.jsx';
import configureLogin from './configure-login';
import LoginGate from './login-gate.jsx';
import {clearSession, getSession} from './session';

const renderAfterLogin = (element, target) => {
    const viewToken = takeViewToken(window);
    if (viewToken) {
        const viewApi = createStudentApi({
            baseUrl: getApiBaseUrl(process.env.CODKID_API_URL, window.location),
            getToken: () => viewToken
        });
        ReactDOM.render(<ProjectView api={viewApi}>{element}</ProjectView>, target);
        return;
    }
    const {api, ...loginProps} = configureLogin(window);
    // Without a session the login was skipped (session.js shouldShowLogin): just show the editor.
    const AfterLogin = () => (
        <LessonGate
            api={getSession() ? api : null}
            onSessionEnd={clearSession}
        >{element}</LessonGate>
    );
    ReactDOM.render(
        <LoginGate {...loginProps}><AfterLogin /></LoginGate>,
        target
    );
};

export default renderAfterLogin;
