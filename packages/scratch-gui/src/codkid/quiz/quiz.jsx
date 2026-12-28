/**
 * The quiz of the lesson (S-16): one question at a time. The API checks the answers; the app never
 * gets the right ones. `choice`: tap one. `order`: tap the items in order.
 * Not used in the lesson now: the class answers together on the projector. Kept for later.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import Icon from '../brand/icon.jsx';
import SectionTitle from '../brand/section-title.jsx';
import LessonScreen from '../screens/lesson-screen.jsx';
import styles from './quiz.css';

const describe = 'Lesson quiz (CodKid)';
const messages = defineMessages({
    title: {id: 'codkid.quiz.title', defaultMessage: 'Quiz', description: describe},
    number: {id: 'codkid.quiz.number', defaultMessage: 'No.{number} of {total}', description: describe},
    order: {id: 'codkid.quiz.order', defaultMessage: 'Tap them in order.', description: describe},
    right: {id: 'codkid.quiz.right', defaultMessage: 'Yes! That is right.', description: describe},
    wrong: {id: 'codkid.quiz.wrong', defaultMessage: 'Not yet. Try again.', description: describe},
    offline: {id: 'codkid.quiz.offline', defaultMessage: 'Can\'t connect. Try again.', description: describe},
    next: {id: 'codkid.quiz.next', defaultMessage: 'Next', description: describe},
    allDone: {id: 'codkid.quiz.allDone', defaultMessage: 'All done!', description: describe},
    wait: {id: 'codkid.quiz.wait', defaultMessage: 'Wait for your teacher.', description: describe}
});

const RESULT_RIGHT = 'right';
const RESULT_WRONG = 'wrong';
const RESULT_OFFLINE = 'offline';

/**
 * @param {number} length - how many items
 * @param {function(): number} random - like Math.random
 * @returns {Array<number>} the item indexes in a random order that is not the original one
 */
const shuffledIndexes = (length, random = Math.random) => {
    const indexes = Array.from({length}, (_, i) => i);
    for (let i = length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
    }
    // Shown in the original order, the question could give its answer away.
    return indexes.every((index, i) => index === i) ? indexes.reverse() : indexes;
};

class Quiz extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            busy: false,
            current: 0,
            orders: props.questions.map(q => (q.type === 'order' ? shuffledIndexes(q.items.length) : null)),
            picks: [],
            result: null
        };
        this.mounted = false;
        this.handleChoice = this.handleChoice.bind(this);
        this.handleItem = this.handleItem.bind(this);
        this.handleNext = this.handleNext.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        // After a reload: go on with the first question that is not answered right.
        this.props.api.getQuizAnswers().then(({answers}) => {
            if (!this.mounted || this.state.busy || this.state.picks.length || this.state.result) return;
            const right = answers.filter(a => a.correct).map(a => a.questionIndex);
            const open = this.props.questions.findIndex((q, i) => !right.includes(i));
            this.setState({current: open < 0 ? this.props.questions.length : open});
        }, () => {}); // offline: start with the first question
    }
    componentWillUnmount () {
        this.mounted = false;
    }
    send (answer) {
        this.setState({busy: true, picks: answer, result: null});
        this.props.api.answerQuiz(this.state.current, answer).then(
            ({correct}) => this.finish(correct ? RESULT_RIGHT : RESULT_WRONG),
            () => this.finish(RESULT_OFFLINE)
        );
    }
    finish (result) {
        if (!this.mounted) return;
        this.setState(({picks}) => ({busy: false, result, picks: result === RESULT_RIGHT ? picks : []}));
    }
    handleChoice (e) {
        this.send([Number(e.currentTarget.getAttribute('data-index'))]);
    }
    handleItem (e) {
        const index = Number(e.currentTarget.getAttribute('data-index'));
        const {current, picks} = this.state;
        // Tap again to take it back.
        const next = picks.includes(index) ? picks.filter(i => i !== index) : [...picks, index];
        if (next.length === this.props.questions[current].items.length) this.send(next);
        else this.setState({picks: next, result: null});
    }
    handleNext () {
        this.setState(({current}) => ({current: current + 1, picks: [], result: null}));
    }
    renderAnswers (question) {
        const {busy, current, orders, picks, result} = this.state;
        const isOrder = question.type === 'order';
        const texts = isOrder ? question.items : question.choices;
        const indexes = isOrder ? orders[current] : texts.map((_, i) => i);
        return (
            <div className={styles.answers}>
                {indexes.map(index => (
                    <button
                        aria-pressed={picks.includes(index)}
                        className={styles.answer}
                        data-index={index}
                        disabled={busy || result === RESULT_RIGHT}
                        key={index}
                        type="button"
                        onClick={isOrder ? this.handleItem : this.handleChoice}
                    >
                        <span
                            aria-hidden="true"
                            className={styles.mark}
                        >
                            {picks.includes(index) ?
                                (isOrder && picks.indexOf(index) + 1) || <Icon name="check" /> : null}
                        </span>
                        {texts[index]}
                    </button>
                ))}
            </div>
        );
    }
    render () {
        const {questions} = this.props;
        const {current, result} = this.state;
        const question = questions[current];
        if (!question) {
            return (
                <LessonScreen title={<FormattedMessage {...messages.allDone} />}>
                    <p className={styles.question}><FormattedMessage {...messages.wait} /></p>
                </LessonScreen>
            );
        }
        return (
            <LessonScreen title={<FormattedMessage {...messages.title} />}>
                <SectionTitle>
                    <FormattedMessage
                        {...messages.number}
                        values={{number: current + 1, total: questions.length}}
                    />
                </SectionTitle>
                <p className={styles.question}>{question.question}</p>
                {question.type === 'order' ? (
                    <p className={styles.help}><FormattedMessage {...messages.order} /></p>
                ) : null}
                {this.renderAnswers(question)}
                <div
                    aria-live="polite"
                    className={styles.result}
                    data-result={result}
                >
                    {result ? (
                        <p>
                            <Icon name={result === RESULT_RIGHT ? 'check' : 'cross'} />{' '}
                            <FormattedMessage {...messages[result]} />
                        </p>
                    ) : null}
                    {result === RESULT_RIGHT ? (
                        <button
                            className={styles.next}
                            type="button"
                            onClick={this.handleNext}
                        ><FormattedMessage {...messages.next} /></button>
                    ) : null}
                </div>
            </LessonScreen>
        );
    }
}

Quiz.propTypes = {
    api: PropTypes.shape({
        answerQuiz: PropTypes.func.isRequired,
        getQuizAnswers: PropTypes.func.isRequired
    }).isRequired,
    questions: PropTypes.arrayOf(PropTypes.shape({
        choices: PropTypes.arrayOf(PropTypes.string), // type 'choice'
        items: PropTypes.arrayOf(PropTypes.string), // type 'order'
        question: PropTypes.string.isRequired,
        type: PropTypes.oneOf(['choice', 'order']).isRequired
    })).isRequired
};

export {Quiz as default, shuffledIndexes};
