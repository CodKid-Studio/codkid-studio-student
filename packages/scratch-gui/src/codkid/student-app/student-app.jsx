/**
 * CodKid student app root: runtime config → (set up this iPad) → login (S-01) → lesson (S-02, S-03)
 * → editor.
 *
 * The editor itself (the upstream GUI) is rendered by `renderEditor`, given by the entry point,
 * so this component does not import the GUI and stays easy to test.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {IntlProvider} from 'react-intl';

import {createAppApiClient, createSession} from '../api';
import {createSaveSession} from '../autosave/save-session';
import {loadRuntimeConfig, readQrParams, rememberTenant, resolveTenant} from '../config/runtime-config';
import LessonGate from '../lesson/lesson-gate.jsx';
import {closeLessonSession} from '../lesson/lesson-session';
import LoginScreen from '../login/login-screen.jsx';
import TenantSetup from '../login/tenant-setup.jsx';
import ui from '../ui/tokens.css';

const PHASES = ['starting', 'setup', 'login', 'editor'];

/**
 * Drop the QR card's class and student from the address bar after reading them, so a reload or
 * the next child on this iPad does not get the card's name picked again. Other params stay.
 */
const forgetCardParams = () => {
    try {
        const url = new URL(window.location.href);
        if (!url.searchParams.has('class') && !url.searchParams.has('student')) return;
        url.searchParams.delete('class');
        url.searchParams.delete('student');
        window.history.replaceState(window.history.state, '', url.toString());
    } catch (e) {
        // old browser: keep the URL
    }
};

class StudentApp extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            phase: 'starting',
            tenant: null,
            card: null,
            unknownTenant: null,
            loginKey: 0
        };
        [
            'handleSignedIn', 'handleCard', 'handleTenant', 'handleUnknownTenant',
            'handleUnauthorized', 'handleSignOut', 'renderLessonEditor'
        ].forEach(name => {
            this[name] = this[name].bind(this);
        });
    }
    componentDidMount () {
        const search = this.props.search;
        (this.props.loadConfig || loadRuntimeConfig)().then(config => {
            this.session = this.props.session || createSession();
            const {client} = this.props.client ? {client: this.props.client} :
                createAppApiClient({config, search, session: this.session, onUnauthorized: this.handleUnauthorized});
            this.client = client;
            const qr = readQrParams(search);
            const tenant = resolveTenant({search, config});
            const signedIn = this.session.get();
            // A scanned card for another child ends the old session on this tab.
            if (signedIn && qr.studentId && signedIn.student.id !== qr.studentId) this.session.clear();
            forgetCardParams();
            let phase = 'setup';
            if (this.session.get()) phase = 'editor';
            else if (tenant) phase = 'login';
            this.setState({phase, tenant, card: qr.classId ? qr : null});
        });
    }
    handleSignedIn ({result, classId}) {
        this.session.set(Object.assign({classId, tenantCode: this.state.tenant}, result));
        this.setState({phase: 'editor', card: null});
    }
    handleCard (card) {
        rememberTenant(card.tenant);
        this.setState(state => ({
            phase: 'login', tenant: card.tenant, card, unknownTenant: null, loginKey: state.loginKey + 1
        }));
    }
    handleTenant (tenant) {
        rememberTenant(tenant);
        this.setState(state => ({phase: 'login',
            tenant,
            card: null,
            unknownTenant: null,
            loginKey: state.loginKey + 1}));
    }
    handleUnknownTenant () {
        this.setState(state => ({phase: 'setup', unknownTenant: state.tenant}));
    }
    handleUnauthorized () {
        // The token expired or the teacher re-issued the key: back to the login screen.
        if (this.session) this.session.clear();
        if (this.state.phase === 'editor') this.handleSignOut();
    }
    handleSignOut () {
        if (this.signingOut) return;
        this.signingOut = true;
        // Save what is not saved yet (to this iPad first, then the API), then clear everything of
        // this child: lesson blocks, teacher blocks, session. The page then reloads
        // (onSignedOut), which also resets the project and the VM.
        const saved = this.saveSession ? this.saveSession.flush('logout') : Promise.resolve();
        saved.then(() => this.finishSignOut());
    }
    finishSignOut () {
        if (this.saveSession) this.saveSession.detach();
        this.saveSession = null;
        closeLessonSession();
        if (this.session) this.session.clear();
        if (this.props.onSignedOut) {
            this.props.onSignedOut();
            return;
        }
        this.signingOut = false;
        this.setState(state => ({phase: 'login', card: null, loginKey: state.loginKey + 1}));
    }
    getSaveSession () {
        const session = this.session.get();
        if (!session) return null;
        if (!this.saveSession) {
            this.saveSession = this.props.createSaveSession ?
                this.props.createSaveSession({client: this.client, student: session.student}) :
                createSaveSession({client: this.client, student: session.student});
        }
        return this.saveSession;
    }
    renderLessonEditor ({lesson, projects}) {
        const session = this.session.get();
        if (!session) return null;
        return this.props.renderEditor({
            client: this.client,
            lesson,
            projects,
            saveSession: this.getSaveSession(),
            session: this.session,
            student: session.student,
            onSignOut: this.handleSignOut
        });
    }
    renderPhase () {
        const {phase, tenant, card, unknownTenant, loginKey} = this.state;
        switch (phase) {
        case 'setup':
            return (
                <TenantSetup
                    unknownCode={unknownTenant}
                    onCard={this.handleCard}
                    onTenant={this.handleTenant}
                />
            );
        case 'login':
            return (
                <LoginScreen
                    card={card}
                    client={this.client}
                    key={loginKey}
                    tenantCode={tenant}
                    onCard={this.handleCard}
                    onSignedIn={this.handleSignedIn}
                    onUnknownTenant={this.handleUnknownTenant}
                />
            );
        case 'editor':
            return (
                <LessonGate
                    client={this.client}
                    prepareProjects={this.getSaveSession().prepareProjects}
                    renderEditor={this.renderLessonEditor}
                    onSignOut={this.handleSignOut}
                />
            );
        default:
            return (
                <div
                    className={classNames(ui.codkid)}
                    data-testid="codkid-starting"
                />
            );
        }
    }
    render () {
        return (
            <IntlProvider
                locale="en"
                messages={{}}
            >
                {this.renderPhase()}
            </IntlProvider>
        );
    }
}

StudentApp.propTypes = {
    client: PropTypes.object, // for tests
    createSaveSession: PropTypes.func, // for tests
    loadConfig: PropTypes.func, // for tests
    onSignedOut: PropTypes.func, // e.g. reload the page for a fresh editor
    renderEditor: PropTypes.func.isRequired,
    search: PropTypes.string.isRequired,
    session: PropTypes.object // for tests
};

export {PHASES};
export default StudentApp;
