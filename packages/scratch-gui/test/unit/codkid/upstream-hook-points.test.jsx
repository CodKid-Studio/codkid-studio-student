/**
 * Guards for the CodKid hook points inside upstream containers.
 *
 * The CodKid modules (block visibility, teacher blocks) have their own unit tests, but nothing
 * checked that the upstream containers actually call them: containers/blocks.jsx (toolbox refresh
 * on a config change, Variables / My Blocks filter, teacher block definitions to the VM, clean-up on
 * unmount) and containers/extension-library.jsx (the filtered list). A merge from upstream that
 * drops one of these hooks would pass every other test. These tests mount the real containers.
 *
 * scratch-blocks needs a rendered SVG, which jsdom cannot provide, so lib/blocks is replaced by a
 * fake that returns a fake workspace. Everything CodKid-specific runs for real.
 */
import EventEmitter from 'events';
import React from 'react';
import {mount} from 'enzyme';
import {Provider} from 'react-redux';
import configureStore from 'redux-mock-store';

import {setBlockVisibility} from '../../../src/codkid/block-visibility/config-store';
import {setTeacherBlockDefinitions} from '../../../src/codkid/teacher-blocks/definition-store';
import sampleA from '../../../src/codkid/block-visibility/samples/lesson-a-motion-basics.json';

jest.mock('../../../src/lib/blocks', () => {
    // A prototype method, like the real WorkspaceSvg, so the filter's install / uninstall is visible.
    const workspaceProto = {
        getToolboxCategoryCallback (key) {
            return this.categoryCallbacks[key];
        }
    };
    const makeWorkspace = () => {
        const flyoutWorkspace = {
            addChangeListener: () => {},
            registerButtonCallback: () => {}
        };
        const workspace = Object.create(workspaceProto);
        Object.assign(workspace, {
            categoryCallbacks: {},
            addChangeListener: () => {},
            dispose: jest.fn(),
            getFlyout: () => ({getWorkspace: () => flyoutWorkspace}),
            setToolboxRefreshEnabled: () => {},
            translate: () => {},
            zoom: () => {}
        });
        return workspace;
    };
    const fakeScratchBlocks = {
        FieldColourSlider: {},
        Procedures: {},
        ScratchMsgs: {setLocale: () => {}},
        Variables: {},
        hideChaff: () => {},
        inject: jest.fn(() => {
            fakeScratchBlocks.lastWorkspace = makeWorkspace();
            return fakeScratchBlocks.lastWorkspace;
        }),
        lastWorkspace: null
    };
    return () => fakeScratchBlocks;
});

jest.mock('../../../src/components/library/library.jsx', () => {
    const LibraryStub = () => null;
    return LibraryStub;
});

// Required after jest.mock so the containers get the fakes.
const VMScratchBlocks = require('../../../src/lib/blocks');
const Blocks = require('../../../src/containers/blocks.jsx').default;
const ExtensionLibrary = require('../../../src/containers/extension-library.jsx').default;
const {IntlProvider} = require('react-intl');
const VM = require('@scratch/scratch-vm');

const UPDATE_TOOLBOX = 'scratch-gui/toolbox/UPDATE_TOOLBOX';

const categoryIds = xml => Array.from(xml.matchAll(/<category[^>]*\sid="([^"]+)"/g), match => match[1]);
const blockTypes = xml => Array.from(xml.matchAll(/<block[^>]*\stype="([^"]+)"/g), match => match[1]);

const makeTarget = (id, isStage) => ({
    id,
    isStage,
    getCostumes: () => [{name: `${id}-costume`}],
    getSounds: () => []
});

/**
 * A VM with only what containers/blocks.jsx touches (an instance of VM for the prop types, but none
 * of its constructor runs).
 * @param {object} options - `stage`: give the runtime a stage (a project is loaded).
 * @returns {object} the fake VM.
 */
const makeVM = ({stage = false} = {}) => {
    const vm = Object.create(VM.prototype);
    EventEmitter.call(vm);
    const stageTarget = stage ? makeTarget('stage', true) : null;
    vm.editingTarget = stage ? makeTarget('sprite1', false) : null;
    vm.runtime = {
        getTargetForStage: () => stageTarget,
        getBlocksXML: () => [],
        getEditingTarget: () => vm.editingTarget
    };
    vm.blockListener = () => {};
    vm.flyoutBlockListener = () => {};
    vm.monitorBlockListener = () => {};
    vm.clearFlyoutBlocks = jest.fn();
    vm.setLocale = () => Promise.resolve();
    vm.getLocale = () => 'en';
    vm.refreshWorkspace = () => {};
    vm.codkidTeacherBlocks = {setDefinitions: jest.fn(() => Promise.resolve())};
    return vm;
};

const mockStore = configureStore();
const makeStore = () => mockStore({
    locales: {isRtl: false, locale: 'en', messages: {}},
    scratchGui: {
        assetDrag: {dragging: false},
        customProcedures: {active: false},
        modals: {},
        mode: {isFullScreen: false},
        timeTravel: {year: 'NOW'},
        toolbox: {toolboxXML: '<xml></xml>'},
        workspaceMetrics: {targets: {}}
    }
});

const mountBlocks = vm => {
    const store = makeStore();
    const wrapper = mount(
        <Provider store={store}>
            <Blocks
                isVisible={false}
                stageSize="large"
                vm={vm}
            />
        </Provider>
    );
    const toolboxUpdates = () => store.getActions()
        .filter(action => action.type === UPDATE_TOOLBOX)
        .map(action => action.toolboxXML);
    return {store, toolboxUpdates, wrapper};
};

