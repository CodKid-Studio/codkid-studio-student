/**
 * Student login screen (S-01): pick your class → tap your name → tap your 3 pictures.
 * Only buttons, so the iPad keyboard never opens. Data comes from a login source
 * (login-source.js); the steps live in login-flow.js.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import flow, {
    initialState, canGoBack,
    STEP_CLASS, STEP_NAME, STEP_PICTURES,
    STATUS_READY, STATUS_LOADING, STATUS_CHECKING, STATUS_OFFLINE,
    OPEN_CARD, LOAD_START, CLASSES_LOADED, STUDENTS_LOADED, LOAD_FAILED, PICK_CLASS, PICK_STUDENT,
    TAP_PICTURE, CLEAR_PICTURES, LOGIN_REJECTED, BACK
} from './login-flow';
import Icon from '../brand/icon.jsx';
import Wordmark from '../brand/wordmark.jsx';
import cordyUrl from '../../../../../codkid-assets/characters/cordy.svg';
import {NO_SCHOOL} from './api-login-source';
import {LOGIN_PICTURES, PICTURES_PER_KEY} from './pictures';
import styles from './login-screen.css';

const messages = defineMessages({
    pickClass: {
        id: 'codkid.login.pickClass',
        defaultMessage: 'Pick your class.',
        description: 'Student login screen (CodKid)'
    },
    tapName: {
        id: 'codkid.login.tapName',
        defaultMessage: 'Tap your name.',
        description: 'Student login screen (CodKid)'
    },
    tapPictures: {
        id: 'codkid.login.tapPictures',
        defaultMessage: 'Tap your 3 pictures in order.',
        description: 'Student login screen (CodKid)'
    },
    wrongPictures: {
        id: 'codkid.login.wrongPictures',
        defaultMessage: 'Not right. Try again.',
        description: 'Student login screen (CodKid)'
    },
    locked: {
        id: 'codkid.login.locked',
        defaultMessage: 'Too many tries. Ask your teacher.',
        description: 'Student login screen (CodKid)'
    },
    hello: {
        id: 'codkid.login.hello',
        defaultMessage: 'Hi, {name}!',
        description: 'Student login screen (CodKid)'
    },
    progress: {
        id: 'codkid.login.progress',
        defaultMessage: '{count} of {total}',
        description: 'Student login screen (CodKid)'
    },
    clear: {
        id: 'codkid.login.clear',
        defaultMessage: 'Clear',
        description: 'Student login screen (CodKid)'
    },
    offline: {
        id: 'codkid.login.offline',
        defaultMessage: 'Can\'t connect.',
        description: 'Student login screen (CodKid)'
    },
    noSchool: {
        id: 'codkid.login.noSchool',
        defaultMessage: 'Scan your login card.',
        description: 'Student login screen (CodKid)'
    },
    askTeacher: {
        id: 'codkid.login.askTeacher',
        defaultMessage: 'Ask your teacher.',
        description: 'Student login screen (CodKid)'
    },
    busy: {
        id: 'codkid.login.busy',
        defaultMessage: 'Wait a little. Then try again.',
        description: 'Student login screen (CodKid)'
    },
    retry: {
        id: 'codkid.login.retry',
        defaultMessage: 'Try again',
        description: 'Student login screen (CodKid)'
    },
    loading: {
        id: 'codkid.login.loading',
        defaultMessage: 'Loading…',
        description: 'Student login screen (CodKid)'
    },
    back: {
        id: 'codkid.login.back',
        defaultMessage: 'Back',
        description: 'Student login screen (CodKid)'
    },
    copyright: {
        id: 'codkid.login.copyright',
        defaultMessage: '© CodKid',
        description: 'Student login screen (CodKid)'
    },
    license: {
        id: 'codkid.login.license',
        defaultMessage: 'Source code and licenses',
        description: 'Link to the public repository, on the login screen (CodKid)'
    },
    checking: {
        id: 'codkid.login.checking',
        defaultMessage: 'Checking…',
        description: 'Student login screen (CodKid)'
    }
});

const msg = (key, values) => (
    <FormattedMessage
        {...messages[key]}
        values={values}
    />
);

// AGPL-3.0: people who use the app must be able to get its source.
const SOURCE_URL = 'https://github.com/CodKid-Studio/codkid-studio-student';

const TITLES = {
    [STEP_CLASS]: () => msg('pickClass'),
    [STEP_NAME]: () => msg('tapName'),
    [STEP_PICTURES]: () => msg('tapPictures')
};

const ERRORS = {
    wrong_pictures: () => msg('wrongPictures'),
    locked: () => msg('locked'),
    rate_limited: () => msg('busy')
};

// Why a list did not load. Anything else is "Can't connect."
const LOAD_ERRORS = {
    [NO_SCHOOL]: () => msg('noSchool'),
    not_found: () => msg('askTeacher'),
    rate_limited: () => msg('busy')
};

class LoginScreen extends React.Component {
    constructor (props) {
        super(props);
        this.state = {...initialState};
        this.mounted = false;
        this.handleBack = this.handleBack.bind(this);
        this.handleClear = this.handleClear.bind(this);
        this.handlePickClass = this.handlePickClass.bind(this);
        this.handlePickStudent = this.handlePickStudent.bind(this);
        this.handleRetry = this.handleRetry.bind(this);
        this.handleTapPicture = this.handleTapPicture.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        if (this.props.card) this.openCard(this.props.card);
        else this.loadClasses();
    }
    componentWillUnmount () {
        this.mounted = false;
    }
    dispatch (action) {
        if (!this.mounted) return;
        this.setState(state => flow(state, action));
    }
    loadClasses () {
        this.dispatch({type: LOAD_START});
        return this.props.source.listClasses()
            .then(classes => this.dispatch({type: CLASSES_LOADED, classes}))
            .catch(e => this.dispatch({type: LOAD_FAILED, code: e.code}));
    }
    loadStudents (classId) {
        this.dispatch({type: LOAD_START});
        return this.props.source.listStudents(classId)
            .then(students => this.dispatch({type: STUDENTS_LOADED, classId, students}))
            .catch(e => this.dispatch({type: LOAD_FAILED, classId, code: e.code}));
    }
    // QR login card: go straight to the pictures. The names are still loaded, to greet the child.
    // A card for a student who left the class ends on the name step.
    openCard ({classId, studentId}) {
        this.dispatch({type: OPEN_CARD, classId});
        return this.loadStudents(classId).then(() => {
            if (this.state.classId === classId && this.state.students.some(s => s.id === studentId)) {
                this.dispatch({type: PICK_STUDENT, studentId});
            }
        });
    }
    checkPictures (picks) {
        const {classId, studentId} = this.state;
        return this.props.source.login({classId, studentId, pictures: picks})
            .then(result => {
                if (result && result.ok) {
                    if (this.mounted) this.props.onLogin(result);
                } else {
                    this.dispatch({type: LOGIN_REJECTED, code: (result && result.code) || 'wrong_pictures'});
                }
            })
            .catch(e => this.dispatch({type: LOAD_FAILED, code: e.code}));
    }
    handleBack () {
        const {step, classes} = this.state;
        this.dispatch({type: BACK});
        // After a login card the classes were never loaded.
        if (step === STEP_NAME && classes.length === 0) this.loadClasses();
    }
    handleClear () {
        this.dispatch({type: CLEAR_PICTURES});
    }
    handlePickClass (e) {
        const classId = e.currentTarget.getAttribute('data-id');
        if (this.state.step !== STEP_CLASS || this.state.status !== STATUS_READY) return;
        this.dispatch({type: PICK_CLASS, classId});
        this.loadStudents(classId);
    }
    handlePickStudent (e) {
        const studentId = e.currentTarget.getAttribute('data-id');
        this.dispatch({type: PICK_STUDENT, studentId});
    }
    handleTapPicture (e) {
        const pictureId = e.currentTarget.getAttribute('data-picture');
        const {step, status, picks} = this.state;
        if (step !== STEP_PICTURES || status !== STATUS_READY || picks.length >= PICTURES_PER_KEY) return;
        const next = [...picks, pictureId];
        this.dispatch({type: TAP_PICTURE, pictureId});
        if (next.length === PICTURES_PER_KEY) this.checkPictures(next);
    }
    handleRetry () {
        const {step, classId} = this.state;
        if (step === STEP_CLASS) this.loadClasses();
        else if (step === STEP_NAME && this.props.card && this.props.card.classId === classId) {
            this.openCard(this.props.card);
        } else if (step === STEP_NAME) this.loadStudents(classId);
        else this.dispatch({type: CLEAR_PICTURES});
    }
    renderClasses () {
        return (
            <div className={styles.list}>
                {this.state.classes.map(c => (
                    <button
                        className={styles.bigButton}
                        key={c.id}
                        type="button"
                        data-id={c.id}
                        onClick={this.handlePickClass}
                    >{c.name}</button>
                ))}
            </div>
        );
    }
    renderStudents () {
        return (
            <div className={styles.list}>
                {this.state.students.map(s => (
                    <button
                        className={styles.bigButton}
                        key={s.id}
                        type="button"
                        data-id={s.id}
                        onClick={this.handlePickStudent}
                    >
                        <span
                            aria-hidden="true"
                            className={styles.nameDot}
                            style={{backgroundColor: s.displayColor}}
                        />
                        {s.firstName}
                    </button>
                ))}
            </div>
        );
    }
    renderPictures () {
        const {picks, status, studentId, students} = this.state;
        const student = students.find(s => s.id === studentId);
        const busy = status !== STATUS_READY;
        return (
            <div className={styles.pictureStep}>
                {student ? <p className={styles.hello}>{msg('hello', {name: student.firstName})}</p> : null}
                <div
                    className={styles.progress}
                    data-picks={picks.length}
                >
                    {Array.from({length: PICTURES_PER_KEY}, (_, i) => (
                        <Icon
                            key={i}
                            name={i < picks.length ? 'starFull' : 'star'}
                        />
                    ))}
                    <span className={styles.progressText}>
                        {msg('progress', {count: picks.length, total: PICTURES_PER_KEY})}
                    </span>
                </div>
                <div className={styles.pictureGrid}>
                    {LOGIN_PICTURES.map(p => (
                        <button
                            className={styles.pictureButton}
                            disabled={busy}
                            key={p.id}
                            type="button"
                            data-picture={p.id}
                            onClick={this.handleTapPicture}
                        >
                            <img
                                alt=""
                                className={styles.pictureImage}
                                draggable={false}
                                src={p.image}
                            />
                            <span className={styles.pictureLabel}>{p.label}</span>
                        </button>
                    ))}
                </div>
                {picks.length > 0 && !busy ? (
                    <button
                        className={styles.smallButton}
                        type="button"
                        onClick={this.handleClear}
                    >{msg('clear')}</button>
                ) : null}
            </div>
        );
    }
    renderBody () {
        const {step, status, error, classes, students} = this.state;
        if (status === STATUS_OFFLINE) {
            return (
                <div className={styles.notice}>
                    <p>{(LOAD_ERRORS[error] || (() => msg('offline')))()}</p>
                    <button
                        className={styles.bigButton}
                        type="button"
                        onClick={this.handleRetry}
                    >{msg('retry')}</button>
                </div>
            );
        }
        if (status === STATUS_LOADING) {
            return <p className={styles.notice}>{msg('loading')}</p>;
        }
        if ((step === STEP_CLASS && !classes.length) || (step === STEP_NAME && !students.length)) {
            return <p className={styles.notice}>{msg('askTeacher')}</p>;
        }
        if (step === STEP_CLASS) return this.renderClasses();
        if (step === STEP_NAME) return this.renderStudents();
        return this.renderPictures();
    }
    render () {
        const {step, status, error} = this.state;
        // When a list did not load, renderBody() says why.
        const errorMessage = error && status !== STATUS_OFFLINE ?
            (ERRORS[error] || (() => msg('askTeacher')))() : null;
        return (
            <div
                className={styles.screen}
                data-step={step}
            >
                <div className={styles.brand}>
                    <img
                        alt=""
                        className={styles.cordy}
                        draggable={false}
                        src={cordyUrl}
                    />
                    <span className={styles.wordmark}><Wordmark /></span>
                </div>
                <div className={styles.card}>
                    <div className={styles.header}>
                        {canGoBack(this.state) ? (
                            <button
                                className={styles.backButton}
                                type="button"
                                onClick={this.handleBack}
                            >
                                <Icon name="left" />
                                {msg('back')}
                            </button>
                        ) : <span className={styles.backSpacer} />}
                        <h1 className={styles.title}>{TITLES[step]()}</h1>
                        <span className={styles.backSpacer} />
                    </div>
                    {errorMessage ? (
                        <p
                            className={styles.error}
                            role="alert"
                        >
                            <Icon name="cross" />{' '}
                            {errorMessage}
                        </p>
                    ) : null}
                    {status === STATUS_CHECKING ? (
                        <p className={styles.notice}>{msg('checking')}</p>
                    ) : null}
                    {this.renderBody()}
                </div>
                <div className={styles.credits}>
                    <span>{msg('copyright')}</span>
                    <a
                        href={SOURCE_URL}
                        rel="noopener noreferrer"
                        target="_blank"
                    >{msg('license')}</a>
                </div>
            </div>
        );
    }
}

LoginScreen.propTypes = {
    // From the QR code of a login card (login-link.js).
    card: PropTypes.shape({
        classId: PropTypes.string.isRequired,
        studentId: PropTypes.string.isRequired
    }),
    onLogin: PropTypes.func.isRequired,
    source: PropTypes.shape({
        listClasses: PropTypes.func.isRequired,
        listStudents: PropTypes.func.isRequired,
        login: PropTypes.func.isRequired
    }).isRequired
};

export default LoginScreen;
