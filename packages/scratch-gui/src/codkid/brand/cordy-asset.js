/**
 * Cordy as an editor asset: the costume, the sprite for the sprite library, and the default project.
 * The art is not AGPL: see codkid-assets/README.md.
 */
import cordyUrl from '../../../../../codkid-assets/characters/cordy.svg';
// eslint-disable-next-line import/no-unresolved
import cordySvg from '!raw-loader!../../../../../codkid-assets/characters/cordy.svg?';

// The MD5 of the file, like every asset id. A unit test checks it.
const assetId = 'e810043ab93f00370c3a27dbc9ac3da8';

const costume = {
    assetId,
    name: 'cordy',
    bitmapResolution: 1,
    md5ext: `${assetId}.svg`,
    dataFormat: 'svg',
    rotationCenterX: 482,
    rotationCenterY: 487
};

// The drawing is about 960x970: 12% makes Cordy as tall as a normal sprite.
const SIZE = 12;

const spriteState = {
    isStage: false,
    variables: {},
    lists: {},
    broadcasts: {},
    blocks: {},
    currentCostume: 0,
    costumes: [costume],
    sounds: [],
    volume: 100,
    visible: true,
    x: 0,
    y: 0,
    size: SIZE,
    direction: 90,
    draggable: false,
    rotationStyle: 'all around'
};

/** Library entries. `rawURL` is the thumbnail. */
const cordyCostumeItem = {...costume, name: 'Cordy', tags: [], rawURL: cordyUrl};
const cordySpriteItem = {
    ...spriteState,
    name: 'Cordy',
    tags: [],
    costumes: [{...costume, rawURL: cordyUrl}]
};

/**
 * @param {object} project - the upstream default project
 * @returns {object} the same project with Cordy instead of the cat
 */
const withCordy = project => {
    const stage = project.targets.find(target => target.isStage);
    return {...project, targets: [stage, {...spriteState, name: 'Cordy'}]};
};

const storeCordy = scratchStorage => {
    scratchStorage.builtinHelper._store(
        scratchStorage.AssetType.ImageVector,
        scratchStorage.DataFormat.SVG,
        new TextEncoder().encode(cordySvg),
        assetId
    );
};

export {assetId as cordyAssetId, cordyCostumeItem, cordySpriteItem, storeCordy, withCordy};
