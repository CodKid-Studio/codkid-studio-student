import React from 'react';
import {mount} from 'enzyme';

import {StudentApiError} from '../../../src/codkid/api/student-api';
import {closeLesson, getLesson, getLessonProject} from '../../../src/codkid/lesson/lesson-store';
import ProjectView, {takeViewToken} from '../../../src/codkid/view/project-view.jsx';

const settle = async wrapper => {
    await new Promise(resolve => setTimeout(resolve, 5));
    wrapper.update();
};

describe('CodKid view of a student\'s work for the teacher (O-18)', () => {
    afterEach(closeLesson);

    const mountView = getProjectView => mount(
        <ProjectView
            api={{getProjectView, downloadProject: jest.fn(() => Promise.resolve('the work'))}}
        ><div id="editor" /></ProjectView>
    );

    test('opens the work without a login', async () => {
        const wrapper = mountView(() => Promise.resolve({projectUrl: 'http://files/a.sb3', title: 'Super Race'}));
        expect(wrapper.find('#editor').exists()).toBe(false);
        await settle(wrapper);
        expect(wrapper.find('#editor').exists()).toBe(true);
        expect(getLessonProject()).toBe('the work');
        expect(getLesson().material.title).toBe('View only: Super Race');
    });

    test('an old link says so', async () => {
        const wrapper = mountView(() => Promise.reject(new StudentApiError('unauthorized', 401)));
        await settle(wrapper);
        expect(wrapper.text()).toContain('This link is too old.');
        expect(wrapper.find('button')).toHaveLength(0);
    });

    test('offline: try again', async () => {
        const answers = [
            () => Promise.reject(new StudentApiError('offline', 0)),
            () => Promise.resolve({projectUrl: 'http://files/a.sb3', title: null})
        ];
        const wrapper = mountView(() => answers.shift()());
        await settle(wrapper);
        wrapper.find('button').simulate('click');
        await settle(wrapper);
        expect(wrapper.find('#editor').exists()).toBe(true);
        expect(getLesson().material.title).toBe('View only');
    });

    test('takes the token out of the address', () => {
        const makeEnv = hash => ({
            history: {replaceState: jest.fn()},
            location: {hash, pathname: '/', search: '?tenant=demo'}
        });
        const env = makeEnv('#view=ab.c-d_e');
        expect(takeViewToken(env)).toBe('ab.c-d_e');
        expect(env.history.replaceState).toHaveBeenCalledWith(null, '', '/?tenant=demo');
        ['', '#12', '#view='].forEach(hash => expect(takeViewToken(makeEnv(hash))).toBe(null));
    });
});
