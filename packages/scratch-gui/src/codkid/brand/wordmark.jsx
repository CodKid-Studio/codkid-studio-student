/**
 * The CodKid Studio name as text, until there is a logo file (docs/brand/brand-guide.md).
 */
import React from 'react';

import styles from './wordmark.css';

const PARTS = ['Cod', 'K', 'id', ' Studio'];

const Wordmark = () => (
    <span
        aria-label={PARTS.join('')}
        className={styles.wordmark}
        role="img"
    >
        {PARTS.map(part => (
            <span
                aria-hidden="true"
                className={part === 'K' ? styles.k : null}
                key={part}
            >{part}</span>
        ))}
    </span>
);

export default Wordmark;
