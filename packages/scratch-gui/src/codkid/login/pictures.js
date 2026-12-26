import cat from '../../../../../codkid-assets/login-pictures/cat.svg';
import dog from '../../../../../codkid-assets/login-pictures/dog.svg';
import fish from '../../../../../codkid-assets/login-pictures/fish.svg';
import bird from '../../../../../codkid-assets/login-pictures/bird.svg';
import rabbit from '../../../../../codkid-assets/login-pictures/rabbit.svg';
import frog from '../../../../../codkid-assets/login-pictures/frog.svg';
import apple from '../../../../../codkid-assets/login-pictures/apple.svg';
import banana from '../../../../../codkid-assets/login-pictures/banana.svg';
import star from '../../../../../codkid-assets/login-pictures/star.svg';
import moon from '../../../../../codkid-assets/login-pictures/moon.svg';
import sun from '../../../../../codkid-assets/login-pictures/sun.svg';
import tree from '../../../../../codkid-assets/login-pictures/tree.svg';
import flower from '../../../../../codkid-assets/login-pictures/flower.svg';
import car from '../../../../../codkid-assets/login-pictures/car.svg';
import rocket from '../../../../../codkid-assets/login-pictures/rocket.svg';
import ball from '../../../../../codkid-assets/login-pictures/ball.svg';

/**
 * The 16 login pictures (S-01). The ids are the API's PictureId values
 * (docs/contracts/student-api.yaml); the images are drawn in Cordy's style
 * (codkid-assets/login-pictures/<id>.svg), so the operator's login cards can show the same ones.
 * Every picture has a word under it, so the child does not rely on colour or the image alone.
 */
const LOGIN_PICTURES = Object.freeze([
    {id: 'cat', image: cat, label: 'Cat'},
    {id: 'dog', image: dog, label: 'Dog'},
    {id: 'fish', image: fish, label: 'Fish'},
    {id: 'bird', image: bird, label: 'Bird'},
    {id: 'rabbit', image: rabbit, label: 'Rabbit'},
    {id: 'frog', image: frog, label: 'Frog'},
    {id: 'apple', image: apple, label: 'Apple'},
    {id: 'banana', image: banana, label: 'Banana'},
    {id: 'star', image: star, label: 'Star'},
    {id: 'moon', image: moon, label: 'Moon'},
    {id: 'sun', image: sun, label: 'Sun'},
    {id: 'tree', image: tree, label: 'Tree'},
    {id: 'flower', image: flower, label: 'Flower'},
    {id: 'car', image: car, label: 'Car'},
    {id: 'rocket', image: rocket, label: 'Rocket'},
    {id: 'ball', image: ball, label: 'Ball'}
]);

const PICTURE_IDS = Object.freeze(LOGIN_PICTURES.map(p => p.id));

/** How many pictures make a login key. */
const PICTURES_PER_KEY = 3;

export {LOGIN_PICTURES, PICTURE_IDS, PICTURES_PER_KEY};
