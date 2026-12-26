/**
 * After the login: opens the lesson the teacher started (S-02), and renders its children (the
 * editor, inside the LessonShell that follows the teacher) only when it is ready. While no lesson
 * is started, the child waits here and the app keeps asking, so the lesson opens by itself.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages} from 'react-intl';

import LessonShell from '../phase/lesson-shell.jsx';
import NoticeScreen from '../screens/notice-screen.jsx';
import {getLesson} from './lesson-store';
import loadLesson from './load-lesson';

const POLL_MS = 10000;

const STATUS_LOADING = 'loading';
const STATUS_WAITING = 'waiting'; // no lesson started yet
const STATUS_FAILED = 'failed';
const STATUS_OPEN = 'open';

const messages = defineMessages({
    opening: {
        id: 'codkid.lesson.opening',
        defaultMessage: 'Opening your lesson…',
        description: 'Student lesson loading screen (CodKid)'
    },
    ready: {
        id: 'codkid.lesson.ready',
        defaultMessage: 'You are ready!',
        description: 'Shown until the teacher starts the lesson (CodKid)'
    },
    wait: {
        id: 'codkid.lesson.wait',
        defaultMessage: 'Wait for your teacher.',
        description: 'Shown until the teacher starts the lesson (CodKid)'
    },
    failed: {
        id: 'codkid.lesson.failed',
        defaultMessage: 'Can\'t open the lesson.',
        description: 'Student lesson loading screen (CodKid)'
    },
    retry: {
        id: 'codkid.lesson.retry',
        defaultMessage: 'Try again',
        description: 'Student lesson loading screen (CodKid)'
    }
});

class LessonGate extends React.Component {
    constructor (props) {
        super(props);
        this.state = {status: props.api ? STATUS_LOADING : STATUS_OPEN};
        this.timer = null;
        this.mounted = false;
        this.load = this.load.bind(this);
        this.handleRetry = this.handleRetry.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        if (this.props.api) this.load();
    }
    componentWillUnmount () {
        this.mounted = false;
        clearTimeout(this.timer);
    }
    load () {
        return loadLesson(this.props.api).then(
            () => {
                if (this.mounted) this.setState({status: STATUS_OPEN});
            },
            error => {
                if (!this.mounted) return;
                if (error.code === 'unauthorized') {
                    this.props.onSessionEnd();
                } else if (error.code === 'no_lesson') {
                    this.setState({status: STATUS_WAITING});
                    this.timer = setTimeout(this.load, this.props.pollMs);
                } else {
                    this.setState({status: STATUS_FAILED});
                }
            }
        );
    }
    handleRetry () {
        this.setState({status: STATUS_LOADING});
        this.load();
    }
    render () {
        switch (this.state.status) {
        case STATUS_OPEN:
            if (!this.props.api) return this.props.children;
            return (
                <LessonShell
                    api={this.props.api}
                    lesson={getLesson()}
                    onLessonChange={this.handleRetry}
                    onSessionEnd={this.props.onSessionEnd}
                >{this.props.children}</LessonShell>
            );
        case STATUS_WAITING:
            return (
                <NoticeScreen
                    icon="👋"
                    lines={[messages.ready, messages.wait]}
                />
            );
        case STATUS_FAILED:
            return (
                <NoticeScreen
                    button={messages.retry}
                    lines={[messages.failed]}
                    onButton={this.handleRetry}
                />
            );
        default:
            return <NoticeScreen lines={[messages.opening]} />;
        }
    }
}

LessonGate.propTypes = {
    api: PropTypes.object, // createStudentApi(); without it (developers) the editor opens right away
    children: PropTypes.node,
    onSessionEnd: PropTypes.func, // the API no longer accepts the session
    pollMs: PropTypes.number
};

LessonGate.defaultProps = {
    onSessionEnd: () => {},
    pollMs: POLL_MS
};

export default LessonGate;
