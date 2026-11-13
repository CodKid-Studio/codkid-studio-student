/**
 * Step card (S-06), under the stage: "Step 2 of 6", the step text, hints, Back / Next / Done!.
 * A material without steps opens as "Free build".
 */
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import {Button} from '../ui/components.jsx';
import ui from '../ui/tokens.css';
import messages from './messages';
import styles from './shell.css';

class StepCard extends React.Component {
    constructor (props) {
        super(props);
        this.state = {step: props.store.getState(), hintsShown: 1};
        this.handleBack = this.handleBack.bind(this);
        this.handleNext = this.handleNext.bind(this);
        this.handleMoreHint = this.handleMoreHint.bind(this);
    }
    componentDidMount () {
        this.unsubscribe = this.props.store.subscribe(step => this.setState({step, hintsShown: 1}));
    }
    componentWillUnmount () {
        this.unsubscribe();
    }
    handleBack () {
        this.props.store.back();
    }
    handleNext () {
        const {store} = this.props;
        if (store.isLast()) store.finish();
        else store.next();
    }
    handleMoreHint () {
        this.setState(state => ({hintsShown: state.hintsShown + 1}));
    }
    render () {
        const {store} = this.props;
        const {step, hintsShown} = this.state;
        const free = store.isFreeBuild();
        const current = store.getStep();
        const hints = current && Array.isArray(current.hints) ? current.hints : [];
        return (
            <section
                aria-live="polite"
                className={`${ui.codkid} ${styles.stepCard}`}
                data-testid="codkid-step-card"
            >
                <p className={styles.stepLabel}>
                    {free ? <FormattedMessage {...messages.freeBuild} /> : (
                        <FormattedMessage
                            {...messages.stepOf}
                            values={{current: step.index + 1, total: store.steps.length}}
                        />
                    )}
                </p>
                <p
                    className={styles.stepText}
                    data-testid="codkid-step-text"
                >
                    {free ? <FormattedMessage {...messages.freeBuildText} /> : current.text}
                </p>
                {hints.slice(0, hintsShown).map((hint, i) => (
                    <p
                        className={styles.stepHint}
                        key={i}
                    >
                        {hint}
                    </p>
                ))}
                <div className={styles.stepButtons}>
                    <Button
                        disabled={free || step.index === 0}
                        variant="solid"
                        onClick={this.handleBack}
                    >
                        <FormattedMessage {...messages.back} />
                    </Button>
                    {hintsShown < hints.length ? (
                        <Button onClick={this.handleMoreHint}>
                            <FormattedMessage {...messages.moreHint} />
                        </Button>
                    ) : null}
                    <Button
                        data-testid="codkid-step-next"
                        disabled={free || (store.isLast() && step.completed)}
                        variant={store.isLast() ? 'go' : 'solid'}
                        onClick={this.handleNext}
                    >
                        <FormattedMessage {...(store.isLast() ? messages.done : messages.next)} />
                    </Button>
                </div>
            </section>
        );
    }
}

StepCard.propTypes = {
    store: PropTypes.shape({
        back: PropTypes.func.isRequired,
        finish: PropTypes.func.isRequired,
        getState: PropTypes.func.isRequired,
        getStep: PropTypes.func.isRequired,
        isFreeBuild: PropTypes.func.isRequired,
        isLast: PropTypes.func.isRequired,
        next: PropTypes.func.isRequired,
        steps: PropTypes.array.isRequired,
        subscribe: PropTypes.func.isRequired
    }).isRequired
};

export default StepCard;
