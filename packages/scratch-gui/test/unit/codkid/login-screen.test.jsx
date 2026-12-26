import React from 'react';
import {mount} from 'enzyme';

import LoginGate from '../../../src/codkid/login/login-gate.jsx';
import sampleLoginSource from '../../../src/codkid/login/sample-login-source';
import {clearSession, getSession} from '../../../src/codkid/login/session';

// Let the source's promises settle, then re-render.
const settle = async wrapper => {
    await new Promise(resolve => setTimeout(resolve, 0));
    wrapper.update();
};

const step = wrapper => wrapper.find('[data-step]').first()
    .prop('data-step');
const tapButton = (wrapper, text) => wrapper.find('button').filterWhere(b => b.text().includes(text))
    .first()
    .simulate('click');
const tapPicture = (wrapper, id) => wrapper.find(`button[data-picture="${id}"]`).simulate('click');
const picksShown = wrapper => wrapper.find('[data-picks]').first()
    .prop('data-picks');

// Anything that would open the iPad keyboard.
const typingFields = wrapper => document.body.querySelectorAll('input, textarea, [contenteditable]').length +
    wrapper.find('input').length + wrapper.find('textarea').length;

const Editor = () => <div id="editor" />;

const mountGate = (source = sampleLoginSource, card = null) => mount(
    <LoginGate
        card={card}
        enabled
        source={source}
    >
        <Editor />
    </LoginGate>
);

const goToPictures = async (wrapper, className = 'Class 3A', name = 'Mia') => {
    await settle(wrapper);
    tapButton(wrapper, className);
    await settle(wrapper);
    tapButton(wrapper, name);
    await settle(wrapper);
};

