/**
 * The icons of the student screens: thick black shapes like the command tiles of the CodKid
 * worksheets, and small drawings in Cordy's style. Emoji look different on every device.
 * An icon says nothing to a screen reader: always put a text or an aria-label next to it.
 */
import PropTypes from 'prop-types';
import React from 'react';

import styles from './icon.css';

const INK = '#242323';
const LINE = {stroke: INK, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round'};
const THICK = {...LINE, fill: 'none', stroke: 'currentColor', strokeWidth: 4};

const ARROW = 'M2 9.5h11V4l9 8-9 8v-5.5H2z';
const STAR = 'M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.7L12 17.5l-5.9 3.3 1.2-6.7L2.5 9.5l6.6-.9z';
const arrow = angle => (
    <path
        d={ARROW}
        fill="currentColor"
        transform={`rotate(${angle} 12 12)`}
    />
);

const ICONS = {
    right: arrow(0),
    down: arrow(90),
    left: arrow(180),
    up: arrow(270),
    draw: (
        <path
            d="M1 9l6 3 1-5 6 5 3-3 6 7-6-1-3 2-5-4-2 4z"
            fill="currentColor"
        />
    ),
    play: (
        <path
            d="M6 3l15 9-15 9z"
            fill="currentColor"
        />
    ),
    check: (
        <path
            {...THICK}
            d="M4 13l5 5L20 6"
        />
    ),
    cross: (
        <path
            {...THICK}
            d="M5 5l14 14M19 5L5 19"
        />
    ),
    star: (
        <path
            {...LINE}
            d={STAR}
            fill="none"
            stroke="currentColor"
        />
    ),
    starFull: (
        <path
            {...LINE}
            d={STAR}
            fill="currentColor"
            stroke="currentColor"
        />
    ),
    bulb: (
        <g {...LINE}>
            <path
                d="M8.5 16.5C8 14.5 5 13 5 9a7 7 0 0114 0c0 4-3 5.5-3.5 7.5z"
                fill="#ffd94a"
            />
            <path
                d="M9 19.5h6M10.5 22.5h3"
                fill="none"
            />
        </g>
    ),
    eyes: (
        <g {...LINE}>
            <ellipse
                cx="6.5"
                cy="12"
                fill="#fff"
                rx="5"
                ry="7.5"
            />
            <ellipse
                cx="17.5"
                cy="12"
                fill="#fff"
                rx="5"
                ry="7.5"
            />
            <circle
                cx="8.5"
                cy="13"
                fill={INK}
                r="1.5"
            />
            <circle
                cx="19.5"
                cy="13"
                fill={INK}
                r="1.5"
            />
        </g>
    ),
    cup: (
        <g {...LINE}>
            <path
                d="M17 11h2a2.7 2.7 0 010 6h-2.5"
                fill="none"
            />
            <path
                d="M4 9h13v7a5 5 0 01-5 5H9a5 5 0 01-5-5z"
                fill="#fff"
            />
            <path
                d="M8 2.5v3M13 2.5v3"
                fill="none"
            />
        </g>
    ),
    good: (
        <g {...LINE}>
            <path
                d="M8 11l4-8.5c2 0 3 1.5 2.5 3.5L14 9h5.5c1.5 0 2.3 1.3 2 2.7l-1.5 7c-.3 1.3-1.2 2.3-2.5 2.3H8z"
                fill="#e5af91"
            />
            <path
                d="M2.5 11H8v10H2.5z"
                fill="#0097b2"
            />
        </g>
    ),
    like: (
        <path
            {...LINE}
            d="M12 21C5 16 2.5 12.5 2.5 8.5A5 5 0 0112 6a5 5 0 019.5 2.5C21.5 12.5 19 16 12 21z"
            fill="#f27a7a"
        />
    ),
    best: (
        <g {...LINE}>
            <path
                d="M6.5 5H3c0 4 1.5 6 4.5 6.5M17.5 5H21c0 4-1.5 6-4.5 6.5M12 15v4"
                fill="none"
            />
            <path
                d="M6.5 2.5h11V9a5.5 5.5 0 01-11 0z"
                fill="#ffd94a"
            />
            <path
                d="M7.5 19h9v2.5h-9z"
                fill="#ffd94a"
            />
        </g>
    )
};

const Icon = ({name}) => (
    <svg
        aria-hidden="true"
        className={styles.icon}
        data-icon={name}
        viewBox="0 0 24 24"
    >{ICONS[name]}</svg>
);

Icon.propTypes = {
    name: PropTypes.oneOf(Object.keys(ICONS)).isRequired
};

export default Icon;
