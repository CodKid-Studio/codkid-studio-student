/**
 * Small shared CodKid UI parts: Button, Logo, Modal, Toast, icons.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, defineMessages, injectIntl, intlShape} from 'react-intl';

import styles from './tokens.css';

const messages = defineMessages({
    cod: {id: 'codkid.logo.cod', defaultMessage: 'Cod', description: 'Logo, first part'},
    kid: {id: 'codkid.logo.kid', defaultMessage: 'Kid', description: 'Logo, second part (teal)'},
    studio: {id: 'codkid.logo.studio', defaultMessage: 'STUDIO', description: 'Logo pill'},
    close: {id: 'codkid.modal.close', defaultMessage: 'Close', description: 'Close button label'}
});

const VARIANTS = ['solid', 'go', 'teal', 'warn'];

const Button = ({className, variant, type, ...props}) => (
    <button
        className={classNames(styles.button, variant && styles[variant], className)}
        type={type || 'button'}
        {...props}
    />
);
Button.propTypes = {
    className: PropTypes.string,
    type: PropTypes.string,
    variant: PropTypes.oneOf(VARIANTS)
};

const Logo = ({className}) => (
    <span
        className={classNames(styles.logo, className)}
        data-testid="codkid-logo"
    >
        <span>
            <FormattedMessage {...messages.cod} />
            <span className={styles.logoKid}><FormattedMessage {...messages.kid} /></span>
        </span>
        <span className={styles.logoPill}><FormattedMessage {...messages.studio} /></span>
    </span>
);
Logo.propTypes = {className: PropTypes.string};

const CloseIcon = () => (
    <svg
        aria-hidden="true"
        height="20"
        viewBox="0 0 20 20"
        width="20"
    >
        <path
            d="M4 4 L16 16 M16 4 L4 16"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="3"
        />
    </svg>
);

/**
 * A simple modal: backdrop tap or Close closes it. Focus moves into it when it opens.
 */
class ModalComponent extends React.Component {
    constructor (props) {
        super(props);
        this.handleBackdrop = this.handleBackdrop.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
        this.setRef = this.setRef.bind(this);
    }
    componentDidMount () {
        if (this.dialog) this.dialog.focus();
    }
    handleBackdrop (event) {
        if (event.target === event.currentTarget && this.props.onClose) this.props.onClose();
    }
    handleKeyDown (event) {
        if (event.key === 'Escape' && this.props.onClose) this.props.onClose();
    }
    setRef (element) {
        this.dialog = element;
    }
    render () {
        const {children, intl, onClose, testId, title, wide} = this.props;
        return (
            <div
                className={styles.modalBackdrop}
                onClick={this.handleBackdrop}
                onKeyDown={this.handleKeyDown}
            >
                <div
                    aria-label={title}
                    aria-modal="true"
                    className={classNames(styles.modal, wide && styles.modalWide)}
                    data-testid={testId}
                    ref={this.setRef}
                    role="dialog"
                    tabIndex={-1}
                >
                    <div className={styles.modalHead}>
                        <h2 className={styles.modalTitle}>{title}</h2>
                        {onClose ? (
                            <button
                                aria-label={intl.formatMessage(messages.close)}
                                className={styles.closeButton}
                                type="button"
                                onClick={onClose}
                            >
                                <CloseIcon />
                            </button>
                        ) : null}
                    </div>
                    {children}
                </div>
            </div>
        );
    }
}
ModalComponent.propTypes = {
    children: PropTypes.node,
    intl: intlShape.isRequired,
    onClose: PropTypes.func,
    testId: PropTypes.string,
    title: PropTypes.string.isRequired,
    wide: PropTypes.bool
};
const Modal = injectIntl(ModalComponent);

const Toast = ({children}) => (
    <div
        aria-live="polite"
        className={styles.toast}
        role="status"
    >
        {children}
    </div>
);
Toast.propTypes = {children: PropTypes.node};

export {Button, CloseIcon, Logo, Modal, Toast};
