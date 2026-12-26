/**
 * The little language of the "Paint the Grid" mini-game: left, right, up, down, draw.
 * Cells are numbered row * size + column, from 0. The start is cell 0, the star.
 */
const COMMANDS = ['left', 'right', 'up', 'down', 'draw'];

const MOVES = {left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0]};

const START = {cell: 0, painted: []};

/**
 * @param {{cell: number, painted: Array<number>}} state - where the pen is, and the black cells (sorted)
 * @param {string} command - one of COMMANDS
 * @param {number} size - cells in a row
 * @returns {{cell: number, painted: Array<number>}} the next state. A move off the grid does nothing,
 *   and a black cell stays black.
 */
const step = ({cell, painted}, command, size) => {
    if (command === 'draw') {
        return {cell, painted: painted.includes(cell) ? painted : [...painted, cell].sort((a, b) => a - b)};
    }
    const [down, right] = MOVES[command];
    const row = Math.floor(cell / size) + down;
    const column = (cell % size) + right;
    const inside = row >= 0 && row < size && column >= 0 && column < size;
    return {cell: inside ? (row * size) + column : cell, painted};
};

const isSamePicture = (a, b) => a.length === b.length && a.every(cell => b.includes(cell));

export {COMMANDS, START, isSamePicture, step};
