import React from 'react';
import {mount} from 'enzyme';

import createStudentApi, {OFFLINE, StudentApiError} from '../../../src/codkid/api/student-api';
import {getBlockVisibility} from '../../../src/codkid/block-visibility/config-store';
import sampleVisibility from '../../../src/codkid/block-visibility/samples/lesson-a-motion-basics.json';
import lessonConfig from '../../../src/codkid/lesson/lesson-config';
import LessonGate from '../../../src/codkid/lesson/lesson-gate.jsx';
import {closeLesson, getLesson, getLessonProject} from '../../../src/codkid/lesson/lesson-store';
import LoginGate from '../../../src/codkid/login/login-gate.jsx';
import {clearSession, setSession} from '../../../src/codkid/login/session';
import {getTeacherBlockDefinitions} from '../../../src/codkid/teacher-blocks/definition-store';
import sampleTeacherBlocks from '../../../src/codkid/teacher-blocks/samples/lesson-sample.json';

const makeBundle = (extra = {}) => ({
    material: {id: 'm1', title: 'Crabby\'s Click', steps: [{text: 'Tap the crab.', hints: []}]},
    teacherBlocks: sampleTeacherBlocks,
    blockVisibility: sampleVisibility,
    starterUrl: 'http://files/starter.sb3',
    latestSave: null,
    ...extra
});

const makeApi = (extra = {}) => ({
    getLesson: jest.fn(() => Promise.resolve(makeBundle())),
    getPhase: jest.fn(() => Promise.resolve({materialId: 'm1', mode: 'guide', paused: false})),
    downloadProject: jest.fn(url => Promise.resolve(`file of ${url}`)),
    ...extra
});

const fail = code => Promise.reject(new StudentApiError(code, 0));
const settle = async (wrapper, ms = 0) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    wrapper.update();
};
const mountGate = (api, props) => mount(
    <LessonGate
        api={api}
        pollMs={5}
        {...props}
    ><div id="editor" /></LessonGate>
);
const hasEditor = wrapper => wrapper.find('#editor').exists();

describe('CodKid lesson (S-02, S-03)', () => {
    afterEach(() => {
        closeLesson();
        clearSession();
    });

    test('opens the starter with the block palette and the teacher blocks', async () => {
        const api = makeApi();
        const wrapper = mountGate(api);
        expect(wrapper.text()).toContain('Opening your lesson…');
        expect(hasEditor(wrapper)).toBe(false);
        await settle(wrapper);
        expect(hasEditor(wrapper)).toBe(true);
        expect(getLesson().material.title).toBe('Crabby\'s Click');
        expect(getLessonProject()).toBe('file of http://files/starter.sb3');
        expect(getBlockVisibility().categories.motion.onlyBlocks.has('motion_movesteps')).toBe(true);
        expect(getTeacherBlockDefinitions()).toBe(sampleTeacherBlocks);
        wrapper.unmount();
    });

    test('opens the latest save when there is one', async () => {
        const latestSave = {url: 'http://files/save.sb3', savedAt: '2027-01-08T05:00:00Z'};
        const api = makeApi({getLesson: () => Promise.resolve(makeBundle({latestSave}))});
        const wrapper = mountGate(api);
        await settle(wrapper);
        expect(api.downloadProject.mock.calls).toEqual([['http://files/save.sb3']]);
        wrapper.unmount();
    });

    test('a save that does not download never becomes the starter', async () => {
        const latestSave = {url: 'http://files/save.sb3', savedAt: '2027-01-08T05:00:00Z'};
        const downloadProject = jest.fn()
            .mockReturnValueOnce(fail(OFFLINE))
            .mockReturnValue(Promise.resolve('my work'));
        const api = makeApi({getLesson: () => Promise.resolve(makeBundle({latestSave})), downloadProject});
        const wrapper = mountGate(api);
        await settle(wrapper);
        expect(wrapper.text()).toContain('Can\'t open the lesson.');
        expect(getLesson()).toBe(null);
        wrapper.find('button').simulate('click');
        await settle(wrapper);
        expect(hasEditor(wrapper)).toBe(true);
        expect(getLessonProject()).toBe('my work');
        wrapper.unmount();
    });

    test('waits for the teacher, then opens by itself', async () => {
        const getLesson_ = jest.fn()
            .mockReturnValueOnce(fail('no_lesson'))
            .mockReturnValue(Promise.resolve(makeBundle()));
        const wrapper = mountGate(makeApi({getLesson: getLesson_}));
        await settle(wrapper);
        expect(wrapper.text()).toContain('Wait for your teacher.');
        await settle(wrapper, 30);
        expect(hasEditor(wrapper)).toBe(true);
        expect(getLesson_).toHaveBeenCalledTimes(2);
        wrapper.unmount();
    });

    test('stops asking after unmount', async () => {
        const getLesson_ = jest.fn(() => fail('no_lesson'));
        const wrapper = mountGate(makeApi({getLesson: getLesson_}));
        await settle(wrapper);
        wrapper.unmount();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(getLesson_).toHaveBeenCalledTimes(1);
    });

    test('without an API (developers) the editor opens right away', () => {
        const wrapper = mountGate(null);
        expect(hasEditor(wrapper)).toBe(true);
        wrapper.unmount();
    });

    test('an ended session goes back to the login', async () => {
        setSession({token: 'old', expiresAt: 'x', student: {id: 's1'}});
        const source = {
            listClasses: () => Promise.resolve([{id: 'c1', name: 'Class 9Z'}]),
            listStudents: () => Promise.resolve([]),
            login: () => Promise.resolve({ok: false, code: 'locked'})
        };
        const wrapper = mount(
            <LoginGate
                enabled
                source={source}
            >
                <LessonGate
                    api={makeApi({getLesson: () => fail('unauthorized')})}
                    onSessionEnd={clearSession}
                />
            </LoginGate>
        );
        await settle(wrapper);
        await settle(wrapper);
        expect(wrapper.text()).toContain('Class 9Z');
        wrapper.unmount();
    });
});

