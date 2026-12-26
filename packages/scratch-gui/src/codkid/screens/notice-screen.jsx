/**
 * A full-screen message for students, shown instead of the editor: one or two short lines and at
 * most one button. It sits outside the GUI's LocalizationHOC, so it brings its own IntlProvider.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, IntlProvider} from 'react-intl';

import cordyUrl from '../../../../../codkid-assets/characters/cordy.svg';
import Icon from '../brand/icon.jsx';
import styles from './notice-screen.css';

const messageShape = PropTypes.shape({
    id: PropTypes.string.isRequired,
    defaultMessage: PropTypes.string.isRequired
});

const NoticeScreen = ({button, icon, lines, onButton}) => (
    <IntlProvider
        locale="en"
        messages={{}}
    >
        <div
            className={styles.screen}
            role="status"
        >
            <div className={styles.card}>
                {icon ? null : (
                    <img
                        alt=""
                        className={styles.cordy}
                        draggable={false}
                        src={cordyUrl}
                    />
                )}
                {icon ? (
                    <span className={styles.icon}><Icon name={icon} /></span>
                ) : null}
                {lines.map(line => (
                    <p
                        className={styles.line}
                        key={line.id}
                    ><FormattedMessage {...line} /></p>
                ))}
                {button ? (
                    <button
                        className={styles.button}
                        type="button"
                        onClick={onButton}
                    ><FormattedMessage {...button} /></button>
                ) : null}
            </div>
        </div>
    </IntlProvider>
);

NoticeScreen.propTypes = {
    button: messageShape,
    icon: PropTypes.string, // a name of brand/icon.jsx; default: Cordy
    lines: PropTypes.arrayOf(messageShape).isRequired,
    onButton: PropTypes.func
};

export default NoticeScreen;
