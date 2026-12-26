/**
 * Step guide (S-06): one step of the lesson at a time, with its hints, Back and Next.
 * The step number is kept by the parent, so it survives a change of phase.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage, IntlProvider} from 'react-intl';

import cordy from '../../../../../codkid-assets/characters/cordy.svg';
import styles from './step-guide.css';

const messages = defineMessages({
    step: {
        id: 'codkid.guide.step',
        defaultMessage: 'Step {step} of {total}',
        description: 'Step guide (CodKid)'
    },
    back: {
        id: 'codkid.guide.back',
        defaultMessage: 'Back',
        description: 'Step guide (CodKid)'
    },
    next: {
        id: 'codkid.guide.next',
        defaultMessage: 'Next',
        description: 'Step guide (CodKid)'
    },
    hint: {
        id: 'codkid.guide.hint',
        defaultMessage: 'Hint',
        description: 'Step guide (CodKid)'
    },
    done: {
        id: 'codkid.guide.done',
        defaultMessage: 'Well done!',
        description: 'Step guide, after the last step (CodKid)'
    }
});

/**
 * @param {string} text - a step, for example 'Open Events. Drag a block.'
 * @returns {Array<string>} one sentence per line
 */
const toLines = text => text.replace(/([.!?])\s+(?=[A-Z])/g, '$1\n').split('\n');

class StepGuide extends React.Component {
    constructor (props) {
        super(props);
        this.state = {hintFor: null}; // the step whose hints are open
        this.handleBack = this.handleBack.bind(this);
        this.handleHint = this.handleHint.bind(this);
        this.handleNext = this.handleNext.bind(this);
    }
    handleBack () {
        this.props.onStep(this.props.step - 1);
    }
    handleNext () {
        this.props.onStep(this.props.step + 1);
    }
    handleHint () {
        const {step} = this.props;
        this.setState(({hintFor}) => ({hintFor: hintFor === step ? null : step}));
    }
    render () {
        const {step, steps} = this.props;
        const current = steps[step]; // undefined after the last step
        const hintOpen = !!current && this.state.hintFor === step;
        return (
            <IntlProvider
                locale="en"
                messages={{}}
            >
                <section
                    className={styles.guide}
                    data-guide-step={step}
                >
                    <button
                        className={styles.button}
                        disabled={step === 0}
                        type="button"
                        onClick={this.handleBack}
                    >
                        <span aria-hidden="true">{'← '}</span>
                        <FormattedMessage {...messages.back} />
                    </button>
                    {current ? (
                        <div className={styles.body}>
                            <span className={styles.badge}>
                                <FormattedMessage
                                    {...messages.step}
                                    values={{step: step + 1, total: steps.length}}
                                />
                            </span>
                            <div
                                aria-live="polite"
                                className={styles.text}
                            >
                                {toLines(current.text).map(line => <p key={line}>{line}</p>)}
                            </div>
                        </div>
                    ) : (
                        <div className={styles.body}>
                            <img
                                alt=""
                                className={styles.cordy}
                                draggable={false}
                                src={cordy}
                            />
                            <div className={styles.text}>
                                <p><FormattedMessage {...messages.done} /></p>
                            </div>
                        </div>
                    )}
                    {current && current.hints.length ? (
                        <button
                            aria-expanded={hintOpen}
                            className={styles.button}
                            type="button"
                            onClick={this.handleHint}
                        >
                            <span aria-hidden="true">{'💡 '}</span>
                            <FormattedMessage {...messages.hint} />
                        </button>
                    ) : null}
                    {current ? (
                        <button
                            className={styles.nextButton}
                            type="button"
                            onClick={this.handleNext}
                        >
                            <FormattedMessage {...messages.next} />
                            <span aria-hidden="true">{' →'}</span>
                        </button>
                    ) : null}
                    {hintOpen ? (
                        <div className={styles.hints}>
                            {current.hints.map(hint => <p key={hint}>{hint}</p>)}
                        </div>
                    ) : null}
                </section>
            </IntlProvider>
        );
    }
}

StepGuide.propTypes = {
    onStep: PropTypes.func.isRequired,
    step: PropTypes.number.isRequired, // from 0; steps.length means finished
    steps: PropTypes.arrayOf(PropTypes.shape({
        hints: PropTypes.arrayOf(PropTypes.string).isRequired,
        text: PropTypes.string.isRequired
    })).isRequired
};

export {StepGuide as default, toLines};