describe('CodKid login screen (S-01)', () => {
    afterEach(clearSession);

    test('opens the editor after class → name → 3 right pictures', async () => {
        const wrapper = mountGate();
        expect(wrapper.find('#editor').exists()).toBe(false);
        await settle(wrapper);
        expect(step(wrapper)).toBe('class');
        expect(wrapper.text()).toContain('Pick your class.');
        expect(typingFields(wrapper)).toBe(0);

        tapButton(wrapper, 'Class 3A');
        await settle(wrapper);
        expect(step(wrapper)).toBe('name');
        expect(wrapper.text()).toContain('Tap your name.');
        expect(typingFields(wrapper)).toBe(0);

        tapButton(wrapper, 'Mia');
        await settle(wrapper);
        expect(step(wrapper)).toBe('pictures');
        expect(wrapper.text()).toContain('Hi, Mia!');
        expect(wrapper.find('button[data-picture]')).toHaveLength(16);
        expect(wrapper.find('button[data-picture] img')).toHaveLength(16);
        expect(wrapper.text()).toContain('0 of 3');
        expect(typingFields(wrapper)).toBe(0);

        tapPicture(wrapper, 'cat');
        tapPicture(wrapper, 'star');
        expect(picksShown(wrapper)).toBe(2);
        expect(wrapper.find('svg[data-icon="starFull"]')).toHaveLength(2);
        expect(wrapper.find('svg[data-icon="star"]')).toHaveLength(1);
        expect(wrapper.text()).toContain('2 of 3');
        tapPicture(wrapper, 'apple');
        await settle(wrapper);

        expect(wrapper.find('#editor').exists()).toBe(true);
        expect(getSession().student.firstName).toBe('Mia');

    });

    test('wrong pictures: short message, picks cleared, can try again', async () => {
        const wrapper = mountGate();
        await goToPictures(wrapper);
        ['dog', 'sun', 'car'].forEach(id => tapPicture(wrapper, id));
        await settle(wrapper);
        expect(wrapper.find('[role="alert"]').text()).toContain('Not right. Try again.');
        expect(picksShown(wrapper)).toBe(0);
        expect(wrapper.find('#editor').exists()).toBe(false);

        ['cat', 'star', 'apple'].forEach(id => tapPicture(wrapper, id));
        await settle(wrapper);
        expect(wrapper.find('#editor').exists()).toBe(true);
    });

    test('locked student: tells the child to ask the teacher', async () => {
        const wrapper = mountGate();
        await goToPictures(wrapper, 'Class 4B', 'Sam');
        ['cat', 'dog', 'fish'].forEach(id => tapPicture(wrapper, id));
        await settle(wrapper);
        expect(wrapper.find('[role="alert"]').text()).toContain('Too many tries. Ask your teacher.');
        expect(wrapper.find('#editor').exists()).toBe(false);
    });

    test('Back goes one step back on the name and picture steps', async () => {
        const wrapper = mountGate();
        await settle(wrapper);
        expect(wrapper.find('button').filterWhere(b => b.text().includes('Back'))
            .exists()).toBe(false);
        tapButton(wrapper, 'Class 3A');
        await settle(wrapper);
        tapButton(wrapper, 'Mia');
        await settle(wrapper);
        tapPicture(wrapper, 'cat');
        tapButton(wrapper, 'Back');
        expect(step(wrapper)).toBe('name');
        tapButton(wrapper, 'Back');
        expect(step(wrapper)).toBe('class');
        tapButton(wrapper, 'Class 4B');
        await settle(wrapper);
        expect(wrapper.text()).toContain('Noah');
    });

    test('Clear empties the picks', async () => {
        const wrapper = mountGate();
        await goToPictures(wrapper);
        tapPicture(wrapper, 'cat');
        tapButton(wrapper, 'Clear');
        expect(picksShown(wrapper)).toBe(0);
    });

    test('cannot connect: shows Try again, which loads again', async () => {
        const listClasses = jest.fn()
            .mockReturnValueOnce(Promise.reject(new Error('offline')))
            .mockReturnValue(Promise.resolve([{id: 'c1', name: 'Class 9Z'}]));
        const wrapper = mountGate({...sampleLoginSource, listClasses});
        await settle(wrapper);
        expect(wrapper.text()).toContain('Can\'t connect.');
        tapButton(wrapper, 'Try again');
        await settle(wrapper);
        expect(wrapper.text()).toContain('Class 9Z');
        expect(listClasses).toHaveBeenCalledTimes(2);
    });

    test('login card: goes straight to the pictures', async () => {
        const wrapper = mountGate(sampleLoginSource, {classId: 'sample-class-3a', studentId: 'sample-mia'});
        await settle(wrapper);
        expect(step(wrapper)).toBe('pictures');
        expect(wrapper.text()).toContain('Hi, Mia!');
        // Not Mia? Back shows the names, then the classes.
        tapButton(wrapper, 'Back');
        expect(wrapper.text()).toContain('Leo');
        tapButton(wrapper, 'Back');
        await settle(wrapper);
        expect(step(wrapper)).toBe('class');
        expect(wrapper.text()).toContain('Class 4B');
    });

    test('login card of a student who left the class: shows the names', async () => {
        const wrapper = mountGate(sampleLoginSource, {classId: 'sample-class-3a', studentId: 'gone'});
        await settle(wrapper);
        expect(step(wrapper)).toBe('name');
        expect(wrapper.text()).toContain('Mia');
    });

    test('says why a list did not load', async () => {
        const cases = [
            ['no_school', 'Scan your login card.'],
            ['not_found', 'Ask your teacher.'],
            ['rate_limited', 'Wait a little. Then try again.'],
            ['offline', 'Can\'t connect.']
        ];
        for (const [code, text] of cases) {
            const listClasses = () => Promise.reject(Object.assign(new Error(code), {code}));
            const wrapper = mountGate({...sampleLoginSource, listClasses});
            await settle(wrapper);
            expect(wrapper.text()).toContain(text);
            expect(wrapper.find('[role="alert"]').exists()).toBe(false);
            wrapper.unmount();
        }
    });

    test('a class without students: ask the teacher', async () => {
        const wrapper = mountGate({...sampleLoginSource, listStudents: () => Promise.resolve([])});
        await settle(wrapper);
        tapButton(wrapper, 'Class 3A');
        await settle(wrapper);
        expect(wrapper.text()).toContain('Ask your teacher.');
    });

    test('renders the editor right away when the gate is off', () => {
        const wrapper = mount(<LoginGate enabled={false}><Editor /></LoginGate>);
        expect(wrapper.find('#editor').exists()).toBe(true);
    });
});
