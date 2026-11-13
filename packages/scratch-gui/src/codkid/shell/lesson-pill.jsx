/**
 * Top bar lesson pill: material title + step dots + "Step 2 of 6" (or "Free build").
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import messages from './messages';
import {stepDots} from './step-store';
import styles from './shell.css';

class LessonPill extends React.Component {
    constructor (props) {
        super(props);
        this.state = {step: props.store.getState()};
    }
    componentDidMount () {
        this.unsubscribe = this.props.store.subscribe(step => this.setState({step}));
    }
    componentWillUnmount () {
        this.unsubscribe();
    }
    render () {
        const {store, title} = this.props;
        const {step} = this.state;
        const count = store.steps.length;
        return (
            <div
                className={styles.lessonPill}
                data-testid="codkid-lesson-pill"
            >
                <span className={styles.lessonTitle}>{title}</span>
                {count > 0 ? (
                    <span
                        aria-hidden="true"
                        className={styles.stepDots}
                    >
                        {stepDots(count, step).map((kind, i) => (
                            <span
                                className={classNames(styles.stepDot, {
                                    [styles.stepDotDone]: kind === 'done',
                                    [styles.stepDotCurrent]: kind === 'current'
                                })}
                                data-kind={kind}
                                key={i}
                            />
                        ))}
                    </span>
                ) : null}
                <span className={styles.stepCount}>
                    {count > 0 ? (
                        <FormattedMessage
                            {...messages.stepOf}
                            values={{current: step.index + 1, total: count}}
                        />
                    ) : <FormattedMessage {...messages.freeBuild} />}
                </span>
            </div>
        );
    }
}

LessonPill.propTypes = {
    store: PropTypes.shape({
        getState: PropTypes.func.isRequired,
        steps: PropTypes.array.isRequired,
        subscribe: PropTypes.func.isRequired
    }).isRequired,
    title: PropTypes.string.isRequired
};

export default LessonPill;
