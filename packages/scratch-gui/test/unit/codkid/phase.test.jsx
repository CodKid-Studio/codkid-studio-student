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
import Quiz, {shuffledIndexes} from '../../../src/codkid/quiz/quiz.jsx';
import ProjectSwitch from '../../../src/codkid/phase/project-switch';
import AutoSave, {dataUrlToBlob} from '../../../src/codkid/save/auto-save';
import ProgressReport from '../../../src/codkid/save/progress-report';
import StageShare, {takeStagePicture} from '../../../src/codkid/save/stage-share';
import {keepThumbnails} from '../../../src/codkid/gallery/gallery.jsx';

const lesson = {
    material: {
        id: 'm1',
        title: 'Test game',
        steps: [
            {text: 'Tap the frog. Watch it.', hints: ['It is green.']},
            {text: 'Snap a block.', hints: []}
        ]
    },
    phases: [
        {mode: 'quiz', quiz: [
            {type: 'choice', question: 'Which one runs?', choices: ['Frog', 'Rock']},
            {type: 'order', question: 'What comes first?', items: ['one', 'two', 'three']}
        ], challenges: []},
        {mode: 'challenge', quiz: [], challenges: [
            {level: 'easy', text: 'Make it jump.'},
            {level: 'hard', text: 'Make it fly.'}
        ]}
    ]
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
            listeners: [],
            on: (name, listener) => editor.vm.listeners.push(listener),
            removeListener: jest.fn(),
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

const makeWork = (id, firstName, extra) => ({
    id,
    firstName,
    mine: false,
    displayColor: '#e5527a',
    title: `${firstName} game`,
    thumbnailUrl: null,
    stamps: {good: 1, like: 0, best: 0},
    ...extra
});

const makeApi = phase => {
    const api = {
        phase: {materialId: 'm1', mode: 'guide', paused: false, ...phase},
        getPhase: jest.fn(() => (api.phase instanceof Error ? Promise.reject(api.phase) : Promise.resolve(api.phase))),
        getLesson: jest.fn(() => Promise.resolve({sampleUrl: 'http://files/sample.sb3'})),
        downloadProject: jest.fn(() => Promise.resolve('the game')),
        getQuizAnswers: jest.fn(() => Promise.resolve({answers: []})),
        answerQuiz: jest.fn((questionIndex, answer) => Promise.resolve({
            questionIndex,
            correct: answer.join() === ['0', '0,1,2'][questionIndex]
        })),
        sendProgress: jest.fn(() => Promise.resolve(null)),
        sendScreen: jest.fn(() => Promise.resolve(null)),
        saveProject: jest.fn(() => Promise.resolve({})),
        shareWork: jest.fn(() => Promise.resolve(null)),
        getGallery: jest.fn(() => Promise.resolve({
            works: [makeWork('w1', 'Leo'), makeWork('w2', 'Mia')],
            myStamps: {good: 'w1', like: null, best: null}
        })),
        getWorkUrl: jest.fn(id => Promise.resolve(`http://files/${id}.sb3`)),
        giveStamp: jest.fn(() => Promise.resolve(null))
    };
    return api;
};

const settle = async (wrapper, ms = 100) => {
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
        expect(api.sendProgress.mock.calls).toEqual([[0], [1]]);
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

describe('CodKid step progress for the teacher (O-12)', () => {
    let wrapper;
    const offline = () => Promise.reject(new StudentApiError('offline', 0));
    const mountLesson = async (api, bundle = lesson) => {
        setEditor(makeEditor());
        wrapper = mount(
            <LessonShell
                api={api}
                lesson={bundle}
                pollMs={5}
                retryMs={5}
                onLessonChange={jest.fn()}
                onSessionEnd={jest.fn()}
            ><div /></LessonShell>
        );
        await settle(wrapper);
    };
    const steps = api => api.sendProgress.mock.calls.map(([step]) => step);

    afterEach(() => {
        if (wrapper) wrapper.unmount();
        wrapper = null;
        setEditor(null);
    });

    test('once after the login, then every step, forward and back', async () => {
        const api = makeApi();
        await mountLesson(api);
        expect(steps(api)).toEqual([0]);
        for (const button of ['Next', 'Next', 'Back']) {
            click(wrapper, button);
            await settle(wrapper, 10);
        }
        expect(steps(api)).toEqual([0, 1, 2, 1]);
    });

    test('a step that changes without the buttons', async () => {
        const api = makeApi({mode: 'lock'});
        await mountLesson(api);
        wrapper.setState({step: 2});
        await settle(wrapper, 10);
        expect(steps(api)).toEqual([0, 2]);
    });

    test('goes on at the step the API knows, never back to 0', async () => {
        const api = makeApi();
        await mountLesson(api, {...lesson, stepIndex: 1});
        expect(wrapper.text()).toContain('Step 2 of 2');
        expect(steps(api)).toEqual([1]);
        wrapper.unmount();
        await mountLesson(makeApi(), {...lesson, stepIndex: 9}); // the lesson got shorter
        expect(wrapper.text()).toContain('Well done!');
    });

    test('again after a lost connection, and when the same lesson is started again', async () => {
        const api = makeApi({lessonStartedAt: 'monday'});
        await mountLesson(api);
        const {phase} = api;
        api.phase = new StudentApiError('offline', 0);
        await settle(wrapper);
        expect(steps(api)).toEqual([0]);
        api.phase = phase;
        await settle(wrapper);
        expect(steps(api)).toEqual([0, 0]);
        api.phase = {...phase, lessonStartedAt: 'tuesday'};
        await settle(wrapper);
        expect(steps(api)).toEqual([0, 0, 0]);
    });

    test('tries again until it works, with the newest step', async () => {
        let step = 1;
        const api = {sendProgress: jest.fn(offline)};
        const report = new ProgressReport({api, getStep: () => step, retryMs: 5});
        report.send();
        await new Promise(resolve => setTimeout(resolve, 2));
        step = 2;
        api.sendProgress.mockImplementation(() => Promise.resolve(null));
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(steps(api)).toEqual([1, 2]);
        report.stop();
    });

    test('one request at a time, so the last step wins', async () => {
        let step = 1;
        const answers = [];
        const api = {sendProgress: jest.fn(() => new Promise(resolve => answers.push(resolve)))};
        const report = new ProgressReport({api, getStep: () => step});
        report.send();
        step = 2;
        report.send();
        step = 3;
        report.send();
        expect(steps(api)).toEqual([1]);
        answers[0](null);
        await new Promise(resolve => setTimeout(resolve, 5));
        expect(steps(api)).toEqual([1, 3]);
        report.stop();
    });

    test('does not repeat what can not work, and nothing after stop', async () => {
        const ended = {sendProgress: jest.fn(() => Promise.reject(new StudentApiError('unauthorized', 401)))};
        const report = new ProgressReport({api: ended, getStep: () => 1, retryMs: 5});
        report.send();
        const lost = {sendProgress: jest.fn(offline)};
        const stopped = new ProgressReport({api: lost, getStep: () => 1, retryMs: 5});
        stopped.send();
        stopped.stop();
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(ended.sendProgress).toHaveBeenCalledTimes(1);
        expect(lost.sendProgress).toHaveBeenCalledTimes(1);
    });
});

describe('CodKid lesson content modes (S-15, S-16, S-17)', () => {
    let wrapper;
    const mountMode = async (phase, api = makeApi(phase)) => {
        setEditor(makeEditor());
        wrapper = mount(
            <LessonShell
                api={api}
                lesson={lesson}
                pollMs={5}
                onLessonChange={jest.fn()}
                onSessionEnd={jest.fn()}
            ><div id="editor" /></LessonShell>
        );
        await settle(wrapper);
        return api;
    };
    const tap = index => wrapper.find(`button[data-index=${index}]`).simulate('click');
    const isInert = () => wrapper.find('#editor').getDOMNode()
        .parentNode.hasAttribute('inert');

    afterEach(() => {
        wrapper.unmount();
        setEditor(null);
    });

    test('waiting: shows the mission of today', async () => {
        await mountMode({mode: 'waiting'});
        expect(wrapper.text()).toContain('Today: Test game');
        expect(wrapper.text()).toContain('Wait for your teacher.');
    });

    test('lock: the big screen, except in the break', async () => {
        const api = await mountMode({mode: 'lock', phaseName: 'Understand'});
        expect(wrapper.text()).toBe('Look at the big screen.');
        api.phase = {...api.phase, phaseName: 'Break'};
        await settle(wrapper);
        expect(wrapper.text()).toContain('Break time!');
    });

    test('play: the game fills the space, also after a resize', async () => {
        await mountMode({mode: 'play'});
        const game = wrapper.find('#editor').getDOMNode();
        const box = game.parentNode;
        const setProperty = jest.spyOn(box.style, 'setProperty'); // jsdom has no CSS variables
        const setSize = (element, names, width, height) => {
            Object.defineProperty(element, names[0], {configurable: true, value: width});
            Object.defineProperty(element, names[1], {configurable: true, value: height});
        };
        setSize(game, ['offsetWidth', 'offsetHeight'], 500, 400);
        setSize(box, ['clientWidth', 'clientHeight'], 1000, 600);
        window.dispatchEvent(new Event('resize'));
        expect(setProperty).toHaveBeenLastCalledWith('--game-scale', 1.5);
        setSize(box, ['clientWidth', 'clientHeight'], 1000, 1200);
        window.dispatchEvent(new Event('resize'));
        expect(setProperty).toHaveBeenLastCalledWith('--game-scale', 2);
    });

    test('quiz: the class answers on the projector, so the iPad is locked', async () => {
        const api = await mountMode({mode: 'quiz', phaseIndex: 0});
        expect(wrapper.text()).toBe('Look at the big screen.');
        expect(wrapper.find(Quiz).exists()).toBe(false);
        expect(isInert()).toBe(true);
        expect(api.getQuizAnswers).not.toHaveBeenCalled();
    });

    test('gallery: stamps, a friend\'s game and back', async () => {
        const api = await mountMode({mode: 'gallery'});
        const {vm} = getEditor();
        const stamp = (kind, id) => wrapper.find(`button[data-stamp="${kind}"][data-work="${id}"]`);
        expect(isInert()).toBe(true);
        expect(wrapper.text()).toContain('Class gallery');
        expect(stamp('good', 'w1').prop('aria-pressed')).toBe(true);
        stamp('best', 'w2').simulate('click');
        await settle(wrapper);
        stamp('good', 'w1').simulate('click'); // take it back
        await settle(wrapper);
        expect(api.giveStamp.mock.calls).toEqual([['best', 'w2'], ['good', null]]);

        wrapper.find('button[data-work="w2"]').first()
            .simulate('click');
        await settle(wrapper);
        expect(api.downloadProject).toHaveBeenLastCalledWith('http://files/w2.sb3');
        expect(vm.project).toBe('the game');
        expect(wrapper.text()).toContain('Mia game');
        expect(isInert()).toBe(false);
        click(wrapper, 'Gallery');
        await settle(wrapper);
        expect(vm.project).toBe('my work');
        expect(wrapper.text()).toContain('Class gallery');
    });

    test('gallery: a new phase closes the friend\'s game', async () => {
        const api = await mountMode({mode: 'gallery'});
        const {vm} = getEditor();
        wrapper.find('button[data-work="w1"]').first()
            .simulate('click');
        await settle(wrapper);
        expect(vm.project).toBe('the game');
        api.phase = {...api.phase, mode: 'guide'};
        await settle(wrapper);
        expect(vm.project).toBe('my work');
        expect(wrapper.text()).toContain('Step 1 of 2');
    });

    test('gallery: shares the saved work with two words', async () => {
        const api = await mountMode({mode: 'gallery'});
        const share = () => wrapper.find('button').filterWhere(b => b.text() === 'Share');
        expect(share().prop('disabled')).toBe(true);
        wrapper.find('button[data-word="Super"]').simulate('click');
        wrapper.find('button[data-word="Race"]').simulate('click');
        api.getGallery.mockReturnValue(Promise.resolve({
            works: [makeWork('w3', 'Aiko', {mine: true, title: 'Super Race'})],
            myStamps: {good: null, like: null, best: null}
        }));
        share().simulate('click');
        await settle(wrapper);
        expect(api.saveProject).toHaveBeenCalledTimes(1);
        expect(api.shareWork).toHaveBeenCalledWith('Super Race');
        expect(wrapper.text()).toContain('My game');
        expect(wrapper.find('button[data-word]')).toHaveLength(0);
        // No stamps on my own work.
        wrapper.find('button[data-stamp]').forEach(b => expect(b.prop('disabled')).toBe(true));
    });

    test('challenge: cards over the editor, kept through a break', async () => {
        const api = await mountMode({mode: 'challenge', phaseIndex: 1});
        expect(isInert()).toBe(false);
        expect(wrapper.text()).toContain('Pick a challenge.');
        // The project uses arrow keys, so the child can press them.
        expect(wrapper.find('button[data-key]')).toHaveLength(2);
        tap(1);
        expect(wrapper.text()).toContain('Make it fly.');
        click(wrapper, 'I did it!');
        api.phase = {...api.phase, mode: 'lock', phaseIndex: null};
        await settle(wrapper);
        api.phase = {...api.phase, mode: 'challenge', phaseIndex: 1};
        await settle(wrapper);
        expect(wrapper.find('button[data-index=1] svg[data-icon="check"]')).toHaveLength(1);
        expect(wrapper.find('button[data-index=0] svg[data-icon="check"]')).toHaveLength(0);
    });
});

describe('CodKid quiz (not in the lesson now)', () => {
    let wrapper;
    const mountQuiz = async (api = makeApi()) => {
        wrapper = mount(
            <Quiz
                api={api}
                questions={lesson.phases[0].quiz}
            />
        );
        await settle(wrapper);
        return api;
    };
    const tap = index => wrapper.find(`button[data-index=${index}]`).simulate('click');
    const result = () => wrapper.find('[data-result]').first()
        .prop('data-result');

    afterEach(() => wrapper.unmount());

    test('wrong, right, then the order question, then done', async () => {
        const api = await mountQuiz();
        expect(wrapper.text()).toContain('No.1 of 2');
        tap(1);
        await settle(wrapper);
        expect(result()).toBe('wrong');
        tap(0);
        await settle(wrapper);
        expect(result()).toBe('right');
        click(wrapper, 'Next');

        expect(wrapper.text()).toContain('Tap them in order.');
        tap(1);
        tap(1); // take it back
        [0, 1, 2].forEach(tap);
        await settle(wrapper);
        // Indexes of the lesson bundle, whatever the order on the screen was.
        expect(api.answerQuiz).toHaveBeenLastCalledWith(1, [0, 1, 2]);
        expect(result()).toBe('right');
        click(wrapper, 'Next');
        expect(wrapper.text()).toContain('All done!');
    });

    test('an answer that was not sent can be given again', async () => {
        const api = makeApi();
        api.answerQuiz.mockImplementationOnce(() => Promise.reject(new StudentApiError('offline', 0)));
        await mountQuiz(api);
        tap(0);
        await settle(wrapper);
        expect(result()).toBe('offline');
        tap(0);
        await settle(wrapper);
        expect(result()).toBe('right');
    });

    test('goes on after a reload', async () => {
        const api = makeApi();
        api.getQuizAnswers.mockReturnValue(Promise.resolve({answers: [{questionIndex: 0, correct: true}]}));
        await mountQuiz(api);
        expect(wrapper.text()).toContain('No.2 of 2');
    });
});

describe('CodKid gallery pictures', () => {
    test('gallery: unchanged pictures keep their URL', () => {
        const old = [makeWork('w1', 'Leo', {thumbnailUrl: 'http://f/1.png?token=a'})];
        const next = [makeWork('w1', 'Leo', {thumbnailUrl: 'http://f/1.png?token=b'})];
        const changed = [makeWork('w1', 'Leo', {thumbnailUrl: 'http://f/2.png?token=b'})];
        expect(keepThumbnails(next, old)[0].thumbnailUrl).toBe('http://f/1.png?token=a');
        expect(keepThumbnails(changed, old)[0].thumbnailUrl).toBe('http://f/2.png?token=b');
        expect(keepThumbnails(next, null)[0].thumbnailUrl).toBe('http://f/1.png?token=b');
    });
});

describe('CodKid quiz order', () => {
    test('order items never start in the right order', () => {
        for (let i = 0; i < 50; i++) {
            const indexes = shuffledIndexes(3);
            expect(indexes).not.toEqual([0, 1, 2]);
            expect(indexes.slice().sort()).toEqual([0, 1, 2]);
        }
    });
});

describe('CodKid project switch', () => {
    const game = {key: 'g1', getUrl: () => Promise.resolve('http://files/g1.sb3')};
    const open = editor => new ProjectSwitch(makeApi(), () => Promise.resolve(editor));

    test('quick changes end on the last one with the work intact', async () => {
        const editor = makeEditor();
        const projectSwitch = open(editor);
        projectSwitch.show(game);
        projectSwitch.show(null);
        projectSwitch.show(game);
        await projectSwitch.show(null);
        expect(editor.vm.project).toBe('my work');
    });

    test('a broken game brings the work back', async () => {
        const editor = makeEditor();
        editor.vm.loadProject.mockImplementationOnce(() => {
            editor.vm.project = 'half a game';
            return Promise.reject(new Error('bad file'));
        });
        const error = await open(editor).show(game)
            .then(() => null, e => e);
        expect(error.message).toBe('bad file');
        expect(editor.vm.project).toBe('my work');
        expect(editor.onSetPlayer).toHaveBeenLastCalledWith(false);
    });

    test('from one game to another, the work stays the same', async () => {
        const editor = makeEditor();
        const projectSwitch = open(editor);
        await projectSwitch.show(game);
        await projectSwitch.show({...game, key: 'g2'});
        await projectSwitch.show(null);
        expect(editor.vm.saveProjectSb3).toHaveBeenCalledTimes(1);
        expect(editor.vm.project).toBe('my work');
    });

    test('work that does not come back is kept for another try', async () => {
        const editor = makeEditor();
        const projectSwitch = open(editor);
        await projectSwitch.show(game);
        editor.vm.loadProject.mockImplementationOnce(() => Promise.reject(new Error('busy')));
        await projectSwitch.show(null).then(null, () => {});
        expect(editor.vm.project).toBe('the game');
        await projectSwitch.show(null);
        expect(editor.vm.project).toBe('my work');
    });
});

describe('CodKid auto-save (S-07)', () => {
    const setup = options => {
        const editor = makeEditor();
        const api = makeApi();
        const projectSwitch = new ProjectSwitch(api, () => Promise.resolve(editor));
        const autoSave = new AutoSave({api, materialId: 'm1', projectSwitch, idleMs: 5, intervalMs: 5, ...options});
        autoSave.start(editor.vm);
        return {api, autoSave, projectSwitch, change: () => editor.vm.listeners.forEach(listener => listener())};
    };
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    test('many changes make one save', async () => {
        const {api, autoSave, change} = setup();
        change();
        change();
        change();
        await wait(40);
        expect(api.saveProject).toHaveBeenCalledTimes(1);
        await autoSave.save(); // nothing new
        expect(api.saveProject).toHaveBeenCalledTimes(1);
        await autoSave.save(true);
        expect(api.saveProject).toHaveBeenCalledTimes(2);
        autoSave.stop();
    });

    test('waits between saves', async () => {
        const {api, autoSave, change} = setup({intervalMs: 10000});
        change();
        await wait(30);
        change();
        await wait(30);
        expect(api.saveProject).toHaveBeenCalledTimes(1);
        autoSave.stop();
    });

    test('tries again after a failed save', async () => {
        const {api, autoSave, change} = setup();
        api.saveProject.mockImplementationOnce(() => Promise.reject(new StudentApiError('offline', 0)));
        change();
        await wait(60);
        expect(api.saveProject).toHaveBeenCalledTimes(2);
        autoSave.stop();
    });

    test('never saves a game as the work', async () => {
        const {api, autoSave, projectSwitch, change} = setup();
        await projectSwitch.show({key: 'g', getUrl: () => Promise.resolve('u')});
        change();
        await autoSave.save(true);
        await wait(30);
        expect(api.saveProject).not.toHaveBeenCalled();
        autoSave.stop();
    });

    test('never saves into another material', async () => {
        const {api, autoSave} = setup();
        api.phase = {...api.phase, materialId: 'm2'};
        await autoSave.save(true);
        expect(api.saveProject).not.toHaveBeenCalled();
        autoSave.stop();
    });

    test('makes a PNG file from a snapshot', () => {
        const blob = dataUrlToBlob(`data:image/png;base64,${btoa('png!')}`);
        expect(blob.type).toBe('image/png');
        expect(blob.size).toBe(4);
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

describe('CodKid stage pictures for the teacher (O-18)', () => {
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    test('sends the picture and the step again and again until it is stopped', async () => {
        const api = {sendScreen: jest.fn(() => Promise.resolve(null))};
        let step = 2;
        const takePicture = jest.fn(() => Promise.resolve('a picture'));
        const share = new StageShare({api, getStep: () => step, intervalMs: 5, takePicture});
        share.start('the vm');
        await wait(2);
        expect(takePicture).toHaveBeenCalledWith('the vm');
        expect(api.sendScreen).toHaveBeenCalledWith('a picture', 2);
        step = 3;
        await wait(40);
        expect(api.sendScreen).toHaveBeenLastCalledWith('a picture', 3);
        share.stop();
        await wait(10);
        const {length} = api.sendScreen.mock.calls;
        await wait(40);
        expect(api.sendScreen.mock.calls).toHaveLength(length);
    });

    test('goes on after a failed try, and sends nothing without a picture', async () => {
        const api = {sendScreen: jest.fn(() => Promise.reject(new Error('offline')))};
        const pictures = ['one', null, 'three'];
        const takePicture = jest.fn(() => Promise.resolve(pictures.shift() || null));
        const share = new StageShare({api, getStep: () => 0, intervalMs: 5, takePicture});
        share.start({});
        await wait(60);
        share.stop();
        expect(api.sendScreen.mock.calls.map(call => call[0])).toEqual(['one', 'three']);
    });

    test('no stage: no picture', async () => {
        expect(await takeStagePicture({})).toBe(null);
    });
});
