/**
 * GUI config (see gui-config.ts) that makes the editor start with the project of the open lesson.
 *
 * The editor always starts by loading its default project, id '0', from storage. This puts the
 * lesson's .sb3 there. "New" in the editor loads id '0' too, so it brings the same project back.
 * Without an open lesson it is an empty project with Cordy.
 */
import defaultProject from '../../lib/default-project';
import {LegacyStorage} from '../../lib/legacy-storage';
import {defaultProjectId} from '../../reducers/project-state';
import {storeCordy, withCordy} from '../brand/cordy-asset';
import isProduct from '../brand/is-product';
import {getLessonProject} from './lesson-store';

const storeProject = (scratchStorage, translator) => {
    const project = getLessonProject() ||
        JSON.stringify(withCordy(JSON.parse(defaultProject(translator)[0].data)));
    scratchStorage.builtinHelper._store(
        scratchStorage.AssetType.Project,
        scratchStorage.DataFormat.JSON,
        project,
        defaultProjectId
    );
};

const lessonConfig = () => {
    const storage = new LegacyStorage();
    const setTranslatorFunction = storage.setTranslatorFunction.bind(storage);
    // Upstream stores its default project again here, just before the editor loads id '0'.
    storage.setTranslatorFunction = translator => {
        setTranslatorFunction(translator);
        if (!isProduct()) return;
        storeCordy(storage.scratchStorage);
        storeProject(storage.scratchStorage, translator);
    };
    return {storage};
};

export default lessonConfig;
