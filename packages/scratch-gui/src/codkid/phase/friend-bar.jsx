/**
 * The bar above a friend's game (S-12): whose game it is, and the way back to the gallery.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, IntlProvider} from 'react-intl';

import Icon from '../brand/icon.jsx';
import styles from '../guide/step-guide.css';

const FriendBar = ({onBack, work}) => (
    <IntlProvider
        locale="en"
        messages={{}}
    >
        <section className={styles.guide}>
            <button
                className={styles.nextButton}
                type="button"
                onClick={onBack}
            >
                <Icon name="left" />
                <FormattedMessage
                    defaultMessage="Gallery"
                    description="Back to the class gallery (CodKid)"
                    id="codkid.friend.back"
                />
            </button>
            <div className={styles.body}>
                <span className={styles.badge}>{work.firstName}</span>
                <p className={styles.text}>{work.title}</p>
            </div>
        </section>
    </IntlProvider>
);

FriendBar.propTypes = {
    onBack: PropTypes.func.isRequired,
    work: PropTypes.shape({
        firstName: PropTypes.string,
        title: PropTypes.string
    }).isRequired
};

export default FriendBar;
