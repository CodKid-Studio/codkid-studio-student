/**
 * The open lesson (S-02, S-03, S-06): what GET /student/lesson returned, plus its project file.
 * It lives outside Redux because it is set before the editor (and its store) exists.
 *
 * Opening a lesson also hands its settings to the block palette and the teacher blocks.
 */
import {setBlockVisibility} from '../block-visibility/config-store';
import {setTeacherBlockDefinitions} from '../teacher-blocks/definition-store';

let current = null; // {bundle, project}

/**
 * @param {object} bundle - the body of GET /student/lesson
 * @param {ArrayBuffer} project - the .sb3 to open: the student's latest save, or the starter
 */
const openLesson = (bundle, project) => {
    current = {bundle, project};
    // A broken config shows every block (normalize-config.js), so the lesson can still go on.
    setBlockVisibility(bundle.blockVisibility);
    setTeacherBlockDefinitions(bundle.teacherBlocks);
};

const closeLesson = () => {
    current = null;
    setBlockVisibility(null);
    setTeacherBlockDefinitions(null);
};

/** @returns {?object} the lesson bundle, or null when no lesson is open */
const getLesson = () => (current ? current.bundle : null);

/** @returns {?ArrayBuffer} the project file of the open lesson, or null */
const getLessonProject = () => (current ? current.project : null);

export {closeLesson, getLesson, getLessonProject, openLesson};
