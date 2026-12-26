/**
 * Wraps the editor during a lesson and follows the teacher (S-15): asks the API for the current
 * phase every 2 seconds and shows the screen of its mode. The editor stays mounted under every
 * mode, so the student's work is never lost by a change of phase.
 *
 *   guide      the editor with the step guide
 *   challenge  the editor with the challenge cards
 *   quiz       the quiz, over the editor
 *   play       the finished game, without the editor (sample-switch.js)
 *   others     the editor is covered by a message
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages} from 'react-intl';

import ChallengeBar from '../challenge/challenge-bar.jsx';
import {getEditor, whenEditorReady} from '../editor/editor-bridge.jsx';
import StepGuide from '../guide/step-guide.jsx';
import Quiz from '../quiz/quiz.jsx';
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
    mission: {
        id: 'codkid.phase.mission',
        defaultMessage: 'Today: {title}',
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
    lock: {icon: '☕', lines: [messages.breakTime, messages.putDown]},
    // Its own screen comes with S-12.
    gallery: {icon: '👀', lines: [messages.look]}
};

const SWITCH_IDLE = 'idle';
const SWITCH_BUSY = 'busy';
const SWITCH_FAILED = 'failed';

class LessonShell extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            challenge: {done: [], picked: null},
            editorReady: false,
            keys: [],
            mode: null, // from the API; null until the first answer
            paused: false,
            phaseIndex: null,
            step: 0,
            switching: SWITCH_IDLE
        };
        this.mounted = false;
        this.timer = null;
        this.sampleSwitch = new SampleSwitch(props.api, whenEditorReady);
        this.poll = this.poll.bind(this);
        this.handleChallenge = this.handleChallenge.bind(this);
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
        const isHidden = state => !!this.getCover(state) || this.hasQuiz(state);
        if (isHidden(this.state) && !isHidden(prevState)) this.stopWork();
        if (['keys', 'mode', 'switching'].some(name => this.state[name] !== prevState[name])) {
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
                this.setState({mode: phase.mode, paused: phase.paused, phaseIndex: phase.phaseIndex});
                this.updateKeys();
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
                this.setState({switching: SWITCH_IDLE});
                this.updateKeys();
            },
            () => {
                if (!this.mounted || (this.state.mode === 'play') !== play) return;
                this.setState({switching: SWITCH_FAILED});
            }
        );
    }
    // The keys the open project uses. In the editor they change while the child builds.
    updateKeys () {
        const editor = getEditor();
        if (!editor || !editor.isShowingProject) return;
        const keys = getProjectKeys(editor.vm);
        const names = list => list.map(key => key.name).join();
        if (names(keys) !== names(this.state.keys)) this.setState({keys});
    }
    // What the material has for the current phase: quiz, challenges.
    getPhaseContent ({phaseIndex} = this.state) {
        return (this.props.lesson.phases || [])[phaseIndex] || {};
    }
    // Quiet the running project and close the iPad keyboard.
    stopWork () {
        const editor = getEditor();
        if (editor) editor.vm.stopAll();
        if (document.activeElement) document.activeElement.blur();
    }
    // What covers the editor, as NoticeScreen props, or null.
    getCover (state = this.state) {
        const {editorReady, mode, paused, switching} = state;
        if (paused) return {icon: '👀', lines: [messages.look]};
        if (mode === 'waiting') {
            const {title} = this.props.lesson.material;
            return {lines: [{...messages.mission, values: {title}}, messages.wait]};
        }
        if (COVERS[mode]) return COVERS[mode];
        if (mode === 'quiz' && !this.hasQuiz(state)) return {icon: '👀', lines: [messages.look]};
        if (!mode || !editorReady) return {lines: [messages.opening]};
        if (switching === SWITCH_BUSY) {
            return {lines: [mode === 'play' ? messages.openingGame : messages.openingWork]};
        }
        if (switching === SWITCH_FAILED) {
            return {button: messages.retry, lines: [messages.failed], onButton: this.handleRetry};
        }
        return null;
    }
    hasQuiz (state = this.state) {
        const {quiz} = this.getPhaseContent(state);
        return state.mode === 'quiz' && !!quiz && quiz.length > 0;
    }
    handleChallenge (challenge) {
        this.setState({challenge});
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
        // For the teacher's overview. The next step sends the number again, so a miss does not matter.
        this.props.api.sendProgress(step).catch(() => {});
    }
    render () {
        const {challenge, keys, mode, step} = this.state;
        const {challenges = [], quiz} = this.getPhaseContent();
        const {steps} = this.props.lesson.material;
        const cover = this.getCover();
        const isPlay = mode === 'play';
        const showQuiz = this.hasQuiz();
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
                {mode === 'challenge' && challenges.length ? (
                    <ChallengeBar
                        challenges={challenges}
                        value={challenge}
                        onChange={this.handleChallenge}
                    />
                ) : null}
                <div
                    className={isPlay ? styles.player : styles.editor}
                    // Keeps focus and taps out of a covered editor. React 16 passes it on as a string.
                    inert={cover || showQuiz ? '' : null}
                >{this.props.children}</div>
                {(isPlay || mode === 'guide' || mode === 'challenge') && keys.length ? (
                    <KeyPad
                        compact={!isPlay}
                        keys={keys}
                        onKey={this.handleKey}
                    />
                ) : null}
                {showQuiz ? (
                    <Quiz
                        api={this.props.api}
                        questions={quiz}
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
