/**
 * "Set up this iPad": shown when no school (tenant) is known yet. For the teacher: type the
 * school code once, or scan a login card. The code is remembered on this iPad.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, injectIntl, intlShape} from 'react-intl';

import {isTenantCode} from '../api/contract';
import {Button, Logo} from '../ui/components.jsx';
import messages from './messages';
import QrScanner from './qr-scanner.jsx';
import styles from './login.css';
import ui from '../ui/tokens.css';

class TenantSetup extends React.Component {
    constructor (props) {
        super(props);
        this.state = {code: '', bad: !!props.unknownCode, scanning: false};
        this.handleChange = this.handleChange.bind(this);
        this.handleSubmit = this.handleSubmit.bind(this);
        this.handleOpenScanner = this.handleOpenScanner.bind(this);
        this.handleCloseScanner = this.handleCloseScanner.bind(this);
        this.handleCard = this.handleCard.bind(this);
    }
    handleChange (event) {
        this.setState({code: event.target.value.trim().toLowerCase(), bad: false});
    }
    handleSubmit (event) {
        event.preventDefault();
        if (!isTenantCode(this.state.code)) {
            this.setState({bad: true});
            return;
        }
        this.props.onTenant(this.state.code);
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
    render () {
        const {intl} = this.props;
        return (
            <div
                className={classNames(ui.codkid, styles.page)}
                data-testid="codkid-tenant-setup"
            >
                <div className={styles.inner}>
                    <div className={styles.topRow}><Logo /></div>
                    <section className={styles.panel}>
                        <h1 className={styles.panelTitle}><FormattedMessage {...messages.setupTitle} /></h1>
                        <p className={styles.help}><FormattedMessage {...messages.setupHelp} /></p>
                        <form
                            className={styles.setupForm}
                            onSubmit={this.handleSubmit}
                        >
                            <label>
                                <span className={styles.setupLabel}>
                                    <FormattedMessage {...messages.setupLabel} />
                                </span>
                                <input
                                    autoCapitalize="none"
                                    autoComplete="off"
                                    autoCorrect="off"
                                    className={styles.setupInput}
                                    name="tenant"
                                    placeholder={intl.formatMessage(messages.setupLabel)}
                                    spellCheck="false"
                                    value={this.state.code}
                                    onChange={this.handleChange}
                                />
                            </label>
                            <Button
                                type="submit"
                                variant="go"
                            >
                                <FormattedMessage {...messages.setupSave} />
                            </Button>
                            <Button
                                variant="teal"
                                onClick={this.handleOpenScanner}
                            >
                                <FormattedMessage {...messages.scanCard} />
                            </Button>
                        </form>
                        <div
                            aria-live="polite"
                            className={classNames(styles.message, styles.messageBad)}
                        >
                            {this.state.bad ? <FormattedMessage {...messages.setupBad} /> : null}
                        </div>
                    </section>
                </div>
                {this.state.scanning ? (
                    <QrScanner
                        onCard={this.handleCard}
                        onClose={this.handleCloseScanner}
                    />
                ) : null}
            </div>
        );
    }
}

TenantSetup.propTypes = {
    intl: intlShape.isRequired,
    onCard: PropTypes.func.isRequired,
    onTenant: PropTypes.func.isRequired,
    unknownCode: PropTypes.string
};

export default injectIntl(TenantSetup);
