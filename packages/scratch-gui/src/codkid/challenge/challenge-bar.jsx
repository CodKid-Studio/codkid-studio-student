/**
 * Challenge cards above the editor (S-17): the child picks one and marks it when it works.
 * All are optional. The state is kept by the parent, so it survives a change of phase.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage, IntlProvider} from 'react-intl';

import Icon from '../brand/icon.jsx';
import styles from './challenge-bar.css';

const describe = 'Challenge cards (CodKid)';
const messages = defineMessages({
    pick: {id: 'codkid.challenge.pick', defaultMessage: 'Pick a challenge.', description: describe},
    easy: {id: 'codkid.challenge.easy', defaultMessage: 'Easy', description: describe},
    medium: {id: 'codkid.challenge.medium', defaultMessage: 'Medium', description: describe},
    hard: {id: 'codkid.challenge.hard', defaultMessage: 'Hard', description: describe},
    done: {id: 'codkid.challenge.done', defaultMessage: 'I did it!', description: describe}
});

const STARS = {easy: 1, medium: 2, hard: 3};

const renderStars = level => Array.from({length: STARS[level]}, (_, i) => (
    <Icon
        key={i}
        name="starFull"
    />
));

class ChallengeBar extends React.Component {
    constructor (props) {
        super(props);
        this.handlePick = this.handlePick.bind(this);
        this.handleDone = this.handleDone.bind(this);
    }
    handlePick (e) {
        this.props.onChange({...this.props.value, picked: Number(e.currentTarget.getAttribute('data-index'))});
    }
    handleDone () {
        const {picked, done} = this.props.value;
        this.props.onChange({
            picked,
            done: done.includes(picked) ? done.filter(i => i !== picked) : [...done, picked]
        });
    }
    render () {
        const {challenges, value: {picked, done}} = this.props;
        const current = challenges[picked];
        return (
            <IntlProvider
                locale="en"
                messages={{}}
            >
                <section className={styles.bar}>
                    {challenges.map(({level}, index) => (
                        <button
                            aria-pressed={index === picked}
                            className={styles.card}
                            data-index={index}
                            key={index}
                            type="button"
                            onClick={this.handlePick}
                        >
                            <span>{done.includes(index) ? <Icon name="check" /> : renderStars(level)}</span>
                            <FormattedMessage {...messages[level]} />
                        </button>
                    ))}
                    <p
                        aria-live="polite"
                        className={styles.text}
                    >{current ? current.text : <FormattedMessage {...messages.pick} />}</p>
                    {current ? (
                        <button
                            aria-pressed={done.includes(picked)}
                            className={styles.done}
                            type="button"
                            onClick={this.handleDone}
                        >
                            {done.includes(picked) ? <Icon name="check" /> : null}{' '}
                            <FormattedMessage {...messages.done} />
                        </button>
                    ) : null}
                </section>
            </IntlProvider>
        );
    }
}

ChallengeBar.propTypes = {
    challenges: PropTypes.arrayOf(PropTypes.shape({
        level: PropTypes.oneOf(['easy', 'medium', 'hard']).isRequired,
        text: PropTypes.string.isRequired
    })).isRequired,
    onChange: PropTypes.func.isRequired,
    value: PropTypes.shape({
        done: PropTypes.arrayOf(PropTypes.number).isRequired,
        picked: PropTypes.number // index; null before the first tap
    }).isRequired
};

export default ChallengeBar;
