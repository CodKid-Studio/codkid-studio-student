/* CodKid input help (S-05): number pad and word picker on touch. */
const {expect, test} = require('@playwright/test');
const {
    dragBlockToWorkspace,
    mockSaveCount,
    openFreshLogin,
    signIn,
    waitForEditor,
    workspaceBlocks
} = require('./helpers');

/** The editable inputs (white ovals) of the n-th block in the code area. */
const fieldsOf = (page, index) => workspaceBlocks(page).nth(index)
    .locator('.blocklyEditableText');

test.describe('input help (S-05)', () => {
    test.beforeEach(async ({page}) => {
        await openFreshLogin(page);
        await signIn(page, 'Aiko');
    });

    test('number pad: quick value and keys set the number; backdrop cancels', async ({page}) => {
        await dragBlockToWorkspace(page, 'move');
        const field = fieldsOf(page, 0).first();
        await expect(field).toHaveText('10');

        await field.tap();
        await expect(page.getByTestId('codkid-number-pad')).toBeVisible();
        await expect(page.locator('.blocklyHtmlInput')).toHaveCount(0); // no keyboard
        await page.getByTestId('codkid-numpad-quick-50').tap();
        await page.getByTestId('codkid-numpad-delete').tap();
        await page.getByTestId('codkid-numpad-5').tap();
        await expect(page.getByTestId('codkid-numpad-display')).toHaveText('55');
        if (process.env.CODKID_SCREENSHOTS) await page.screenshot({path: `${process.env.CODKID_SCREENSHOTS}/numpad.png`});
        const savesBeforeOk = await mockSaveCount(page);
        await page.getByTestId('codkid-input-ok').tap();
        await expect(page.getByTestId('codkid-number-pad')).toHaveCount(0);
        await expect(field).toHaveText('55');

        // Backdrop: no change.
        await field.tap();
        await page.getByTestId('codkid-numpad-9').tap();
        await page.getByTestId('codkid-input-backdrop').tap({position: {x: 5, y: 5}});
        await expect(page.getByTestId('codkid-number-pad')).toHaveCount(0);
        await expect(field).toHaveText('55');

        // The value reached the VM: a save after OK has it, and it comes back after a reload.
        await expect.poll(() => mockSaveCount(page), {timeout: 20 * 1000}).toBeGreaterThan(savesBeforeOk);
        await page.reload();
        await waitForEditor(page);
        await expect(fieldsOf(page, 0).first()).toHaveText('55');
    });

    test('Type it opens the normal editor', async ({page}) => {
        await dragBlockToWorkspace(page, 'move');
        await fieldsOf(page, 0).first()
            .tap();
        await page.getByTestId('codkid-input-type-it').tap();
        await expect(page.getByTestId('codkid-number-pad')).toHaveCount(0);
        await expect(page.locator('.blocklyHtmlInput')).toBeVisible();
    });

    test('word picker builds the text', async ({page}) => {
        await dragBlockToWorkspace(page, 'say');
        const text = fieldsOf(page, 0).first();
        await text.tap();
        await expect(page.getByTestId('codkid-word-picker')).toBeVisible();
        await page.getByTestId('codkid-word-picker').getByRole('button', {name: 'Go!', exact: true})
            .tap();
        await page.getByTestId('codkid-word-picker').getByRole('button', {name: 'Jump', exact: true})
            .tap();
        await expect(page.getByTestId('codkid-word-display')).toHaveText('Go! Jump');
        await page.getByTestId('codkid-input-ok').tap();
        await expect(text).toHaveText('Go! Jump');
    });

    test('works on teacher-block inputs too', async ({page}) => {
        await page.locator('.scratchCategoryMenuItem').filter({hasText: 'Lesson'})
            .click();
        await dragBlockToWorkspace(page, 'Walk');
        const field = fieldsOf(page, 0).first();
        await field.tap();
        await page.getByTestId('codkid-numpad-quick-5').tap();
        await page.getByTestId('codkid-input-ok').tap();
        await expect(field).toHaveText('5');
    });
});
