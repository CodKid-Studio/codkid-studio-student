/**
 * CodKid login pictures: one SVG per contract picture id (docs/contracts/student-api.yaml,
 * `PictureId`). star, fish, sun, apple and rocket come from the approved design; the others are
 * drawn in the same style. All are CodKid art (no third-party characters).
 */
import {PICTURE_IDS} from '../api/contract';

import cat from './svg/cat.svg';
import dog from './svg/dog.svg';
import fish from './svg/fish.svg';
import bird from './svg/bird.svg';
import rabbit from './svg/rabbit.svg';
import frog from './svg/frog.svg';
import apple from './svg/apple.svg';
import banana from './svg/banana.svg';
import star from './svg/star.svg';
import moon from './svg/moon.svg';
import sun from './svg/sun.svg';
import tree from './svg/tree.svg';
import flower from './svg/flower.svg';
import car from './svg/car.svg';
import rocket from './svg/rocket.svg';
import ball from './svg/ball.svg';

const PICTURE_ASSETS = Object.freeze({
    cat,
    dog,
    fish,
    bird,
    rabbit,
    frog,
    apple,
    banana,
    star,
    moon,
    sun,
    tree,
    flower,
    car,
    rocket,
    ball
});

/**
 * The pictures of the login grid, in contract order.
 * @type {Array.<{id: string, src: string}>}
 */
const PICTURES = Object.freeze(PICTURE_IDS.map(id => Object.freeze({id, src: PICTURE_ASSETS[id]})));

/**
 * @param {string} id - a contract picture id.
 * @returns {?string} the image URL, or null for an unknown id.
 */
const pictureSrc = id => (Object.prototype.hasOwnProperty.call(PICTURE_ASSETS, id) ? PICTURE_ASSETS[id] : null);

export {PICTURES, PICTURE_ASSETS, pictureSrc};
