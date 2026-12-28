/**
 * Wraps the editor during a lesson and follows the teacher (S-15): asks the API for the current
 * phase every 2 seconds and shows the screen of its mode. The editor stays mounted under every
 * mode, so the student's work is never lost by a change of phase.
 *
 *   guide      the editor with the step guide
 *   challenge  the editor with the challenge cards
 *   quiz       a message: the class answers together on the projector (quiz/quiz.jsx is not used)
 *   play       the finished game, without the editor (project-switch.js)
 *   gallery    the class gallery, or a friend's game (project-switch.js)
 *   waiting    a mini-game when the teacher sent one (minigame/), else a message
 *   lock       a message: the break, or the big screen in any other phase
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages} from 'react-intl';

import {StudentApiError} from '../api/student-api';
import ChallengeBar from '../challenge/challenge-bar.jsx';
import {getEditor, whenEditorReady} from '../editor/editor-bridge.jsx';
import Gallery from '../gallery/gallery.jsx';
import StepGuide from '../guide/step-guide.jsx';
import MINI_GAMES from '../minigame/mini-games';
import AutoSave from '../save/auto-save';
import ProgressReport from '../save/progress-report';
import StageShare from '../save/stage-share';
import NoticeScreen from '../screens/notice-screen.jsx';
import FriendBar from './friend-bar.jsx';
import KeyPad from './key-pad.jsx';
import getProjectKeys from './project-keys';
import ProjectSwitch from './project-switch';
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
    bigScreen: {
        id: 'codkid.phase.bigScreen',
        defaultMessage: 'Look at the big screen.',
        description: 'Student screen while the class answers together (CodKid)'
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
    lock: {icon: 'cup', lines: [messages.breakTime, messages.putDown]},
    quiz: {icon: 'eyes', lines: [messages.bigScreen]}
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
            friend: null, // the work of the gallery that is open
            keys: [],
            miniGame: null, // {id, type, data} from the teacher
            mode: null, // from the API; null until the first answer
            paused: false,
            phaseIndex: null,
            phaseName: null,
            // Where the child was in this lesson, after a reload or a new login.
            step: Math.min(props.lesson.stepIndex || 0, props.lesson.material.steps.length),
            switching: SWITCH_IDLE
        };
        this.mounted = false;
        this.timer = null;
        this.projectSwitch = new ProjectSwitch(props.api, whenEditorReady);
        this.autoSave = new AutoSave({
            api: props.api,
            materialId: props.lesson.material.id,
            projectSwitch: this.projectSwitch
        });
        this.progressReport = new ProgressReport({
            api: props.api,
            getStep: () => this.state.step,
            retryMs: props.retryMs
        });
        this.isProgressKnown = false; // false: the API may not have the step
        this.lessonStartedAt = null;
        this.stageShare = new StageShare({api: props.api, getStep: () => this.state.step});
        this.handleBackToGallery = this.handleBackToGallery.bind(this);
        this.handlePlayWork = this.handlePlayWork.bind(this);
        this.handleShare = this.handleShare.bind(this);
        this.handleVisibility = this.handleVisibility.bind(this);
        this.fitGame = this.fitGame.bind(this);
        this.setBox = this.setBox.bind(this);
        this.gameScale = 1;
        this.poll = this.poll.bind(this);
        this.handleChallenge = this.handleChallenge.bind(this);
        this.handleKey = this.handleKey.bind(this);
        this.handleRetry = this.handleRetry.bind(this);
        this.handleStep = this.handleStep.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        whenEditorReady().then(({vm}) => {
            if (!this.mounted) return;
            this.setState({editorReady: true});
            this.autoSave.start(vm);
            this.stageShare.start(vm);
        });
        document.addEventListener('visibilitychange', this.handleVisibility);
        window.addEventListener('resize', this.fitGame);
        this.poll();
    }
    componentDidUpdate (prevProps, prevState) {
        // The bars around the editor changed. The block area and the stage measure themselves again
        // only when the window is resized.
        if (['editorReady', 'friend', 'keys', 'mode', 'switching'].some(name => this.state[name] !== prevState[name])) {
            window.dispatchEvent(new Event('resize'));
        }
        // Save before a game opens. ProjectSwitch does one after the other.
        if (this.state.mode !== prevState.mode) this.saveSoon();
        if (this.getGameKey() !== this.getGameKey(prevState)) this.switchProject();
        // Every way to change the step ends here, not only the buttons of the guide.
        if (this.state.step !== prevState.step) this.progressReport.send();
        const isHidden = state => !!this.getCover(state) || !!this.getMiniGame(state) ||
            (state.mode === 'gallery' && !state.friend);
        if (isHidden(this.state) && !isHidden(prevState)) this.stopWork();
        if (['keys', 'mode', 'switching'].some(name => this.state[name] !== prevState[name])) {
            // The space for the editor changed: blocks and stage measure themselves on resize.
            window.dispatchEvent(new Event('resize'));
        }
    }
    componentWillUnmount () {
        this.mounted = false;
        clearTimeout(this.timer);
        this.autoSave.stop();
        this.progressReport.stop();
        this.stageShare.stop();
        document.removeEventListener('visibilitychange', this.handleVisibility);
        window.removeEventListener('resize', this.fitGame);
    }
    async poll () {
        try {
            const phase = await this.props.api.getPhase();
            if (!this.mounted) return;
            if (phase.materialId === this.props.lesson.material.id) {
                this.setState(({friend}) => ({
                    friend: phase.mode === 'gallery' ? friend : null,
                    miniGame: phase.miniGame || null,
                    mode: phase.mode,
                    paused: phase.paused,
                    phaseIndex: phase.phaseIndex,
                    phaseName: phase.phaseName
                }));
                this.updateKeys();
                this.syncProgress(phase.lessonStartedAt);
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
            this.isProgressKnown = false;
            if (error.code === 'no_lesson') {
                this.setState({friend: null, miniGame: null, mode: 'waiting', paused: false});
            }
            // An API without phases: just build.
            if (error.code === 'not_found') this.setState({mode: 'guide', paused: false});
            // Offline: stay on the current screen and keep asking.
        }
        this.timer = setTimeout(this.poll, this.props.pollMs);
    }
    // Report the step after the login, after a lost connection, and when the teacher starts the same
    // lesson again: the API counts the steps of every start separately.
    syncProgress (lessonStartedAt) {
        if (this.isProgressKnown && lessonStartedAt === this.lessonStartedAt) return;
        this.isProgressKnown = true;
        this.lessonStartedAt = lessonStartedAt;
        this.progressReport.send();
    }
    // The game on the screen instead of the editor, as ProjectSwitch wants it, or null.
    getGame ({friend, mode} = this.state) {
        const {api} = this.props;
        if (mode === 'play') {
            return {
                key: 'sample',
                // The URLs of the first bundle may be too old by now, so ask again.
                getUrl: async () => {
                    const {sampleUrl} = await api.getLesson();
                    if (!sampleUrl) throw new StudentApiError('no_sample', 0);
                    return sampleUrl;
                }
            };
        }
        if (mode === 'gallery' && friend) return {key: friend.id, getUrl: () => api.getWorkUrl(friend.id)};
        return null;
    }
    getGameKey (state) {
        const game = this.getGame(state);
        return game && game.key;
    }
    switchProject () {
        const key = this.getGameKey();
        this.setState({switching: SWITCH_BUSY});
        const finish = switching => {
            if (!this.mounted || this.getGameKey() !== key) return;
            this.setState({switching});
            this.updateKeys();
        };
        this.projectSwitch.show(this.getGame()).then(() => finish(SWITCH_IDLE), () => finish(SWITCH_FAILED));
    }
    setBox (element) {
        this.box = element;
    }
    // Make the game as big as the space between the bar and the keys allows.
    fitGame () {
        const game = this.box && this.box.firstElementChild;
        if (!this.getGame() || !game || !game.offsetWidth || !game.offsetHeight) return;
        const scale = Math.min(
            this.box.clientWidth / game.offsetWidth,
            this.box.clientHeight / game.offsetHeight
        );
        if (Math.abs(scale - this.gameScale) < 0.005) return;
        this.gameScale = scale;
        this.box.style.setProperty('--game-scale', scale);
        // The stage keeps its place on the page for taps: let it measure again.
        window.dispatchEvent(new Event('resize'));
    }
    // The keys the open project uses. In the editor they change while the child builds.
    updateKeys () {
        const editor = getEditor();
        if (!editor || !editor.isShowingProject) return;
        const keys = getProjectKeys(editor.vm);
        const names = list => list.map(key => key.name).join();
        if (names(keys) !== names(this.state.keys)) this.setState({keys});
    }
    // What the material has for the current phase, for example challenges.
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
        const {editorReady, mode, paused, phaseName, switching} = state;
        if (paused) return {icon: 'eyes', lines: [messages.look]};
        if (this.getMiniGame(state)) return null;
        if (mode === 'waiting') {
            const {title} = this.props.lesson.material;
            return {lines: [{...messages.mission, values: {title}}, messages.wait]};
        }
        // Only the break is a break: Understand can be locked too.
        if (mode === 'lock' && phaseName && phaseName !== 'Break') return COVERS.quiz;
        if (COVERS[mode]) return COVERS[mode];
        if (!mode || !editorReady) return {lines: [messages.opening]};
        if (switching === SWITCH_BUSY) {
            if (this.getGame(state)) return {lines: [messages.openingGame]};
            // Back in the gallery the work opens unseen, below it.
            return mode === 'gallery' ? null : {lines: [messages.openingWork]};
        }
        if (switching === SWITCH_FAILED) {
            return {button: messages.retry, lines: [messages.failed], onButton: this.handleRetry};
        }
        return null;
    }
    // The component of the mini-game on the screen, or null.
    getMiniGame ({miniGame, mode} = this.state) {
        return (mode === 'waiting' && miniGame && MINI_GAMES[miniGame.type]) || null;
    }
    handleChallenge (challenge) {
        this.setState({challenge});
    }
    handleKey (data) {
        const editor = getEditor();
        if (editor) editor.vm.postIOData('keyboard', data);
    }
    handleRetry () {
        this.switchProject();
    }
    handlePlayWork (work) {
        this.setState({friend: work});
    }
    handleBackToGallery () {
        this.setState({friend: null});
    }
    handleShare (title) {
        // The gallery shows the last save, so save first, even without changes.
        return this.autoSave.save(true).then(() => this.props.api.shareWork(title));
    }
    handleVisibility () {
        if (document.visibilityState === 'hidden') this.saveSoon();
    }
    saveSoon () {
        this.autoSave.save().catch(() => {}); // it tries again by itself
    }
    handleStep (step) {
        this.setState({step}); // componentDidUpdate reports it
    }
    render () {
        const {challenge, friend, keys, miniGame, mode, step} = this.state;
        const {challenges = [], shareQuestion} = this.getPhaseContent();
        const {steps} = this.props.lesson.material;
        const cover = this.getCover();
        const MiniGame = this.getMiniGame();
        const isPlay = !!this.getGame();
        const showGallery = mode === 'gallery' && !friend;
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
                {friend ? (
                    <FriendBar
                        work={friend}
                        onBack={this.handleBackToGallery}
                    />
                ) : null}
                <div
                    className={isPlay ? styles.player : styles.editor}
                    ref={this.setBox}
                    // Keeps focus and taps out of a covered editor. React 16 passes it on as a string.
                    inert={cover || MiniGame || showGallery ? '' : null}
                >{this.props.children}</div>
                {(isPlay || mode === 'guide' || mode === 'challenge') && keys.length ? (
                    <KeyPad
                        compact={!isPlay}
                        keys={keys}
                        onKey={this.handleKey}
                    />
                ) : null}
                {MiniGame ? (
                    <MiniGame
                        data={miniGame.data}
                        key={miniGame.id}
                    />
                ) : null}
                {showGallery ? (
                    <Gallery
                        api={this.props.api}
                        shareQuestion={shareQuestion}
                        onPlay={this.handlePlayWork}
                        onShare={this.handleShare}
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
    pollMs: PropTypes.number,
    retryMs: PropTypes.number // see ProgressReport
};

LessonShell.defaultProps = {
    pollMs: POLL_MS
};

export default LessonShell;
