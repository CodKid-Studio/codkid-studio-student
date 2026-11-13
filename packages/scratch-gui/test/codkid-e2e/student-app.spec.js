/* CodKid student app, end to end against the mock API (S-01, S-02, S-03, S-06, S-07). */
const {expect, test} = require('@playwright/test');
const {
    KEYS,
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
} = require('./helpers');

test.describe('login (S-01)', () => {
    test.beforeEach(async ({page}) => {
        await openFreshLogin(page);
    });

    test('wrong key shows a message, then the right key opens the lesson', async ({page}) => {
        await pickName(page, 'Aiko');
        await tapKey(page, ['sun', 'fish', 'star']);
        await expect(page.getByTestId('codkid-login-message')).toHaveText('Not this key. Try again!');
        // The slots are cleared after the shake; then the right key works.
        await expect(page.locator('[data-testid=codkid-key-slot] img')).toHaveCount(0);
        await tapKey(page, KEYS.Aiko);
        await waitForEditor(page);
        await expect(page.getByTestId('codkid-student-name')).toHaveText('Aiko');
    });

    test('a locked student is asked to see the teacher', async ({page}) => {
        await pickName(page, 'Leo');
        await tapKey(page, KEYS.Leo);
        await expect(page.getByTestId('codkid-login-message')).toHaveText('Please ask your teacher.');
        await expect(page.getByTestId('codkid-picture-cat')).toBeDisabled();
    });

    test('a QR card link picks the class and the name; the child taps the pictures', async ({page}) => {
        await page.evaluate(() => window.localStorage.removeItem('codkid.lastClass.demo'));
        await page.goto('/student.html?codkidMock=1&tenant=demo&class=c3a00000-0000-4000-8000-000000000001' +
            '&student=a1000000-0000-4000-8000-000000000002');
        await expect(page.getByTestId('codkid-class-pill')).toContainText('Class 3A');
        await expect(page.getByTestId('codkid-name-tile').filter({hasText: 'Ben'}))
            .toHaveAttribute('aria-pressed', 'true');
        // The card's ids are not left in the address bar.
        expect(page.url()).not.toContain('student=');
        await tapKey(page, KEYS.Ben);
        await waitForEditor(page);
    });
});

test.describe('lesson (S-02, S-03, S-06)', () => {
    test('opens with the lesson blocks, teacher blocks and steps', async ({page}) => {
        await openFreshLogin(page);
        await signIn(page, 'Aiko');
        const categories = page.locator('.scratchCategoryMenuItemLabel');
        await expect(categories).toHaveText(['Motion', 'Looks', 'Events', 'Control', 'Lesson']);
        // Teacher blocks: the lesson shows walk and crabbySays, not addScore.
        await page.locator('.scratchCategoryMenuItem').filter({hasText: 'Lesson'})
            .click();
        const flyout = page.locator('.blocklyFlyout');
        await expect(flyout.locator('.blocklyDraggable').filter({hasText: 'Walk'})).toHaveCount(1);
        await expect(flyout.locator('.blocklyDraggable').filter({hasText: 'Crabby says'})).toHaveCount(1);
        await expect(flyout.locator('.blocklyDraggable').filter({hasText: 'Add Score'})).toHaveCount(0);
        // No upstream menu bar.
        await expect(page.locator('[class*=menu-bar_menu-bar_]')).toHaveCount(0);
        // Step guide.
        await expect(page.getByTestId('codkid-lesson-pill')).toContainText('Step 1 of 4');
        await page.getByTestId('codkid-step-next').click();
        await expect(page.getByTestId('codkid-step-card')).toContainText('Step 2 of 4');
        await expect(page.getByTestId('codkid-lesson-pill')).toContainText('Step 2 of 4');
    });

    test('a class without a started lesson waits for the teacher', async ({page}) => {
        await openFreshLogin(page);
        await page.getByRole('button', {name: 'Change'}).click();
        await page.getByTestId('codkid-class-modal').getByText('Class 3B')
            .click();
        await pickName(page, 'Mia');
        await tapKey(page, ['tree', 'flower', 'car']);
        await expect(page.getByTestId('codkid-lesson-gate')).toContainText('Wait for your teacher.');
    });
});

test.describe('auto-save (S-07)', () => {
    test('save → reload restores → offline keeps on iPad → online uploads', async ({page, context, browserName}) => {
        await openFreshLogin(page);
        await signIn(page, 'Aiko');
        const status = page.getByTestId('codkid-save-status');
        await expect(workspaceBlocks(page)).toHaveCount(0);

        // Change a block → Saved.
        await dragBlockToWorkspace(page, 'move');
        await expect(workspaceBlocks(page)).toHaveCount(1);
        await expect(status).toHaveText('Saved', {timeout: 20 * 1000});
        await expect.poll(() => mockSaveCount(page)).toBeGreaterThan(0);

        // Step position is kept too.
        await page.getByTestId('codkid-step-next').click();
        await expect(page.getByTestId('codkid-lesson-pill')).toContainText('Step 2 of 4');

        // Reload: still signed in, the work and the step are restored.
        await page.reload();
        await waitForEditor(page);
        await expect(workspaceBlocks(page)).toHaveCount(1);
        await expect(page.getByTestId('codkid-lesson-pill')).toContainText('Step 2 of 4');

        // Offline: the change is kept on this iPad.
        const before = await mockSaveCount(page);
        await goOffline(page, context, browserName);
        await dragBlockToWorkspace(page, 'turn', {x: 120, y: 320});
        await expect(workspaceBlocks(page)).toHaveCount(2);
        await expect(status).toHaveText('Saved on this iPad', {timeout: 20 * 1000});
        expect(await mockSaveCount(page)).toBe(before);

        // Back online: uploaded.
        await goOnline(page, context, browserName);
        await expect(status).toHaveText('Saved', {timeout: 20 * 1000});
        await expect.poll(() => mockSaveCount(page)).toBeGreaterThan(before);

        // My saves lists them.
        await page.getByTestId('codkid-my-saves').click();
        await expect(page.getByTestId('codkid-my-saves-list').locator('li')).not.toHaveCount(0);
    });

    test('work made offline survives a reload and is uploaded', async ({page, context, browserName}) => {
        await openFreshLogin(page);
        await signIn(page, 'Aiko');
        await goOffline(page, context, browserName);
        await dragBlockToWorkspace(page, 'move');
        await expect(page.getByTestId('codkid-save-status')).toHaveText('Saved on this iPad', {timeout: 20 * 1000});
        const before = await mockSaveCount(page);
        await goOnline(page, context, browserName);
        // Reload before the retry: the local copy is newer than the server's, so it opens and uploads.
        await page.reload();
        await waitForEditor(page);
        await expect(workspaceBlocks(page)).toHaveCount(1);
        await expect.poll(() => mockSaveCount(page)).toBeGreaterThan(before);
    });

    test('log out saves and goes back to the login screen', async ({page}) => {
        await openFreshLogin(page);
        await signIn(page, 'Aiko');
        await dragBlockToWorkspace(page, 'move');
        await page.getByTestId('codkid-log-out').click();
        await expect(page.getByTestId('codkid-login')).toBeVisible({timeout: 30 * 1000});
        expect(await mockSaveCount(page)).toBeGreaterThan(0);
        // Signed out for real: the next child starts at the login screen after a reload.
        await page.reload();
        await expect(page.getByTestId('codkid-login')).toBeVisible();
    });
});
