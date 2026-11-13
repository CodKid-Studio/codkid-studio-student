/**
 * Lesson gate (S-02, S-03): after login, fetch the lesson bundle, apply block visibility and
 * teacher blocks, download the project, then render the editor.
 *
 * - No lesson started (`no_lesson`): "Wait for your teacher." and check again every 10 seconds.
 * - Offline / error: a message and Try again.
 * The editor (and its VM) is created only when everything is ready, so the first toolbox
 * already is the lesson's.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import {ERROR_CODES} from '../api/contract';
import {Button, Logo} from '../ui/components.jsx';
import loginStyles from '../login/login.css';
import ui from '../ui/tokens.css';
import {chooseServerProject, openLessonSession} from './lesson-session';
import messages from './messages';

const WAIT_RETRY_MS = 10000;

class LessonGate extends React.Component {
    constructor (props) {
        super(props);
        this.state = {status: 'loading', lesson: null, projects: null};
        this.handleRetry = this.handleRetry.bind(this);
        this.open = this.open.bind(this);
    }
    componentDidMount () {
        this.open();
    }
    componentWillUnmount () {
        this.unmounted = true;
        clearTimeout(this.retryTimer);
    }
    handleRetry () {
        this.open();
    }
    open () {
        const {client, prepareProjects} = this.props;
        clearTimeout(this.retryTimer);
        this.setState({status: 'loading'});
        let lesson;
        client.getLesson()
            .then(bundle => {
                lesson = bundle;
                return openLessonSession(bundle, client);
            })
            .then(() => (prepareProjects ? prepareProjects(lesson) : this.downloadServerProjects(lesson)))
            .then(projects => {
                if (!this.unmounted) this.setState({status: 'ready', lesson, projects});
            })
            .catch(error => {
                if (this.unmounted) return;
                if (error && error.code === ERROR_CODES.NO_LESSON) {
                    this.setState({status: 'wait'});
                    this.retryTimer = setTimeout(this.open, WAIT_RETRY_MS);
                } else if (error && error.code === ERROR_CODES.UNAUTHORIZED) {
                    // onUnauthorized already sends the child back to login.
                } else {
                    this.setState({status: error && error.code === ERROR_CODES.OFFLINE ? 'offline' : 'error'});
                }
            });
    }
    /**
     * The projects to try, in order: the latest save (if any), then the starter.
     * @param {object} lesson - the bundle.
     * @returns {Promise.<Array.<{kind: string, bytes: ArrayBuffer}>>} downloaded projects.
     */
    downloadServerProjects (lesson) {
        const {client} = this.props;
        const first = chooseServerProject(lesson);
        const download = choice => client.downloadProject(choice.url).then(bytes => ({
            kind: choice.kind, savedAt: choice.savedAt, bytes
        }));
        if (first.kind === 'starter') return download(first).then(project => [project]);
        // The starter is a fallback only when the save cannot be opened in the editor.
        return Promise.all([download(first), download({kind: 'starter', url: lesson.starterUrl, savedAt: null})]);
    }
    renderStatus () {
        const {status} = this.state;
        return (
            <div
                className={classNames(ui.codkid, loginStyles.page)}
                data-testid="codkid-lesson-gate"
            >
                <div className={loginStyles.inner}>
                    <div className={loginStyles.topRow}>
                        <Logo />
                        <Button onClick={this.props.onSignOut}>
                            <FormattedMessage {...messages.logOut} />
                        </Button>
                    </div>
                    <section
                        aria-live="polite"
                        className={loginStyles.panel}
                        data-status={status}
                    >
                        {status === 'loading' ? (
                            <h1 className={loginStyles.panelTitle}><FormattedMessage {...messages.opening} /></h1>
                        ) : null}
                        {status === 'wait' ? (
                            <React.Fragment>
                                <h1 className={loginStyles.panelTitle}>
                                    <FormattedMessage {...messages.waitTitle} />
                                </h1>
                                <p className={loginStyles.help}><FormattedMessage {...messages.waitHelp} /></p>
                            </React.Fragment>
                        ) : null}
                        {status === 'offline' || status === 'error' ? (
                            <React.Fragment>
                                <h1 className={loginStyles.panelTitle}>
                                    <FormattedMessage {...messages[status]} />
                                </h1>
                                <Button
                                    variant="solid"
                                    onClick={this.handleRetry}
                                >
                                    <FormattedMessage {...messages.tryAgain} />
                                </Button>
                            </React.Fragment>
                        ) : null}
                    </section>
                </div>
            </div>
        );
    }
    render () {
        if (this.state.status !== 'ready') return this.renderStatus();
        return this.props.renderEditor({lesson: this.state.lesson, projects: this.state.projects});
    }
}

LessonGate.propTypes = {
    client: PropTypes.shape({
        downloadProject: PropTypes.func.isRequired,
        getLesson: PropTypes.func.isRequired
    }).isRequired,
    onSignOut: PropTypes.func.isRequired,
    prepareProjects: PropTypes.func, // auto-save: choose between the server and this iPad
    renderEditor: PropTypes.func.isRequired
};

export default LessonGate;
