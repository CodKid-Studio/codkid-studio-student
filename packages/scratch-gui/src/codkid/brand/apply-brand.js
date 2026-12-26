/**
 * Replaces upstream content that must not reach students: texts with the "Scratch" name, and the
 * asset libraries with Scratch characters. Imported first by playground/render-gui.jsx.
 *
 * The upstream lists and messages are plain shared objects, so they are changed in place here once,
 * instead of in the ten or so upstream files that import them.
 */
import editorMessages from 'scratch-l10n/locales/editor-msgs';

import backdropTags from '../../lib/libraries/backdrop-tags';
import backdrops from '../../lib/libraries/backdrops.json';
import costumes from '../../lib/libraries/costumes.json';
import soundTags from '../../lib/libraries/sound-tags';
import sounds from '../../lib/libraries/sounds.json';
import spriteTags from '../../lib/libraries/sprite-tags';
import sprites from '../../lib/libraries/sprites.json';
import {cordyCostumeItem, cordySpriteItem} from './cordy-asset';
import isProduct from './is-product';
import './theme.css';

const MESSAGES = {
    'gui.alerts.lostPeripheralConnection': 'Lost connection to {extensionName}.',
    'gui.crashMessage.description': 'Tell your teacher. Then tap Reload.',
    'gui.gui.defaultProjectTitle': 'My project',
    'gui.unsupportedBrowser.description': 'This browser does not work. Ask your teacher.',
    'gui.unsupportedBrowser.notRecommended': 'This browser is too old. Ask your teacher.',
    'gui.webglModal.description': 'This browser {webGlLink}. Ask your teacher.'
};

// The upstream empty backdrop and "pop" sound. Both are built in, so nothing comes from a CDN.
const BLANK_BACKDROP = 'cd21514d0531fdffb22204e0ec5ed84a';
const POP = '83a9787d4cb6f3b7632b4ddfebf74367';

const blankBackdrop = {
    name: 'White',
    tags: [],
    assetId: BLANK_BACKDROP,
    bitmapResolution: 1,
    dataFormat: 'svg',
    md5ext: `${BLANK_BACKDROP}.svg`,
    rotationCenterX: 240,
    rotationCenterY: 180
};

const replace = (list, items) => list.splice(0, list.length, ...items);

const applyBrand = () => {
    Object.assign(editorMessages.en, MESSAGES);
    // CodKid's own library will come from the platform through the API (D-41).
    replace(sprites, [cordySpriteItem]);
    replace(costumes, [cordyCostumeItem]);
    replace(backdrops, [blankBackdrop]);
    replace(sounds, sounds.filter(sound => sound.assetId === POP));
    [spriteTags, backdropTags, soundTags].forEach(tags => replace(tags, []));
};

if (isProduct()) applyBrand();

export default applyBrand;
