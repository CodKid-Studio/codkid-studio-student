// CodKid: dev-only block visibility config from the URL. Must be the first import, so the config is
// set before reducers/toolbox.js builds the initial toolbox.
import '../codkid/block-visibility/auto-load-from-url';
import '../codkid/brand/apply-brand'; // CodKid: no Scratch names or characters for students (S-14)
import '../codkid/teacher-blocks/auto-load-from-url'; // CodKid: dev-only sample teacher blocks from the URL
import React from 'react';
// CodKid: ReactDOM is no longer imported here; renderAfterLogin (below) calls ReactDOM.render
import {compose} from 'redux';

import AppStateHOC from '../lib/app-state-hoc.jsx';
import GUI from '../containers/gui.jsx';
import HashParserHOC from '../lib/hash-parser-hoc.jsx';
import log from '../lib/log.js';
import {PLATFORM} from '../lib/platform.js';
import editorBridgeHOC from '../codkid/editor/editor-bridge.jsx'; // CodKid: phase modes (S-15)
import lessonConfig from '../codkid/lesson/lesson-config'; // CodKid: start with the lesson's project (S-02)
import isProduct from '../codkid/brand/is-product'; // CodKid: branding (S-14)
import renderAfterLogin from '../codkid/login/render-after-login.jsx'; // CodKid: student login (S-01)

const onClickLogo = () => {
    window.location = 'https://scratch.mit.edu';
};

const handleTelemetryModalCancel = () => {
    log('User canceled telemetry modal');
};

const handleTelemetryModalOptIn = () => {
    log('User opted into telemetry');
};

const handleTelemetryModalOptOut = () => {
    log('User opted out of telemetry');
};

/*
 * Render the GUI playground. This is a separate function because importing anything
 * that instantiates the VM causes unsupported browsers to crash
 * {object} appTarget - the DOM element to render to
 */
export default appTarget => {
    GUI.setAppElement(appTarget);

    // note that redux's 'compose' function is just being used as a general utility to make
    // the hierarchy of HOC constructor calls clearer here; it has nothing to do with redux's
    // ability to compose reducers.
    const WrappedGui = compose(
        // CodKid: lessonConfig puts the project of the open lesson into the editor's storage
        component => AppStateHOC(component, false, lessonConfig),
        editorBridgeHOC, // CodKid: lets the lesson screen around the editor reach its VM
        HashParserHOC
    )(GUI);

    // TODO a hack for testing the backpack, allow backpack host to be set by url param
    const backpackHostMatches = window.location.href.match(/[?&]backpack_host=([^&]*)&?/);
    const backpackHost = backpackHostMatches ? backpackHostMatches[1] : null;

    const scratchDesktopMatches = window.location.href.match(/[?&]isScratchDesktop=([^&]+)/);
    let simulateScratchDesktop;
    if (scratchDesktopMatches) {
        try {
            // parse 'true' into `true`, 'false' into `false`, etc.
            simulateScratchDesktop = JSON.parse(scratchDesktopMatches[1]);
        } catch {
            // it's not JSON so just use the string
            // note that a typo like "falsy" will be treated as true
            simulateScratchDesktop = scratchDesktopMatches[1];
        }
    }

    if (process.env.NODE_ENV === 'production' && typeof window === 'object') {
        // Warn before navigating away
        window.onbeforeunload = () => true;
    }

    // CodKid: like ReactDOM.render, but shows the student login first (S-01)
    renderAfterLogin(
        // important: this is checking whether `simulateScratchDesktop` is truthy, not just defined!
        simulateScratchDesktop ?
            <WrappedGui
                canEditTitle
                platform={PLATFORM.DESKTOP}
                showTelemetryModal
                canSave={false}
                onTelemetryModalCancel={handleTelemetryModalCancel}
                onTelemetryModalOptIn={handleTelemetryModalOptIn}
                onTelemetryModalOptOut={handleTelemetryModalOptOut}
            /> :
            <WrappedGui
                canEditTitle
                backpackVisible={!isProduct()} // CodKid: no backpack for students
                showComingSoon
                backpackHost={backpackHost}
                canSave={false}
                onClickLogo={onClickLogo}
            />,
        appTarget);
};
