/**
 * A full-screen page of the lesson that is not the editor (quiz, gallery, mini-games). Like NoticeScreen it
 * covers the editor, which stays mounted, and brings its own IntlProvider.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {IntlProvider} from 'react-intl';

import Wordmark from '../brand/wordmark.jsx';
import styles from './lesson-screen.css';

const LessonScreen = ({children, title}) => (
    <IntlProvider
        locale="en"
        messages={{}}
    >
        <div className={styles.screen}>
            <main className={styles.card}>
                <h1 className={styles.title}>{title}</h1>
                {children}
                <footer className={styles.footer}><Wordmark /></footer>
            </main>
        </div>
    </IntlProvider>
);

LessonScreen.propTypes = {
    children: PropTypes.node,
    title: PropTypes.node.isRequired
};

export default LessonScreen;
