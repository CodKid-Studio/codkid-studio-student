/**
 * Login screen (S-01): pick the class → tap your name → tap your 3 pictures.
 * Layout and copy: docs/design/student-ui.md "Screen 1". No keyboard for the child.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, injectIntl, intlShape} from 'react-intl';

import {PICTURES, pictureSrc} from '../pictures';
import {Button, Logo, Modal} from '../ui/components.jsx';
import {
    KEY_LENGTH,
    addPicture,
    chooseInitialClass,
    initialOf,
    isKeyComplete,
    loginFailureKind,
    removeLastPicture,
    textColorOn
} from './login-logic';
import messages from './messages';
import QrScanner from './qr-scanner.jsx';
import styles from './login.css';
import ui from '../ui/tokens.css';

const SHAKE_MS = 900;
const LAST_CLASS_KEY = 'codkid.lastClass.';

const readLastClass = tenant => {
    try {
        return window.localStorage.getItem(LAST_CLASS_KEY + tenant);
    } catch (e) {
        return null;
    }
};

const writeLastClass = (tenant, classId) => {
    try {
        window.localStorage.setItem(LAST_CLASS_KEY + tenant, classId);
    } catch (e) {
        // not remembered; fine
    }
};

const BAD_MESSAGES = ['wrongKey', 'locked', 'offline', 'busy', 'error'];

class LoginScreen extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            classes: null,
            classesFailed: false,
            classId: null,
            classModalOpen: false,
            students: null,
            studentsFailed: false,
            studentId: null,
            slots: [],
            message: null,
            shaking: false,
            busy: false,
            lockedStudentId: null,
            scanning: false
        };
        [
            'loadClasses', 'handleRetryClasses', 'handleOpenClassModal', 'handleCloseClassModal', 'handlePickClass',
            'handlePickStudent', 'handlePicture', 'handleUndo', 'handleOpenScanner',
            'handleCloseScanner', 'handleCard', 'handleRetryStudents'
        ].forEach(name => {
            this[name] = this[name].bind(this);
        });
    }
    componentDidMount () {
        this.loadClasses();
    }
    componentWillUnmount () {
        this.unmounted = true;
        clearTimeout(this.shakeTimer);
    }
    safeSetState (update) {
        if (!this.unmounted) this.setState(update);
    }
    loadClasses () {
        const {client, tenantCode, card} = this.props;
        this.setState({classes: null, classesFailed: false});
        client.listClasses(tenantCode)
            .then(classes => {
                const classId = chooseInitialClass(classes, card && card.classId, readLastClass(tenantCode));
                this.safeSetState({classes, classModalOpen: !classId && classes.length > 1});
                if (classId) this.selectClass(classId);
            })
            .catch(error => {
                if (error.status === 404 && this.props.onUnknownTenant) {
                    this.props.onUnknownTenant();
                    return;
                }
                this.safeSetState({classesFailed: true});
            });
    }
    handleRetryClasses () {
        this.loadClasses();
    }
    selectClass (classId) {
        writeLastClass(this.props.tenantCode, classId);
        this.setState({
            classId,
            classModalOpen: false,
            students: null,
            studentsFailed: false,
            studentId: null,
            slots: [],
            message: null
        });
        this.props.client.listStudents(classId)
            .then(students => {
                if (this.state.classId !== classId) return;
                const card = this.props.card;
                const fromCard = card && card.classId === classId && students.some(s => s.id === card.studentId) ?
                    card.studentId : null;
                this.safeSetState({students, studentId: fromCard});
            })
            .catch(() => {
                if (this.state.classId === classId) this.safeSetState({studentsFailed: true});
            });
    }
    handleRetryStudents () {
        if (this.state.classId) this.selectClass(this.state.classId);
    }
    handleOpenClassModal () {
        this.setState({classModalOpen: true});
    }
    handleCloseClassModal () {
        this.setState({classModalOpen: false});
    }
    handlePickClass (event) {
        this.selectClass(event.currentTarget.getAttribute('data-class-id'));
    }
    handlePickStudent (event) {
        if (this.state.busy) return;
        const studentId = event.currentTarget.getAttribute('data-student-id');
        clearTimeout(this.shakeTimer);
        this.setState({studentId, slots: [], message: null, shaking: false});
    }
    handleUndo () {
        if (this.state.busy) return;
        this.setState({slots: removeLastPicture(this.state.slots), message: null});
    }
    handlePicture (event) {
        const {busy, studentId, lockedStudentId, slots} = this.state;
        if (busy || !studentId || studentId === lockedStudentId || isKeyComplete(slots)) return;
        const next = addPicture(slots, event.currentTarget.getAttribute('data-picture-id'));
        this.setState({slots: next, message: null, shaking: false});
        if (isKeyComplete(next)) this.submit(next);
    }
    submit (pictures) {
        const {classId, studentId} = this.state;
        this.setState({busy: true, message: 'checking'});
        this.props.client.login({classId, studentId, pictures})
            .then(result => {
                if (this.unmounted) return;
                this.props.onSignedIn({result, classId});
            })
            .catch(error => {
                const kind = loginFailureKind(error);
                if (kind === 'wrongKey') {
                    this.safeSetState({busy: true, message: kind, shaking: true});
                    this.shakeTimer = setTimeout(() => {
                        this.safeSetState({busy: false, slots: [], shaking: false});
                    }, SHAKE_MS);
                    return;
                }
                this.safeSetState({
                    busy: false,
                    slots: [],
                    message: kind,
                    lockedStudentId: kind === 'locked' ? studentId : this.state.lockedStudentId
                });
            });
    }
    handleOpenScanner () {
        this.setState({scanning: true});
    }
    handleCloseScanner () {
        this.setState({scanning: false});
    }
    handleCard (card) {
        this.setState({scanning: false});
        this.props.onCard(card);
    }
    renderClassPill () {
        const {classes, classId} = this.state;
        const current = classes && classes.find(c => c.id === classId);
        return (
            <div
                className={styles.classPill}
                data-testid="codkid-class-pill"
            >
                <span>{current ? current.name : <FormattedMessage {...messages.noClass} />}</span>
                {classes && classes.length > 1 ? (
                    <Button onClick={this.handleOpenClassModal}>
                        <FormattedMessage {...messages.change} />
                    </Button>
                ) : null}
            </div>
        );
    }
    renderNames () {
        const {students, studentsFailed, studentId, classId} = this.state;
        if (!classId) return null;
        if (studentsFailed) {
            return (
                <div className={styles.status}>
                    <Button onClick={this.handleRetryStudents}>
                        <FormattedMessage {...messages.tryAgain} />
                    </Button>
                </div>
            );
        }
        if (!students) {
            return <div className={styles.status}><FormattedMessage {...messages.loading} /></div>;
        }
        return (
            <div
                className={styles.names}
                role="group"
            >
                {students.map(student => (
                    <button
                        aria-pressed={student.id === studentId}
                        className={classNames(styles.nameTile, student.id === studentId && styles.nameTileSelected)}
                        data-student-id={student.id}
                        data-testid="codkid-name-tile"
                        key={student.id}
                        type="button"
                        onClick={this.handlePickStudent}
                    >
                        <span
                            aria-hidden="true"
                            className={styles.avatar}
                            style={{background: student.displayColor, color: textColorOn(student.displayColor)}}
                        >
                            {initialOf(student.firstName)}
                        </span>
                        <span className={styles.name}>{student.firstName}</span>
                    </button>
                ))}
            </div>
        );
    }
    renderKey () {
        const {intl} = this.props;
        const {studentId, slots, message, shaking, busy, lockedStudentId} = this.state;
        const disabled = !studentId || busy || studentId === lockedStudentId;
        const slotViews = [];
        for (let i = 0; i < KEY_LENGTH; i++) {
            const picture = slots[i];
            slotViews.push(
                <div
                    aria-label={intl.formatMessage(messages.slot, {number: i + 1})}
                    className={classNames(styles.slot, picture && styles.slotFilled)}
                    data-testid="codkid-key-slot"
                    key={i}
                    role="img"
                >
                    {picture ? (
                        <img
                            alt={picture}
                            src={pictureSrc(picture)}
                        />
                    ) : null}
                </div>
            );
        }
        return (
            <React.Fragment>
                <div className={styles.slotsRow}>
                    <div className={classNames(styles.slots, shaking && styles.shake)}>{slotViews}</div>
                    {slots.length > 0 && !busy ? (
                        <Button onClick={this.handleUndo}>
                            <FormattedMessage {...messages.undo} />
                        </Button>
                    ) : null}
                </div>
                <div
                    aria-live="polite"
                    className={classNames(styles.message, BAD_MESSAGES.indexOf(message) !== -1 && styles.messageBad)}
                    data-testid="codkid-login-message"
                >
                    {message ? <FormattedMessage {...messages[message]} /> : null}
                </div>
                <div className={styles.pictures}>
                    {PICTURES.map(picture => (
                        <button
                            aria-label={picture.id}
                            className={styles.picture}
                            data-picture-id={picture.id}
                            data-testid={`codkid-picture-${picture.id}`}
                            disabled={disabled}
                            key={picture.id}
                            type="button"
                            onClick={this.handlePicture}
                        >
                            <img
                                alt=""
                                src={picture.src}
                            />
                        </button>
                    ))}
                </div>
            </React.Fragment>
        );
    }
    render () {
        const {intl} = this.props;
        const {classes, classesFailed, classModalOpen, studentId, scanning} = this.state;
        return (
            <div
                className={classNames(ui.codkid, styles.page)}
                data-testid="codkid-login"
            >
                <div className={styles.inner}>
                    <div className={styles.topRow}>
                        <Logo />
                        <Button
                            variant="teal"
                            onClick={this.handleOpenScanner}
                        >
                            <FormattedMessage {...messages.scanCard} />
                        </Button>
                    </div>
                    <div className={styles.titleRow}>
                        <div>
                            <h1 className={styles.hello}><FormattedMessage {...messages.hello} /></h1>
                            <p className={styles.subtitle}><FormattedMessage {...messages.subtitle} /></p>
                        </div>
                        {classes ? this.renderClassPill() : null}
                    </div>
                    {classesFailed ? (
                        <div className={styles.status}>
                            <Button onClick={this.handleRetryClasses}>
                                <FormattedMessage {...messages.tryAgain} />
                            </Button>
                        </div>
                    ) : null}
                    {!classes && !classesFailed ? (
                        <div className={styles.status}><FormattedMessage {...messages.loading} /></div>
                    ) : null}
                    {classes ? (
                        <div className={styles.panels}>
                            <section className={styles.panel}>
                                <h2 className={styles.panelTitle}>
                                    <span className={styles.dot}>{1}</span>
                                    <FormattedMessage {...messages.whoAreYou} />
                                </h2>
                                {this.renderNames()}
                            </section>
                            <section className={styles.panel}>
                                <h2 className={styles.panelTitle}>
                                    <span className={styles.dot}>{2}</span>
                                    <FormattedMessage {...(studentId ? messages.yourKey : messages.pickNameFirst)} />
                                </h2>
                                {this.renderKey()}
                            </section>
                        </div>
                    ) : null}
                </div>
                {classModalOpen && classes ? (
                    <Modal
                        testId="codkid-class-modal"
                        title={intl.formatMessage(messages.pickClass)}
                        onClose={this.handleCloseClassModal}
                    >
                        <div className={styles.classList}>
                            {classes.map(c => (
                                <Button
                                    className={styles.classTile}
                                    data-class-id={c.id}
                                    key={c.id}
                                    variant={c.id === this.state.classId ? 'solid' : null}
                                    onClick={this.handlePickClass}
                                >
                                    {c.name}
                                </Button>
                            ))}
                        </div>
                    </Modal>
                ) : null}
                {scanning ? (
                    <QrScanner
                        onCard={this.handleCard}
                        onClose={this.handleCloseScanner}
                    />
                ) : null}
            </div>
        );
    }
}

LoginScreen.propTypes = {
    card: PropTypes.shape({classId: PropTypes.string, studentId: PropTypes.string}),
    client: PropTypes.shape({
        listClasses: PropTypes.func.isRequired,
        listStudents: PropTypes.func.isRequired,
        login: PropTypes.func.isRequired
    }).isRequired,
    intl: intlShape.isRequired,
    onCard: PropTypes.func.isRequired,
    onSignedIn: PropTypes.func.isRequired,
    onUnknownTenant: PropTypes.func,
    tenantCode: PropTypes.string.isRequired
};

export default injectIntl(LoginScreen);
