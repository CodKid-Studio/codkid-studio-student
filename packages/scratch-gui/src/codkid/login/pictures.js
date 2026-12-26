/**
 * The 16 login pictures (S-01). The ids are the API's PictureId values
 * (docs/contracts/student-api.yaml); the app keeps its own images keyed by these ids.
 * Every picture has a word under it, so the child does not rely on colour or the image alone.
 */
const LOGIN_PICTURES = Object.freeze([
    {id: 'cat', emoji: '🐱', label: 'Cat'},
    {id: 'dog', emoji: '🐶', label: 'Dog'},
    {id: 'fish', emoji: '🐟', label: 'Fish'},
    {id: 'bird', emoji: '🐦', label: 'Bird'},
    {id: 'rabbit', emoji: '🐰', label: 'Rabbit'},
    {id: 'frog', emoji: '🐸', label: 'Frog'},
    {id: 'apple', emoji: '🍎', label: 'Apple'},
    {id: 'banana', emoji: '🍌', label: 'Banana'},
    {id: 'star', emoji: '⭐', label: 'Star'},
    {id: 'moon', emoji: '🌙', label: 'Moon'},
    {id: 'sun', emoji: '☀️', label: 'Sun'},
    {id: 'tree', emoji: '🌳', label: 'Tree'},
    {id: 'flower', emoji: '🌼', label: 'Flower'},
    {id: 'car', emoji: '🚗', label: 'Car'},
    {id: 'rocket', emoji: '🚀', label: 'Rocket'},
    {id: 'ball', emoji: '⚽', label: 'Ball'}
]);

const PICTURE_IDS = Object.freeze(LOGIN_PICTURES.map(p => p.id));

/** How many pictures make a login key. */
const PICTURES_PER_KEY = 3;

export {LOGIN_PICTURES, PICTURE_IDS, PICTURES_PER_KEY};
