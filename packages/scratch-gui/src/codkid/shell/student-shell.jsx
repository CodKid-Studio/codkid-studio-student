/**
 * The CodKid editor shell, rendered by the upstream GUI in place of its menu bar
 * (components/gui/gui.jsx, `codkidShell`). It holds the top bar and the lesson controllers
 * (project loader), and covers the editor until the lesson's project is loaded, so the upstream
 * default project is never shown.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import {initialOf, textColorOn} from '../login/login-logic';
import LessonProjectLoader from '../lesson/lesson-project-loader.jsx';
import {Button, Logo, Toast} from '../ui/components.jsx';
import ui from '../ui/tokens.css';
import LessonPill from './lesson-pill.jsx';
import MySaves from './my-saves.jsx';
import SaveStatus from './save-status.jsx';
import messages from './messages';
import styles from './shell.css';

class StudentShell extends React.Component {
    constructor (props) {
        super(props);
        this.state = {loaded: false, failed: false, toast: null};
        this.handleProjectLoaded = this.handleProjectLoaded.bind(this);
    }
    componentDidMount () {
        this.unsubscribeSteps = this.props.stepStore.subscribe((step, reason) => {
            if (reason === 'done') this.showToast(messages.greatJob);
        });
    }
    componentWillUnmount () {
        this.unsubscribeSteps();
        clearTimeout(this.toastTimer);
    }
    showToast (message) {
        clearTimeout(this.toastTimer);
        this.setState({toast: message});
        this.toastTimer = setTimeout(() => this.setState({toast: null}), 4000);
    }
    handleProjectLoaded (project, vm) {
        this.setState({loaded: !!project, failed: !project});
        // Auto-save starts only after the lesson's project is in the VM.
        if (project) this.props.saveSession.attach(vm, this.props.stepStore);
    }
    render () {
        const {lesson, projects, saveSession, student, stepStore, onSignOut} = this.props;
        return (
            <div className={ui.codkid}>
                <header
                    className={styles.topBar}
                    data-testid="codkid-top-bar"
                >
                    <div className={styles.left}><Logo /></div>
                    <div className={styles.middle}>
                        <LessonPill
                            store={stepStore}
                            title={lesson.material.title}
                        />
                    </div>
                    <div className={styles.right}>
                        <SaveStatus session={saveSession} />
                        <MySaves session={saveSession} />
                        <span className={styles.avatar}>
                            <span
                                aria-hidden="true"
                                className={styles.avatarCircle}
                                style={{background: student.displayColor, color: textColorOn(student.displayColor)}}
                            >
                                {initialOf(student.firstName)}
                            </span>
                            <span data-testid="codkid-student-name">{student.firstName}</span>
                        </span>
                        <Button
                            data-testid="codkid-log-out"
                            variant="warn"
                            onClick={onSignOut}
                        >
                            <FormattedMessage {...messages.logOut} />
                        </Button>
                    </div>
                </header>
                <LessonProjectLoader
                    projects={projects}
                    title={lesson.material.title}
                    onDone={this.handleProjectLoaded}
                />
                {this.state.loaded ? null : (
                    <div
                        aria-live="polite"
                        className={classNames(ui.codkid, styles.cover)}
                        data-testid="codkid-editor-cover"
                    >
                        <FormattedMessage {...(this.state.failed ? messages.loadFailed : messages.opening)} />
                    </div>
                )}
                {this.state.toast ? (
                    <Toast><FormattedMessage {...this.state.toast} /></Toast>
                ) : null}
                {this.props.children}
            </div>
        );
    }
}

StudentShell.propTypes = {
    children: PropTypes.node,
    lesson: PropTypes.shape({
        material: PropTypes.shape({title: PropTypes.string.isRequired}).isRequired
    }).isRequired,
    onSignOut: PropTypes.func.isRequired,
    projects: PropTypes.arrayOf(PropTypes.object).isRequired,
    saveSession: PropTypes.shape({
        attach: PropTypes.func.isRequired,
        getStatus: PropTypes.func.isRequired,
        listHistory: PropTypes.func.isRequired,
        subscribeStatus: PropTypes.func.isRequired
    }).isRequired,
    stepStore: PropTypes.shape({subscribe: PropTypes.func.isRequired}).isRequired,
    student: PropTypes.shape({
        displayColor: PropTypes.string,
        firstName: PropTypes.string.isRequired
    }).isRequired
};

export default StudentShell;
