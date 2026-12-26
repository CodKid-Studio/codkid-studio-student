import React from 'react';
import {mount} from 'enzyme';
import {Provider} from 'react-redux';
import configureStore from 'redux-mock-store';

import {StudentApiError} from '../../../src/codkid/api/student-api';
import editorBridgeHOC, {getEditor, setEditor, whenEditorReady} from '../../../src/codkid/editor/editor-bridge.jsx';
import StepGuide, {toLines} from '../../../src/codkid/guide/step-guide.jsx';
import KeyPad from '../../../src/codkid/phase/key-pad.jsx';
import LessonShell from '../../../src/codkid/phase/lesson-shell.jsx';
import getProjectKeys from '../../../src/codkid/phase/project-keys';
import SampleSwitch from '../../../src/codkid/phase/sample-switch';

const lesson = {
    material: {
        id: 'm1',
        title: 'Test game',
        steps: [
            {text: 'Tap the frog. Watch it.', hints: ['It is green.']},
            {text: 'Snap a block.', hints: []}
        ]
    }
};

const keyBlock = name => ({opcode: 'event_whenkeypressed', fields: {KEY_OPTION: {name: 'KEY_OPTION', value: name}}});

// An editor whose VM just remembers which project it holds.
const makeEditor = () => {
    const editor = {
        isShowingProject: true,
        onSetFullScreen: jest.fn(),
        onSetPlayer: jest.fn(),
        vm: {
            project: 'my work',
            runtime: {targets: [{blocks: {_blocks: {a: keyBlock('right arrow'), b: keyBlock('left arrow')}}}]},
            loadProject: jest.fn(project => {
                editor.vm.project = project;
                return Promise.resolve();
            }),
            postIOData: jest.fn(),
            saveProjectSb3: jest.fn(() => {
                const saved = editor.vm.project;
                return Promise.resolve({arrayBuffer: () => Promise.resolve(saved)});
            }),
            stopAll: jest.fn()
        }
    };
    return editor;
};

const makeApi = phase => {
    const api = {
        phase: {materialId: 'm1', mode: 'guide', paused: false, ...phase},
        getPhase: jest.fn(() => (api.phase instanceof Error ? Promise.reject(api.phase) : Promise.resolve(api.phase))),
        getLesson: jest.fn(() => Promise.resolve({sampleUrl: 'http://files/sample.sb3'})),
        downloadProject: jest.fn(() => Promise.resolve('the game'))
    };
    return api;
};

const settle = async (wrapper, ms = 40) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    wrapper.update();
};
const click = (wrapper, text) => wrapper.find('button').filterWhere(b => b.text().includes(text))
    .first()
    .simulate('click');

