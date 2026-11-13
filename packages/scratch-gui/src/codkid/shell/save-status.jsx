/**
 * Save status in the top bar (S-07): Saving… / Saved / Saved on this iPad / Not saved.
 * Text and an icon, not colour alone.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import messages from './messages';
import styles from './shell.css';

const LABELS = {
    idle: null,
    saving: messages.saving,
    saved: messages.saved,
    local: messages.savedLocal,
    error: messages.notSaved
};

const CloudIcon = ({kind}) => (
    <svg
        aria-hidden="true"
        height="20"
        viewBox="0 0 24 20"
        width="24"
    >
        <path
            d="M7 17 H18 A4.5 4.5 0 0 0 18 8 A6 6 0 0 0 6.5 8.5 A4.3 4.3 0 0 0 7 17 Z"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="2"
        />
        {kind === 'saved' ? (
            <path
                d="M9 12.5 L11.5 15 L15.5 10"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
            />
        ) : null}
        {kind === 'saving' ? (
            <path
                d="M12 15 V10 M9.5 12 L12 9.5 L14.5 12"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
            />
        ) : null}
        {kind === 'local' || kind === 'error' ? (
            <path
                d="M12 9.5 V13 M12 15.3 V15.4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2.2"
            />
        ) : null}
    </svg>
);
CloudIcon.propTypes = {kind: PropTypes.string};

class SaveStatus extends React.Component {
    constructor (props) {
        super(props);
        this.state = {status: props.session.getStatus()};
    }
    componentDidMount () {
        this.unsubscribe = this.props.session.subscribeStatus(status => this.setState({status}));
    }
    componentWillUnmount () {
        this.unsubscribe();
    }
    render () {
        const {status} = this.state;
        const label = LABELS[status];
        return (
            <span
                aria-live="polite"
                className={classNames(styles.saveStatus, {
                    [styles.saveStatusSaved]: status === 'saved',
                    [styles.saveStatusLocal]: status === 'local',
                    [styles.saveStatusError]: status === 'error'
                })}
                data-status={status}
                data-testid="codkid-save-status"
                role="status"
            >
                {label ? <CloudIcon kind={status} /> : null}
                {label ? <FormattedMessage {...label} /> : null}
            </span>
        );
    }
}

SaveStatus.propTypes = {
    session: PropTypes.shape({
        getStatus: PropTypes.func.isRequired,
        subscribeStatus: PropTypes.func.isRequired
    }).isRequired
};

export default SaveStatus;
