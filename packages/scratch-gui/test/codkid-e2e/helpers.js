/* Shared steps for the CodKid browser tests. */
const {expect} = require('@playwright/test');

const CLASS_3A = 'c3a00000-0000-4000-8000-000000000001';
const MOCK_URL = '/student.html?codkidMock=1&tenant=demo';

const KEYS = {
    Aiko: ['star', 'fish', 'sun'],
    Ben: ['apple', 'rocket', 'moon'],
    Leo: ['tree', 'tree', 'tree']
};

/**
 * Fresh mock data and a remembered class, then open the login screen.
 * @param {import('@playwright/test').Page} page - the page.
 */
const openFreshLogin = async page => {
    await page.goto(MOCK_URL);
    await page.evaluate(classId => {
        window.localStorage.clear();
        window.sessionStorage.clear();
        window.localStorage.setItem('codkid.lastClass.demo', classId);
        return new Promise(resolve => {
            const request = window.indexedDB.deleteDatabase('codkid-student');
            request.onsuccess = request.onerror = request.onblocked = () => resolve();
        });
    }, CLASS_3A);
    await page.goto(MOCK_URL);
    await expect(page.getByTestId('codkid-login')).toBeVisible();
};

const tapKey = async (page, pictures) => {
    for (const picture of pictures) {
        await page.getByTestId(`codkid-picture-${picture}`).click(); // eslint-disable-line no-await-in-loop
    }
};

const pickName = (page, name) => page.getByTestId('codkid-name-tile').filter({hasText: name})
    .click();

const signIn = async (page, name) => {
    await pickName(page, name);
    await tapKey(page, KEYS[name]);
    await waitForEditor(page); // eslint-disable-line no-use-before-define
};

const waitForEditor = async page => {
    await expect(page.getByTestId('codkid-top-bar')).toBeVisible({timeout: 60 * 1000});
    await expect(page.getByTestId('codkid-editor-cover')).toHaveCount(0, {timeout: 60 * 1000});
};

/** Blocks in the code area (not the palette). */
const workspaceBlocks = page => page.locator('.injectionDiv > svg.blocklySvg .blocklyBlockCanvas > g[data-id]');

/**
 * Drag a palette block (found by its text) into the code area.
 * @param {import('@playwright/test').Page} page - the page.
 * @param {string} text - text on the block, e.g. "move".
 * @param {{x: number, y: number}} [offset] - drop point, from the top right corner of the palette.
 */
const dragBlockToWorkspace = async (page, text, offset = {x: 120, y: 160}) => {
    const block = page.locator('.blocklyFlyout .blocklyDraggable').filter({hasText: text})
        .first();
    await block.scrollIntoViewIfNeeded();
    const from = await block.boundingBox();
    // Drop right of the palette: a block dropped on the palette is deleted.
    const area = await page.locator('.blocklyFlyout').first()
        .boundingBox();
    const startX = from.x + 12;
    const startY = from.y + (from.height / 2);
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    // scratch-blocks needs a moment between events to start a drag (like a real finger).
    await page.waitForTimeout(100);
    const endX = area.x + area.width + offset.x;
    const endY = area.y + offset.y;
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
        await page.mouse.move( // eslint-disable-line no-await-in-loop
            startX + ((endX - startX) * i / steps),
            startY + ((endY - startY) * i / steps)
        );
        await page.waitForTimeout(16); // eslint-disable-line no-await-in-loop
    }
    await page.mouse.up();
};

/**
 * Go offline. Chromium: the browser's offline mode. WebKit: Playwright's offline mode there also
 * blocks reading Blobs (so the app could not even copy the project, which a real offline iPad can),
 * so the mock API's network is cut instead and the app sees the same network errors.
 * @param {import('@playwright/test').Page} page - the page.
 * @param {import('@playwright/test').BrowserContext} context - the context.
 * @param {string} browserName - from the test fixture.
 */
const goOffline = async (page, context, browserName) => {
    if (browserName === 'webkit') {
        await page.evaluate(() => window.codkidMockServer.setNetworkDown(true));
    } else {
        await context.setOffline(true);
    }
};

const goOnline = async (page, context, browserName) => {
    if (browserName === 'webkit') {
        await page.evaluate(() => {
            window.codkidMockServer.setNetworkDown(false);
            window.dispatchEvent(new Event('online'));
        });
    } else {
        await context.setOffline(false);
    }
};

const mockSaveCount = page => page.evaluate(() => {
    const state = window.codkidMockServer.getState();
    return Object.keys(state.saves).reduce((sum, id) => sum + state.saves[id].length, 0);
});

module.exports = {
    CLASS_3A,
    KEYS,
    MOCK_URL,
    dragBlockToWorkspace,
    goOffline,
    goOnline,
    mockSaveCount,
    openFreshLogin,
    pickName,
    signIn,
    tapKey,
    waitForEditor,
    workspaceBlocks
};
