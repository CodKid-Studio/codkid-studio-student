/**
 * Wraps the editor during a lesson and follows the teacher (S-15): asks the API for the current
 * phase every 2 seconds and shows the screen of its mode. The editor stays mounted under every
 * mode, so the student's work is never lost by a change of phase.
 *
 *   guide      the editor with the step guide
 *   challenge  the editor
 *   play       the finished game, without the editor (sample-switch.js)
 *   others     the editor is covered by a message
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages} from 'react-intl';

import {getEditor, whenEditorReady} from '../editor/editor-bridge.jsx';
import StepGuide from '../guide/step-guide.jsx';
import NoticeScreen from '../screens/notice-screen.jsx';
import KeyPad from './key-pad.jsx';
import getProjectKeys from './project-keys';
import SampleSwitch from './sample-switch';
import styles from './lesson-shell.css';

const POLL_MS = 2000;

const messages = defineMessages({
    opening: {
        id: 'codkid.phase.opening',
        defaultMessage: 'Opening your lesson…',
        description: 'Student lesson screen (CodKid)'
    },
    ready: {
        id: 'codkid.phase.ready',
        defaultMessage: 'You are ready!',
        description: 'Student screen in the warm up (CodKid)'
    },
    wait: {
        id: 'codkid.phase.wait',
        defaultMessage: 'Wait for your teacher.',
        description: 'Student screen in the warm up (CodKid)'
    },
    look: {
        id: 'codkid.phase.look',
        defaultMessage: 'Look at your teacher.',
        description: 'Student screen while the teacher talks (CodKid)'
    },
    breakTime: {
        id: 'codkid.phase.breakTime',
        defaultMessage: 'Break time!',
        description: 'Locked student screen (CodKid)'
    },
    putDown: {
        id: 'codkid.phase.putDown',
        defaultMessage: 'Put your iPad down.',
        description: 'Locked student screen (CodKid)'
    },
    openingGame: {
        id: 'codkid.phase.openingGame',
        defaultMessage: 'Opening the game…',
        description: 'Student screen before the finished game (CodKid)'
    },
    openingWork: {
        id: 'codkid.phase.openingWork',
        defaultMessage: 'Opening your work…',
        description: 'Student screen after the finished game (CodKid)'
    },
    failed: {
        id: 'codkid.phase.failed',
        defaultMessage: 'It did not open.',
        description: 'Student screen when the game or the work did not load (CodKid)'
    },
    retry: {
        id: 'codkid.phase.retry',
        defaultMessage: 'Try again',
        description: 'Student screen when the game or the work did not load (CodKid)'
    }
});

const COVERS = {
    waiting: {icon: '👋', lines: [messages.ready, messages.wait]},
    lock: {icon: '☕', lines: [messages.breakTime, messages.putDown]},
    // Their own screens come with S-16 and S-12.
    quiz: {icon: '👀', lines: [messages.look]},
    gallery: {icon: '👀', lines: [messages.look]}
};

const SWITCH_IDLE = 'idle';
const SWITCH_BUSY = 'busy';
const SWITCH_FAILED = 'failed';

class LessonShell extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            editorReady: false,
            keys: [],
            mode: null, // from the API; null until the first answer
            paused: false,
            step: 0,
            switching: SWITCH_IDLE
        };
        this.mounted = false;
        this.timer = null;
        this.sampleSwitch = new SampleSwitch(props.api, whenEditorReady);
        this.poll = this.poll.bind(this);
        this.handleKey = this.handleKey.bind(this);
        this.handleRetry = this.handleRetry.bind(this);
        this.handleStep = this.handleStep.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        whenEditorReady().then(() => {
            if (this.mounted) this.setState({editorReady: true});
        });
        this.poll();
    }
    componentDidUpdate (prevProps, prevState) {
        const isPlay = this.state.mode === 'play';
        if (isPlay !== (prevState.mode === 'play')) this.switchTo(isPlay);
        if (this.getCover() && !this.getCover(prevState)) this.stopWork();
        if (this.state.mode !== prevState.mode || this.state.switching !== prevState.switching) {
            // The space for the editor changed: blocks and stage measure themselves on resize.
            window.dispatchEvent(new Event('resize'));
        }
    }
    componentWillUnmount () {
        this.mounted = false;
        clearTimeout(this.timer);
    }
    async poll () {
        try {
            const phase = await this.props.api.getPhase();
            if (!this.mounted) return;
            if (phase.materialId === this.props.lesson.material.id) {
                this.setState({mode: phase.mode, paused: phase.paused});
            } else {
                this.props.onLessonChange();
                return;
            }
        } catch (error) {
            if (!this.mounted) return;
            if (error.code === 'unauthorized') {
                this.props.onSessionEnd();
                return;
            }
            if (error.code === 'no_lesson') this.setState({mode: 'waiting', paused: false});
            // An API without phases: just build.
            if (error.code === 'not_found') this.setState({mode: 'guide', paused: false});
            // Offline: stay on the current screen and keep asking.
        }
        this.timer = setTimeout(this.poll, this.props.pollMs);
    }
    switchTo (play) {
        this.setState({switching: SWITCH_BUSY});
        this.sampleSwitch.show(play).then(
            () => {
                if (!this.mounted || (this.state.mode === 'play') !== play) return;
                const editor = getEditor();
                this.setState({
                    keys: play && editor ? getProjectKeys(editor.vm) : [],
                    switching: SWITCH_IDLE
                });
            },
            () => {
                if (!this.mounted || (this.state.mode === 'play') !== play) return;
                this.setState({switching: SWITCH_FAILED});
            }
        );
    }
    // Quiet the running project and close the iPad keyboard.
    stopWork () {
        const editor = getEditor();
        if (editor) editor.vm.stopAll();
        if (document.activeElement) document.activeElement.blur();
    }
    // What covers the editor, as NoticeScreen props, or null.
    getCover ({editorReady, mode, paused, switching} = this.state) {
        if (paused) return {icon: '👀', lines: [messages.look]};
        if (COVERS[mode]) return COVERS[mode];
        if (!mode || !editorReady) return {lines: [messages.opening]};
        if (switching === SWITCH_BUSY) {
            return {lines: [mode === 'play' ? messages.openingGame : messages.openingWork]};
        }
        if (switching === SWITCH_FAILED) {
            return {button: messages.retry, lines: [messages.failed], onButton: this.handleRetry};
        }
        return null;
    }
    handleKey (data) {
        const editor = getEditor();
        if (editor) editor.vm.postIOData('keyboard', data);
    }
    handleRetry () {
        this.switchTo(this.state.mode === 'play');
    }
    handleStep (step) {
        this.setState({step});
    }
    render () {
        const {keys, mode, step} = this.state;
        const {steps} = this.props.lesson.material;
        const cover = this.getCover();
        const isPlay = mode === 'play';
        return (
            <div
                className={styles.shell}
                data-mode={mode}
            >
                {mode === 'guide' && steps.length ? (
                    <StepGuide
                        step={step}
                        steps={steps}
                        onStep={this.handleStep}
                    />
                ) : null}
                <div
                    className={isPlay ? styles.player : styles.editor}
                    // Keeps focus and taps out of a covered editor. React 16 passes it on as a string.
                    inert={cover ? '' : null}
                >{this.props.children}</div>
                {isPlay && keys.length ? (
                    <KeyPad
                        keys={keys}
                        onKey={this.handleKey}
                    />
                ) : null}
                {cover ? <NoticeScreen {...cover} /> : null}
            </div>
        );
    }
}

LessonShell.propTypes = {
    api: PropTypes.object.isRequired, // createStudentApi()
    children: PropTypes.node,
    lesson: PropTypes.object.isRequired, // the body of GET /student/lesson
    onLessonChange: PropTypes.func.isRequired, // the teacher started another material
    onSessionEnd: PropTypes.func.isRequired, // the API no longer accepts the session
    pollMs: PropTypes.number
};

LessonShell.defaultProps = {
    pollMs: POLL_MS
};

export default LessonShell;
