import {openLesson} from './lesson-store';

/**
 * Get the lesson of the student's class and open it: palette, teacher blocks and project.
 * When the student has saved this lesson before, the latest save is opened. If that file can not be
 * downloaded this rejects instead of using the starter, so the child never seems to lose work.
 * @param {object} api - from createStudentApi()
 * @returns {Promise} resolves when the lesson is open; rejects with a StudentApiError
 */
const loadLesson = async api => {
    const bundle = await api.getLesson();
    const project = await api.downloadProject(bundle.latestSave ? bundle.latestSave.url : bundle.starterUrl);
    openLesson(bundle, project);
};

export default loadLesson;
