import {getBlockVisibility, normalizeConfig} from '../../../src/codkid/block-visibility';
import {getTeacherBlockDefinitions, getTeacherBlockSource} from '../../../src/codkid/teacher-blocks';
import {
    chooseServerProject,
    closeLessonSession,
    createLessonApiSource,
    openLessonSession
} from '../../../src/codkid/lesson/lesson-session';
import {MOCK_LESSONS, CLASS_3A} from '../../../src/codkid/api/mock/fixtures';

const bundle = Object.assign({
    starterUrl: 'https://x.test/starter.sb3',
    latestSave: null
}, MOCK_LESSONS[CLASS_3A]);

describe('CodKid lesson session', () => {
    afterEach(() => closeLessonSession());

    test('the mock lesson block visibility is a valid config', () => {
        expect(normalizeConfig(bundle.blockVisibility)).not.toBeNull();
    });

    test('open: block visibility and teacher blocks from the bundle', () => {
        const client = {getLesson: jest.fn()};
        return openLessonSession(bundle, client).then(loaded => {
            expect(loaded).toBe(true);
            expect(getBlockVisibility()).not.toBeNull();
            expect(getTeacherBlockDefinitions()).toBe(bundle.teacherBlocks);
            expect(getTeacherBlockSource()).not.toBeNull();
            expect(client.getLesson).not.toHaveBeenCalled();
        });
    });

    test('open: null visibility means every block (upstream palette)', () => {
        const open = Object.assign({}, bundle, {blockVisibility: null});
        return openLessonSession(open, {getLesson: jest.fn()}).then(() => {
            expect(getBlockVisibility()).toBeNull();
        });
    });

    test('close: everything back to upstream (no rules, no teacher blocks, no source)', () => openLessonSession(
        bundle, {getLesson: jest.fn()}
    ).then(() => {
        closeLessonSession();
        expect(getBlockVisibility()).toBeNull();
        expect(getTeacherBlockDefinitions()).toBeNull();
        expect(getTeacherBlockSource()).toBeNull();
    }));

    test('API source: other lesson ids ask the API again', () => {
        const other = Object.assign({}, bundle, {material: {id: 'other'}, teacherBlocks: {schemaVersion: 1,
            definitions: []}});
        const client = {getLesson: jest.fn(() => Promise.resolve(other))};
        const source = createLessonApiSource(bundle, client);
        return source.fetchDefinitions({lessonId: bundle.material.id})
            .then(json => expect(json).toBe(bundle.teacherBlocks))
            .then(() => source.fetchDefinitions({lessonId: 'other'}))
            .then(json => expect(json).toBe(other.teacherBlocks))
            .then(() => source.fetchDefinitions({lessonId: 'missing'}))
            .catch(error => error)
            .then(error => expect(error.message).toMatch('not open'));
    });

    test('project choice: latest save, else starter', () => {
        expect(chooseServerProject(bundle)).toEqual({kind: 'starter', url: bundle.starterUrl, savedAt: null});
        const saved = Object.assign({}, bundle, {latestSave: {url: 'https://x.test/s.sb3', savedAt: 'T'}});
        expect(chooseServerProject(saved)).toEqual({kind: 'save', url: 'https://x.test/s.sb3', savedAt: 'T'});
    });
});
