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
import {Button, Logo} from '../ui/components.jsx';
import ui from '../ui/tokens.css';
import messages from './messages';
import styles from './shell.css';

class StudentShell extends React.Component {
    constructor (props) {
        super(props);
        this.state = {loaded: false, failed: false};
        this.handleProjectLoaded = this.handleProjectLoaded.bind(this);
    }
    handleProjectLoaded (project) {
        this.setState({loaded: !!project, failed: !project});
        if (this.props.onProjectLoaded) this.props.onProjectLoaded(project);
    }
    render () {
        const {lesson, projects, student, onSignOut, middle, right} = this.props;
        return (
            <div className={ui.codkid}>
                <header
                    className={styles.topBar}
                    data-testid="codkid-top-bar"
                >
                    <div className={styles.left}><Logo /></div>
                    <div className={styles.middle}>
                        {middle || (
                            <div className={styles.lessonPill}>
                                <span className={styles.lessonTitle}>{lesson.material.title}</span>
                            </div>
                        )}
                    </div>
                    <div className={styles.right}>
                        {right}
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
    middle: PropTypes.node,
    onProjectLoaded: PropTypes.func,
    onSignOut: PropTypes.func.isRequired,
    projects: PropTypes.arrayOf(PropTypes.object).isRequired,
    right: PropTypes.node,
    student: PropTypes.shape({
        displayColor: PropTypes.string,
        firstName: PropTypes.string.isRequired
    }).isRequired
};

export default StudentShell;
