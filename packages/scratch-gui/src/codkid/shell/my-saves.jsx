/**
 * "My saves" (S-07 history, read only for UAT1): when each auto-save happened.
 * "Go back" to an old save comes in a later phase (S-09).
 */
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, injectIntl, intlShape} from 'react-intl';

import {timeAgo} from '../autosave/time-ago';
import {Button, Modal} from '../ui/components.jsx';
import messages from './messages';
import styles from './shell.css';

class MySaves extends React.Component {
    constructor (props) {
        super(props);
        this.state = {open: false, rows: null};
        this.handleOpen = this.handleOpen.bind(this);
        this.handleClose = this.handleClose.bind(this);
    }
    componentWillUnmount () {
        this.unmounted = true;
    }
    handleOpen () {
        this.setState({open: true, rows: null});
        this.props.session.listHistory()
            .then(rows => {
                if (!this.unmounted) this.setState({rows});
            })
            .catch(() => {
                if (!this.unmounted) this.setState({rows: []});
            });
    }
    handleClose () {
        this.setState({open: false});
    }
    renderRows () {
        const {rows} = this.state;
        if (!rows) return null;
        if (rows.length === 0) {
            return <p className={styles.empty}><FormattedMessage {...messages.mySavesEmpty} /></p>;
        }
        const now = Date.now();
        return (
            <ul
                className={styles.saveList}
                data-testid="codkid-my-saves-list"
            >
                {rows.map((row, i) => {
                    const ago = timeAgo(row.time, now);
                    return (
                        <li
                            className={styles.saveRow}
                            key={`${row.time}-${i}`}
                        >
                            <FormattedMessage
                                {...messages[ago.id]}
                                values={{n: ago.n}}
                            />
                            <span>
                                {row.onIpad ? (
                                    <span className={styles.saveTag}>
                                        <FormattedMessage {...messages.thisIpad} />
                                    </span>
                                ) : null}
                                {' '}
                                <span className={styles.saveTag}>
                                    {row.reason === 'step' && row.step ? (
                                        <FormattedMessage
                                            {...messages.stepDone}
                                            values={{step: row.step.completed ? row.step.index + 1 : row.step.index}}
                                        />
                                    ) : <FormattedMessage {...messages.autoSave} />}
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ul>
        );
    }
    render () {
        const {intl} = this.props;
        return (
            <React.Fragment>
                <Button
                    data-testid="codkid-my-saves"
                    onClick={this.handleOpen}
                >
                    <FormattedMessage {...messages.mySaves} />
                </Button>
                {this.state.open ? (
                    <Modal
                        testId="codkid-my-saves-modal"
                        title={intl.formatMessage(messages.mySaves)}
                        onClose={this.handleClose}
                    >
                        {this.renderRows()}
                    </Modal>
                ) : null}
            </React.Fragment>
        );
    }
}

MySaves.propTypes = {
    intl: intlShape.isRequired,
    session: PropTypes.shape({listHistory: PropTypes.func.isRequired}).isRequired
};

export default injectIntl(MySaves);