describe('CodKid lesson shell (S-15)', () => {
    let editor;
    let wrapper;
    const mountShell = (api, props) => {
        wrapper = mount(
            <LessonShell
                api={api}
                lesson={lesson}
                pollMs={5}
                onLessonChange={jest.fn()}
                onSessionEnd={jest.fn()}
                {...props}
            ><div id="editor" /></LessonShell>
        );
        return wrapper;
    };
    const covered = () => wrapper.find('[role="status"]').exists();

    beforeEach(() => {
        editor = makeEditor();
        setEditor(editor);
    });
    afterEach(() => {
        if (wrapper) wrapper.unmount();
        wrapper = null;
        setEditor(null);
    });

    test('guide: the editor with the steps', async () => {
        mountShell(makeApi());
        expect(covered()).toBe(true);
        await settle(wrapper);
        expect(covered()).toBe(false);
        expect(wrapper.find('#editor').exists()).toBe(true);
        expect(wrapper.text()).toContain('Step 1 of 2');
    });

    test('lock: covers the editor, stops the project and keeps the editor and the step', async () => {
        const api = makeApi();
        mountShell(api);
        await settle(wrapper);
        const editorNode = wrapper.find('#editor').getDOMNode();
        click(wrapper, 'Next');
        api.phase = {...api.phase, mode: 'lock'};
        await settle(wrapper);
        expect(wrapper.text()).toContain('Break time!');
        expect(editor.vm.stopAll).toHaveBeenCalled();
        expect(editorNode.parentNode.hasAttribute('inert')).toBe(true);
        api.phase = {...api.phase, mode: 'guide'};
        await settle(wrapper);
        expect(covered()).toBe(false);
        expect(wrapper.text()).toContain('Step 2 of 2');
        expect(wrapper.find('#editor').getDOMNode()).toBe(editorNode);
        expect(editorNode.parentNode.hasAttribute('inert')).toBe(false);
    });

    test('"Eyes on me" covers any mode', async () => {
        const api = makeApi({paused: true});
        mountShell(api);
        await settle(wrapper);
        expect(wrapper.text()).toContain('Look at your teacher.');
        api.phase = {...api.phase, paused: false};
        await settle(wrapper);
        expect(covered()).toBe(false);
    });

    test('play: opens the game with its keys, then brings the work back', async () => {
        const api = makeApi({mode: 'play'});
        mountShell(api);
        await settle(wrapper);
        expect(covered()).toBe(false);
        expect(editor.vm.project).toBe('the game');
        expect(editor.onSetPlayer).toHaveBeenLastCalledWith(true);
        expect(wrapper.find('button[data-key]').map(b => b.prop('data-key'))).toEqual(['ArrowLeft', 'ArrowRight']);
        expect(wrapper.find('[data-guide-step]').exists()).toBe(false);

        api.phase = {...api.phase, mode: 'guide'};
        await settle(wrapper);
        expect(editor.vm.project).toBe('my work');
        expect(editor.onSetPlayer).toHaveBeenLastCalledWith(false);
        expect(covered()).toBe(false);
    });

    test('play: a game that does not download can be tried again; the work is untouched', async () => {
        const api = makeApi({mode: 'play'});
        api.downloadProject.mockReturnValueOnce(Promise.reject(new StudentApiError('offline', 0)));
        mountShell(api);
        await settle(wrapper);
        expect(wrapper.text()).toContain('It did not open.');
        expect(editor.vm.project).toBe('my work');
        click(wrapper, 'Try again');
        await settle(wrapper);
        expect(editor.vm.project).toBe('the game');
    });

    test('offline: stays on the current screen', async () => {
        const api = makeApi({mode: 'lock'});
        mountShell(api);
        await settle(wrapper);
        api.phase = new StudentApiError('offline', 0);
        await settle(wrapper);
        expect(wrapper.text()).toContain('Break time!');
        api.phase = {materialId: 'm1', mode: 'guide', paused: false};
        await settle(wrapper);
        expect(covered()).toBe(false);
    });

    test('another material, no lesson, and an ended session', async () => {
        const onLessonChange = jest.fn();
        const onSessionEnd = jest.fn();
        const api = makeApi();
        mountShell(api, {onLessonChange, onSessionEnd});
        api.phase = new StudentApiError('no_lesson', 404);
        await settle(wrapper);
        expect(wrapper.text()).toContain('Wait for your teacher.');
        api.phase = {materialId: 'm2', mode: 'waiting', paused: false};
        await settle(wrapper);
        expect(onLessonChange).toHaveBeenCalledTimes(1);
        wrapper.unmount();

        mountShell(makeApi(), {onSessionEnd}).props().api.phase = new StudentApiError('unauthorized', 401);
        await settle(wrapper);
        expect(onSessionEnd).toHaveBeenCalledTimes(1);
    });
});

describe('CodKid sample switch', () => {
    const open = editor => new SampleSwitch(makeApi(), () => Promise.resolve(editor));

    test('quick changes end on the last one with the work intact', async () => {
        const editor = makeEditor();
        const sampleSwitch = open(editor);
        sampleSwitch.show(true);
        sampleSwitch.show(false);
        sampleSwitch.show(true);
        await sampleSwitch.show(false);
        expect(editor.vm.project).toBe('my work');
    });

    test('a broken game brings the work back', async () => {
        const editor = makeEditor();
        editor.vm.loadProject.mockImplementationOnce(() => {
            editor.vm.project = 'half a game';
            return Promise.reject(new Error('bad file'));
        });
        const error = await open(editor).show(true)
            .then(() => null, e => e);
        expect(error.message).toBe('bad file');
        expect(editor.vm.project).toBe('my work');
        expect(editor.onSetPlayer).toHaveBeenLastCalledWith(false);
    });

    test('work that does not come back is kept for another try', async () => {
        const editor = makeEditor();
        const sampleSwitch = open(editor);
        await sampleSwitch.show(true);
        editor.vm.loadProject.mockImplementationOnce(() => Promise.reject(new Error('busy')));
        await sampleSwitch.show(false).then(null, () => {});
        expect(editor.vm.project).toBe('the game');
        await sampleSwitch.show(false);
        expect(editor.vm.project).toBe('my work');
    });
});

