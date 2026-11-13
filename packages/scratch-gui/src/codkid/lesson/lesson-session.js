/**
 * CodKid lesson session (S-02, S-03): apply a lesson bundle from `GET /student/lesson` to the
 * editor, and clear it again on logout.
 *
 * - Block visibility goes through `setBlockVisibility` (codkid/block-visibility).
 * - Teacher blocks go through the existing definition source (codkid/teacher-blocks): this module
 *   installs the API source. The sample source stays for dev builds (?codkidTeacherBlocksSample).
 */
import log from '../../lib/log';
import {setBlockVisibility} from '../block-visibility';
import {setInputHelpWords} from '../input-help/index.jsx';
import {loadTeacherBlocks, setTeacherBlockSource, unloadTeacherBlocks} from '../teacher-blocks';

/**
 * A teacher block definition source backed by the lesson API. The definitions of the open
 * lesson come from the bundle that was already fetched; another lesson id asks the API again.
 * @param {object} bundle - the lesson bundle.
 * @param {{getLesson: function}} client - the API client.
 * @returns {{fetchDefinitions: function}} the source (see teacher-blocks/definition-source.js).
 */
const createLessonApiSource = (bundle, client) => ({
    fetchDefinitions: ({lessonId}) => {
        if (bundle && bundle.material && bundle.material.id === lessonId) {
            return Promise.resolve(bundle.teacherBlocks);
        }
        return client.getLesson().then(fresh => {
            if (fresh.material.id !== lessonId) throw new Error(`lesson ${lessonId} is not open`);
            return fresh.teacherBlocks;
        });
    }
});

/**
 * Apply the lesson: block visibility now, teacher blocks through the definition source.
 * Call it before the editor mounts, so the first toolbox is already the lesson's.
 * @param {object} bundle - the lesson bundle.
 * @param {object} client - the API client.
 * @returns {Promise.<boolean>} whether the teacher blocks loaded.
 */
const openLessonSession = (bundle, client) => {
    if (!setBlockVisibility(typeof bundle.blockVisibility === 'undefined' ? null : bundle.blockVisibility)) {
        log.warn('CodKid lesson: the block visibility config is not valid; showing all blocks');
    }
    // Word picker words: from the lesson when the API sends them (docs/api-requests.md R-5).
    setInputHelpWords(bundle.material.words);
    setTeacherBlockSource(createLessonApiSource(bundle, client));
    return loadTeacherBlocks({lessonId: bundle.material.id});
};

/**
 * Undo openLessonSession: every block visible again, no teacher blocks, no source.
 */
const closeLessonSession = () => {
    setBlockVisibility(null);
    unloadTeacherBlocks();
    setTeacherBlockSource(null);
    setInputHelpWords(null);
};

/**
 * Which project to open: the latest save, else the starter. (Auto-save adds the copy kept on
 * this iPad, see autosave/.)
 * @param {object} bundle - the lesson bundle.
 * @returns {{kind: string, url: string, savedAt: ?string}} what to download.
 */
const chooseServerProject = bundle => (bundle.latestSave ?
    {kind: 'save', url: bundle.latestSave.url, savedAt: bundle.latestSave.savedAt} :
    {kind: 'starter', url: bundle.starterUrl, savedAt: null});

export {
    chooseServerProject,
    closeLessonSession,
    createLessonApiSource,
    openLessonSession
};
