/**
 * Render the CodKid student app. The upstream GUI is shown only after login.
 */
import classNames from 'classnames';
import React from 'react';
import ReactDOM from 'react-dom';

import AppStateHOC from '../../lib/app-state-hoc.jsx';
import GUI from '../../containers/gui.jsx';
import StepCard from '../shell/step-card.jsx';
import {createStepStore} from '../shell/step-store';
import StudentShell from '../shell/student-shell.jsx';
import {enableInputHelp} from '../input-help/index.jsx';
import {installFonts} from '../ui/fonts';
import StudentApp from './student-app.jsx';
import styles from './student-app.css';

// Upstream features that are not for the student app are switched off with GUI props.
const STUDENT_GUI_PROPS = {
    backpackVisible: false,
    canChangeLanguage: false,
    canChangeTheme: false,
    canCreateCopy: false,
    canCreateNew: false,
    canEditTitle: false,
    canManageFiles: false,
    canRemix: false,
    canSave: false,
    canShare: false,
    enableCommunity: false,
    hideTutorialProjects: true,
    showComingSoon: false
};

export default appTarget => {
    installFonts();
    enableInputHelp();
    GUI.setAppElement(appTarget);
    // No HashParserHOC: the student app never loads a project id from the URL hash.
    const WrappedGui = AppStateHOC(GUI);

    // A fresh page after logout: new VM and store, nothing of the previous child left.
    const handleSignedOut = () => window.location.reload();

    const stepStores = {};
    const renderEditor = ({lesson, projects, saveSession, student, onSignOut}) => {
        // One step store per student + material, however often this renders.
        const stepKey = `${student.id}:${lesson.material.id}`;
        if (!stepStores[stepKey]) {
            stepStores[stepKey] = createStepStore({
                steps: lesson.material.steps,
                studentId: student.id,
                materialId: lesson.material.id
            });
        }
        const stepStore = stepStores[stepKey];
        return (
            // `codkid-editor` is a global class: shell.css resizes the upstream body under it.
            <div className={classNames(styles.editor, 'codkid-editor')}>
                <WrappedGui
                    {...STUDENT_GUI_PROPS}
                    codkidShell={
                        <StudentShell
                            lesson={lesson}
                            projects={projects}
                            saveSession={saveSession}
                            stepStore={stepStore}
                            student={student}
                            onSignOut={onSignOut}
                        />
                    }
                    codkidStepCard={<StepCard store={stepStore} />}
                />
            </div>
        );
    };

    /* eslint-disable react/jsx-no-bind */
    ReactDOM.render(
        <StudentApp
            renderEditor={renderEditor}
            search={window.location.search}
            onSignedOut={handleSignedOut}
        />,
        appTarget
    );
    /* eslint-enable react/jsx-no-bind */
};