describe('CodKid hook points in containers/blocks.jsx', () => {
    let mounted;

    afterEach(() => {
        if (mounted && mounted.wrapper.length) mounted.wrapper.unmount();
        mounted = null;
        setBlockVisibility(null);
        setTeacherBlockDefinitions(null);
    });

    test('no config: mounting does not touch the toolbox', () => {
        mounted = mountBlocks(makeVM());
        expect(mounted.toolboxUpdates()).toEqual([]);
    });

    test('config set before mount, no project yet: the initial toolbox is filtered on mount', () => {
        setBlockVisibility(sampleA);
        mounted = mountBlocks(makeVM());
        const updates = mounted.toolboxUpdates();
        expect(updates).toHaveLength(1);
        expect(categoryIds(updates[0])).toEqual(['motion', 'events']);
        expect(blockTypes(updates[0])).toContain('event_whenflagclicked');
        expect(blockTypes(updates[0])).not.toContain('looks_sayforsecs');
    });

    test('config changes after mount: the toolbox is rebuilt for the editing target', () => {
        mounted = mountBlocks(makeVM({stage: true}));
        setBlockVisibility(sampleA);
        setBlockVisibility(null);
        const updates = mounted.toolboxUpdates();
        expect(updates).toHaveLength(2);
        expect(categoryIds(updates[0])).toEqual(['motion', 'events']);
        // Cleared again: every upstream category is back.
        expect(categoryIds(updates[1])).toEqual(
            expect.arrayContaining(['motion', 'looks', 'sound', 'events', 'control', 'sensing', 'operators',
                'variables', 'myBlocks'])
        );
        // Built for the sprite (not the initial-setup toolbox): its costume name is in the XML.
        expect(updates[1]).toContain('sprite1-costume');
    });

    test('a toolbox that cannot be built (broken target) is not sent', () => {
        const vm = makeVM({stage: true});
        vm.editingTarget.getCostumes = () => {
            throw new Error('broken');
        };
        mounted = mountBlocks(vm);
        setBlockVisibility(sampleA);
        expect(mounted.toolboxUpdates()).toEqual([]);
    });

    test('the Variables / My Blocks filter is installed on the workspace and removed on unmount', () => {
        mounted = mountBlocks(makeVM());
        const workspace = VMScratchBlocks().lastWorkspace;
        expect(Object.prototype.hasOwnProperty.call(workspace, 'getToolboxCategoryCallback')).toBe(true);

        const variableXml = '<xml>' +
            '<button callbackKey="MAKE_A_VARIABLE"></button>' +
            '<block type="data_setvariableto"></block>' +
            '<block type="data_changevariableby"></block>' +
            '</xml>';
        workspace.categoryCallbacks.VARIABLE = () =>
            Array.from(new DOMParser().parseFromString(variableXml, 'text/xml').documentElement.children);
        setBlockVisibility({schemaVersion: 1, categories: {variables: {hideBlocks: ['data_changevariableby']}}});
        const shown = workspace.getToolboxCategoryCallback('VARIABLE')(workspace)
            .map(element => element.getAttribute('type') || element.getAttribute('callbackKey'));
        expect(shown).toEqual(['MAKE_A_VARIABLE', 'data_setvariableto']);

        mounted.wrapper.unmount();
        expect(Object.prototype.hasOwnProperty.call(workspace, 'getToolboxCategoryCallback')).toBe(false);
        expect(workspace.dispose).toHaveBeenCalled();
    });

    test('after unmount, a config change no longer reaches the container', () => {
        mounted = mountBlocks(makeVM({stage: true}));
        mounted.wrapper.unmount();
        setBlockVisibility(sampleA);
        expect(mounted.toolboxUpdates()).toEqual([]);
    });

    test('teacher block definitions: sent on mount, on change, and not after unmount', () => {
        const before = {schemaVersion: 1, definitions: []};
        const after = {schemaVersion: 1, definitions: [{id: 'x'}]};
        setTeacherBlockDefinitions(before);
        const vm = makeVM();
        mounted = mountBlocks(vm);
        expect(vm.codkidTeacherBlocks.setDefinitions.mock.calls).toEqual([[before]]);

        setTeacherBlockDefinitions(after);
        expect(vm.codkidTeacherBlocks.setDefinitions.mock.calls).toEqual([[before], [after]]);

        mounted.wrapper.unmount();
        setTeacherBlockDefinitions(null);
        expect(vm.codkidTeacherBlocks.setDefinitions).toHaveBeenCalledTimes(2);
    });

    test('teacher blocks: a VM without the CodKid controller mounts as upstream', () => {
        const vm = makeVM();
        delete vm.codkidTeacherBlocks;
        setTeacherBlockDefinitions({schemaVersion: 1, definitions: []});
        mounted = mountBlocks(vm);
        mounted.wrapper.unmount();
        expect(vm.clearFlyoutBlocks).toHaveBeenCalled();
    });
});

describe('CodKid hook point in containers/extension-library.jsx', () => {
    afterEach(() => {
        setBlockVisibility(null);
    });

    const listedIds = () => {
        const wrapper = mount(
            <IntlProvider locale="en">
                <ExtensionLibrary vm={Object.create(VM.prototype)} />
            </IntlProvider>
        );
        const data = wrapper.find('LibraryStub').prop('data');
        wrapper.unmount();
        return data.map(item => item.extensionId);
    };

    test('no config: the library lists the upstream extensions', () => {
        const ids = listedIds();
        expect(ids).toEqual(expect.arrayContaining(['music', 'pen', 'videoSensing', 'microbit']));
    });

    test('with a config: hidden extensions are not listed', () => {
        setBlockVisibility({schemaVersion: 1, categories: {pen: {show: false}, music: {show: false}}});
        const ids = listedIds();
        expect(ids).not.toContain('pen');
        expect(ids).not.toContain('music');
        expect(ids).toContain('microbit');
    });
});
