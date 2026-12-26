import PaintGrid from './paint-grid.jsx';

/**
 * The warm-up mini-games this app can show, by `miniGame.type` of GET /student/phase. For any other
 * type the child just sees the waiting screen. Each gets `miniGame.data` as its `data` prop.
 */
const MINI_GAMES = {
    'paint-grid': PaintGrid
};

export default MINI_GAMES;
