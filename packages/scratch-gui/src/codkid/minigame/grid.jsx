/**
 * A square grid like on the CodKid worksheets: black cells, a star on the start cell, and the pen.
 * With `onTap` the cells are buttons.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';

import Icon from '../brand/icon.jsx';
import styles from './paint-grid.css';

const Grid = ({label, onTap, painted, pen, size}) => (
    <div
        aria-label={label}
        className={classNames(styles.grid, {[styles.fine]: size > 3})}
        role={onTap ? 'group' : 'img'}
        style={{gridTemplate: `repeat(${size}, 1fr) / repeat(${size}, 1fr)`}}
    >
        {Array.from({length: size * size}, (_, cell) => {
            const isPainted = painted.includes(cell);
            const props = {
                'className': classNames(styles.cell, {
                    [styles.painted]: isPainted,
                    [styles.pen]: cell === pen
                }),
                'data-cell': cell,
                'data-painted': isPainted
            };
            const star = cell === 0 ? <Icon name="star" /> : null;
            return onTap ? (
                <button
                    {...props}
                    aria-label={`${Math.floor(cell / size) + 1}, ${(cell % size) + 1}`}
                    aria-pressed={isPainted}
                    key={cell}
                    type="button"
                    onClick={onTap}
                >{star}</button>
            ) : (
                <span
                    {...props}
                    key={cell}
                >{star}</span>
            );
        })}
    </div>
);

Grid.propTypes = {
    label: PropTypes.string.isRequired,
    onTap: PropTypes.func, // click event of a cell; data-cell is its number
    painted: PropTypes.arrayOf(PropTypes.number).isRequired,
    pen: PropTypes.number, // the cell with the pen
    size: PropTypes.number.isRequired
};

export default Grid;