describe('CodKid lesson API calls', () => {
    test('finds the files of a local platform from another device', async () => {
        const fetch = jest.fn(() => Promise.resolve({ok: true, status: 200, arrayBuffer: () => Promise.resolve('b')}));
        const api = createStudentApi({baseUrl: 'http://codkid-dev:3000', fetch});
        await api.downloadProject('http://127.0.0.1:54321/storage/v1/a.sb3?token=t');
        await api.downloadProject('https://files.example.com/a.sb3');
        expect(fetch.mock.calls.map(call => call[0])).toEqual([
            'http://codkid-dev:54321/storage/v1/a.sb3?token=t',
            'https://files.example.com/a.sb3'
        ]);
    });

    test('sends the token to the API, but never to the file storage', async () => {
        const fetch = jest.fn(() => Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(makeBundle()),
            arrayBuffer: () => Promise.resolve('bytes')
        }));
        const api = createStudentApi({baseUrl: 'http://api', fetch, getToken: () => 'abc'});
        await api.getLesson();
        expect(fetch).toHaveBeenLastCalledWith('http://api/student/lesson', {headers: {Authorization: 'Bearer abc'}});
        expect(await api.downloadProject('http://files/starter.sb3')).toBe('bytes');
        expect(fetch).toHaveBeenLastCalledWith('http://files/starter.sb3');
    });

    test('a file that is gone is a failed download', async () => {
        const fetch = () => Promise.resolve({ok: false, status: 400});
        const api = createStudentApi({baseUrl: 'http://api', fetch});
        const error = await api.downloadProject('http://files/old.sb3').then(() => null, e => e);
        expect(error.code).toBe(OFFLINE);
        expect(error.status).toBe(400);
    });
});

describe('CodKid lesson project in the editor storage', () => {
    // The editor always starts with project '0'.
    const loadDefault = ({storage}) => storage.scratchStorage
        .load(storage.scratchStorage.AssetType.Project, '0', storage.scratchStorage.DataFormat.JSON);

    afterEach(closeLesson);

    test('is the default project while a lesson is open', async () => {
        const wrapper = mountGate(makeApi());
        await settle(wrapper);
        const config = lessonConfig();
        config.storage.setTranslatorFunction(message => message.defaultMessage);
        expect((await loadDefault(config)).data).toBe('file of http://files/starter.sb3');
        wrapper.unmount();
    });

    test('is the upstream default project without a lesson', async () => {
        const config = lessonConfig();
        config.storage.setTranslatorFunction(message => message.defaultMessage);
        expect(JSON.parse((await loadDefault(config)).data).targets.length).toBeGreaterThan(0);
    });
});
