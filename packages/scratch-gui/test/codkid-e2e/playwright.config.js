/**
 * CodKid student app browser tests (Playwright). Run from the repo root:
 *
 *   npm run build:deps            # once (see CLAUDE.md)
 *   npx playwright install chromium webkit
 *   npm run test:e2e
 *
 * They start the dev server (or reuse one on :8601) and use the in-app mock API (?codkidMock=1),
 * except smoke-real-api.spec.js, which needs the platform API on http://localhost:3000 and is
 * skipped when it is not running.
 */
const {defineConfig, devices} = require('@playwright/test');

const PORT = Number(process.env.PORT || 8601);

module.exports = defineConfig({
    testDir: __dirname,
    timeout: 90 * 1000,
    expect: {timeout: 15 * 1000},
    fullyParallel: false,
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    reporter: [['list']],
    use: {
        baseURL: `http://localhost:${PORT}`,
        trace: 'retain-on-failure'
    },
    projects: [
        {
            name: 'chromium-ipad',
            use: {
                browserName: 'chromium',
                viewport: {width: 1180, height: 820},
                hasTouch: true
            }
        },
        {
            name: 'webkit-ipad',
            use: Object.assign({}, devices['iPad Pro 11 landscape'])
        }
    ],
    webServer: {
        command: 'npx webpack serve',
        cwd: `${__dirname}/../..`,
        url: `http://localhost:${PORT}/student.html`,
        reuseExistingServer: true,
        timeout: 5 * 60 * 1000
    }
});
