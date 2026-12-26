/**
 * The bar on top of the editor for students. It replaces the upstream menu bar, which has the
 * Scratch logo and menus that students do not need. The upstream bar stays for the upstream
 * integration tests (is-product.js).
 */
import React from 'react';

import MenuBar from '../../components/menu-bar/menu-bar.jsx';
import {getLesson} from '../lesson/lesson-store';
import {getSession} from '../login/session';
import isProduct from './is-product';
import Wordmark from './wordmark.jsx';
import styles from './app-bar.css';

const AppBar = () => {
    const lesson = getLesson();
    const session = getSession();
    return (
        <div className={styles.bar}>
            <span className={styles.brand}><Wordmark /></span>
            {lesson ? <span className={styles.title}>{lesson.material.title}</span> : null}
            {session ? (
                <span className={styles.student}>
                    <span
                        aria-hidden="true"
                        className={styles.dot}
                        style={{backgroundColor: session.student.displayColor}}
                    />
                    {session.student.firstName}
                </span>
            ) : null}
        </div>
    );
};

const EditorBar = props => (isProduct() ? <AppBar /> : <MenuBar {...props} />);

export {EditorBar as default, AppBar};
