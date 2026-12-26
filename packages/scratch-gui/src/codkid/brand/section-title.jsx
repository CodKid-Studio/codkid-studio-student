/**
 * A heading inside a page, with the black square of the CodKid worksheets.
 */
import PropTypes from 'prop-types';
import React from 'react';

import styles from './section-title.css';

const SectionTitle = ({children}) => <h2 className={styles.title}>{children}</h2>;

SectionTitle.propTypes = {
    children: PropTypes.node.isRequired
};

export default SectionTitle;
