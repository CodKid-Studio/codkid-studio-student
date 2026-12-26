import React from 'react';
import {mount} from 'enzyme';

import {setEditor} from '../../../src/codkid/editor/editor-bridge.jsx';
import {START, isSamePicture, step} from '../../../src/codkid/minigame/grid-program';
import PaintGrid from '../../../src/codkid/minigame/paint-grid.jsx';
import LessonShell from '../../../src/codkid/phase/lesson-shell.jsx';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const run = (commands, size) => commands.reduce((state, command) => step(state, command, size), START);

describe('Paint the Grid (M-14)', () => {
    test('commands move the pen and paint', () => {
        expect(run(['draw', 'down', 'right', 'draw'], 3)).toEqual({cell: 4, painted: [0, 4]});
        // Off the grid: nothing happens. Black stays black.
        expect(run(['left', 'up', 'draw', 'draw'], 3)).toEqual({cell: 0, painted: [0]});
        expect(run(['right', 'right', 'right', 'down', 'down', 'down', 'draw'], 3)).toEqual({cell: 8, painted: [8]});
        // Sorted, also when it is painted backwards.
        expect(run(['right', 'draw', 'left', 'draw'], 5).painted).toEqual([0, 1]);
    });

    test('a picture is right only with exactly the same cells', () => {
        expect(isSamePicture([4, 0], [0, 4])).toBe(true);
        expect(isSamePicture([0], [0, 4])).toBe(false);
        expect(isSamePicture([0, 5], [0, 4])).toBe(false);
    });

    const resultOf = wrapper => wrapper.find('[data-result]').prop('data-result');
    const click = (wrapper, selector) => wrapper.find(`button${selector}`).simulate('click');

    test('be-a-computer: paint what the commands say', () => {
        const wrapper = mount(<PaintGrid
            data={{
                mode: 'be-a-computer',
                size: 3,
                problems: [
                    {commands: ['draw', 'down', 'right', 'draw'], cells: [0, 4]},
                    {commands: ['right', 'draw'], cells: [1]}
                ]
            }}
        />);
        expect(wrapper.text()).toContain('No.1 of 2');
        expect(wrapper.find('ol svg').map(icon => icon.prop('data-icon'))).toEqual(['draw', 'down', 'right', 'draw']);
        click(wrapper, '[data-cell=0]');
        click(wrapper, '[data-cell=5]');
        click(wrapper, '[data-action="check"]');
        expect(resultOf(wrapper)).toBe('wrong');
        click(wrapper, '[data-cell=5]');
        click(wrapper, '[data-cell=4]');
        expect(resultOf(wrapper)).toBe(null);
        click(wrapper, '[data-action="check"]');
        expect(resultOf(wrapper)).toBe('right');
        // The right picture stays as it is.
        click(wrapper, '[data-cell=8]');
        expect(wrapper.find('button[data-cell=8]').prop('data-painted')).toBe(false);
        wrapper.find('[data-result] button').simulate('click');
        expect(wrapper.text()).toContain('No.2 of 2');
        expect(wrapper.find('button[data-painted=true]')).toHaveLength(0);
        click(wrapper, '[data-cell=1]');
        click(wrapper, '[data-action="check"]');
        wrapper.find('[data-result] button').simulate('click');
        expect(wrapper.text()).toContain('All done!');
    });

    test('programming-battle: make a program, run it, see the score', async () => {
        const wrapper = mount(<PaintGrid
            data={{mode: 'programming-battle', size: 3, problems: [{commands: [], cells: [1]}]}}
            stepMs={1}
        />);
        const runProgram = async () => {
            click(wrapper, '[data-action="run"]');
            expect(wrapper.find('button[data-command="draw"]').prop('disabled')).toBe(true);
            await wait(150);
            wrapper.update();
        };
        expect(wrapper.find('button[data-action="run"]').prop('disabled')).toBe(true);
        click(wrapper, '[data-command="draw"]');
        await runProgram();
        expect(resultOf(wrapper)).toBe('wrong');
        click(wrapper, '[data-action="undo"]');
        click(wrapper, '[data-command="right"]');
        click(wrapper, '[data-command="draw"]');
        await runProgram();
        expect(resultOf(wrapper)).toBe('right');
        expect(wrapper.text()).toContain('2 commands, 0 seconds');
        wrapper.unmount();
    });
});

describe('CodKid lesson shell with a mini-game', () => {
    afterEach(() => setEditor(null));

    test('shows it in the warm up only, and keeps the progress while the teacher talks', async () => {
        const miniGame = {
            id: 'g1',
            type: 'paint-grid',
            data: {mode: 'be-a-computer', size: 3, problems: [{commands: ['draw'], cells: [0]}]}
        };
        const phase = {materialId: 'm1', mode: 'waiting', paused: false, phaseIndex: 0, miniGame: null};
        const api = {
            getPhase: () => Promise.resolve({...phase}),
            sendProgress: () => Promise.resolve(null)
        };
        const wrapper = mount(
            <LessonShell
                api={api}
                lesson={{material: {id: 'm1', title: 'Test game', steps: []}, phases: []}}
                pollMs={5}
                onLessonChange={jest.fn()}
                onSessionEnd={jest.fn()}
            ><div id="editor" /></LessonShell>
        );
        const change = async next => {
            Object.assign(phase, next);
            await wait(100);
            wrapper.update();
        };
        await change({});
        expect(wrapper.text()).toContain('Wait for your teacher.');
        await change({miniGame: {...miniGame, type: 'from-the-future'}});
        expect(wrapper.text()).toContain('Wait for your teacher.');
        await change({miniGame});
        expect(wrapper.text()).not.toContain('Wait for your teacher.');
        wrapper.find('button[data-cell=0]').simulate('click');
        await change({paused: true, miniGame: {...miniGame}});
        expect(wrapper.text()).toContain('Look at your teacher.');
        await change({paused: false});
        expect(wrapper.find('button[data-cell=0]').prop('data-painted')).toBe(true);
        await change({miniGame: {...miniGame, id: 'g2'}});
        expect(wrapper.find('button[data-cell=0]').prop('data-painted')).toBe(false);
        await change({mode: 'lock'});
        expect(wrapper.find('button[data-cell]')).toHaveLength(0);
        wrapper.unmount();
    });
});