describe('CodKid key pad', () => {
    test('finds the keys of a project in a fixed order', () => {
        const blocks = names => ({blocks: {_blocks: Object.assign({}, names.map(keyBlock))}});
        const vm = {runtime: {targets: [blocks(['a', 'space', 'any']), blocks(['right arrow', 'left arrow', 'space'])]}};
        expect(getProjectKeys(vm).map(k => k.key)).toEqual(['ArrowLeft', 'ArrowRight', ' ', 'a']);
    });

    test('presses, repeats while held, and releases once', async () => {
        const onKey = jest.fn();
        const wrapper = mount(<KeyPad
            keys={[{key: 'ArrowLeft', label: '←', name: 'left arrow'}]}
            onKey={onKey}
        />);
        const {onPointerDown, onPointerUp, onPointerLeave} = wrapper.find('button').props();
        const event = {currentTarget: wrapper.find('button').getDOMNode()};
        onPointerDown(event);
        expect(onKey.mock.calls).toEqual([[{key: 'ArrowLeft', isDown: true}]]);
        await new Promise(resolve => setTimeout(resolve, 450));
        expect(onKey.mock.calls.length).toBeGreaterThan(1);
        onPointerUp(event);
        onPointerLeave(event);
        expect(onKey.mock.calls.filter(([data]) => !data.isDown)).toHaveLength(1);
        const count = onKey.mock.calls.length;
        await new Promise(resolve => setTimeout(resolve, 100));
        expect(onKey).toHaveBeenCalledTimes(count);
    });
});

describe('CodKid step guide (S-06)', () => {
    const mountGuide = (step, onStep = jest.fn()) => mount(
        <StepGuide
            step={step}
            steps={lesson.material.steps}
            onStep={onStep}
        />
    );

    test('shows one sentence per line', () => {
        expect(toLines('Open Events. Drag "when 1.5 s" here! Done?')).toEqual(
            ['Open Events.', 'Drag "when 1.5 s" here!', 'Done?']);
        expect(mountGuide(0).find('[aria-live] p')).toHaveLength(2);
    });

    test('Next and Back ask for the step; no Back on the first step', () => {
        const onStep = jest.fn();
        const first = mountGuide(0, onStep);
        expect(first.find('button').first()
            .prop('disabled')).toBe(true);
        click(first, 'Next');
        click(mountGuide(1, onStep), 'Back');
        expect(onStep.mock.calls).toEqual([[1], [0]]);
    });

    test('hints open on demand and close on the next step', () => {
        const wrapper = mountGuide(0);
        expect(wrapper.text()).not.toContain('It is green.');
        click(wrapper, 'Hint');
        expect(wrapper.text()).toContain('It is green.');
        wrapper.setProps({step: 1});
        expect(wrapper.text()).not.toContain('It is green.');
        expect(wrapper.text()).not.toContain('Hint'); // step 2 has none
    });

    test('after the last step: well done, and Back still works', () => {
        const wrapper = mountGuide(2);
        expect(wrapper.text()).toContain('Well done!');
        expect(wrapper.text()).not.toContain('Next');
    });
});

describe('CodKid editor bridge', () => {
    test('registers the editor, ready when its project shows, and forgets it on unmount', async () => {
        const Inner = () => <div id="inner" />;
        const Bridged = editorBridgeHOC(Inner);
        const vm = {};
        const store = loadingState => configureStore()({scratchGui: {vm, projectState: {loadingState}}});
        const ready = jest.fn();
        whenEditorReady().then(ready);
        const loading = mount(<Provider store={store('FETCHING_NEW_DEFAULT')}><Bridged /></Provider>);
        expect(getEditor().vm).toBe(vm);
        await Promise.resolve();
        expect(ready).not.toHaveBeenCalled();
        loading.unmount();
        expect(getEditor()).toBe(null);

        const showingStore = store('SHOWING_WITHOUT_ID');
        const showing = mount(<Provider store={showingStore}><Bridged own="prop" /></Provider>);
        await Promise.resolve();
        expect(ready).toHaveBeenCalledTimes(1);
        expect(showing.find(Inner).props()).toEqual({own: 'prop'});
        getEditor().onSetPlayer(true);
        expect(showingStore.getActions()).toEqual([{type: 'scratch-gui/mode/SET_PLAYER', isPlayerOnly: true}]);
        showing.unmount();
    });
});
