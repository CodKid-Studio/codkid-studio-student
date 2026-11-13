/*
 * Smoke test against the real local platform API (http://localhost:3000, from codkid-config.json).
 * Skipped automatically when the API is not running.
 *
 * It only reads public data (classes, names). The login part runs only when the demo student's
 * key is given, because wrong tries count toward the lockout:
 *   CODKID_SMOKE_PICTURES=cat,dog,sun npm run test:e2e -- smoke
 */
const {expect, test} = require('@playwright/test');

const API = process.env.CODKID_SMOKE_API || 'http://localhost:3000';
const TENANT = process.env.CODKID_SMOKE_TENANT || 'demo';

const apiIsUp = async request => {
    try {
        const response = await request.get(`${API}/health`, {timeout: 3000});
        return response.ok();
    } catch (e) {
        return false;
    }
};

test.describe('real platform API (smoke)', () => {
    test.beforeEach(async ({request}) => {
        test.skip(!(await apiIsUp(request)), `platform API not running at ${API}`);
    });

    test('login screen lists the real classes and names', async ({page, request}) => {
        const classes = (await (await request.get(`${API}/student/tenants/${TENANT}/classes`)).json()).classes;
        expect(classes.length).toBeGreaterThan(0);

        await page.goto(`/student.html?tenant=${TENANT}`);
        await page.evaluate(() => {
            window.localStorage.clear();
            window.sessionStorage.clear();
        });
        await page.goto(`/student.html?tenant=${TENANT}`);
        await expect(page.getByTestId('codkid-login')).toBeVisible();
        if (classes.length > 1) {
            await page.getByTestId('codkid-class-modal').getByText(classes[0].name)
                .click();
        }
        await expect(page.getByTestId('codkid-class-pill')).toContainText(classes[0].name);
        const students = (await (await request.get(`${API}/student/classes/${classes[0].id}/students`)).json())
            .students;
        await expect(page.getByTestId('codkid-name-tile')).toHaveCount(students.length);

        const pictures = process.env.CODKID_SMOKE_PICTURES;
        if (!pictures) return;
        await page.getByTestId('codkid-name-tile').filter({hasText: students[0].firstName})
            .click();
        for (const picture of pictures.split(',')) {
            await page.getByTestId(`codkid-picture-${picture.trim()}`).click(); // eslint-disable-line no-await-in-loop
        }
        // Either the editor opens, or "Wait for your teacher." when no lesson is started.
        await expect(page.getByTestId('codkid-top-bar').or(page.getByTestId('codkid-lesson-gate')))
            .toBeVisible({timeout: 60 * 1000});
    });
});
