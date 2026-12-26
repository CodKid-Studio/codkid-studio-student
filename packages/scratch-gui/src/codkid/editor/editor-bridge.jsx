/**
 * Lets the CodKid shell around the editor (phase/lesson-shell.jsx) reach the editor's VM and mode.
 * The editor's Redux store is created inside AppStateHOC, so a small connected HOC below it
 * (added in playground/render-gui.jsx) registers what the shell needs here.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';

import {setFullScreen, setPlayer} from '../../reducers/mode';
import {getIsShowingProject} from '../../reducers/project-state';

let editor = null; // {vm, isShowingProject, onSetPlayer, onSetFullScreen}
let waiting = [];

const setEditor = next => {
    editor = next;
    if (editor && editor.isShowingProject) {
        waiting.forEach(resolve => resolve(editor));
        waiting = [];
    }
};

/** @returns {?object} the mounted editor, or null */
const getEditor = () => editor;

/** @returns {Promise<object>} the editor, once its first project is loaded */
const whenEditorReady = () => (
    editor && editor.isShowingProject ?
        Promise.resolve(editor) :
        new Promise(resolve => waiting.push(resolve))
);

const editorBridgeHOC = WrappedComponent => {
    class EditorBridge extends React.Component {
        componentDidMount () {
            this.register();
        }
        componentDidUpdate () {
            this.register();
        }
        componentWillUnmount () {
            setEditor(null);
        }
        register () {
            const {vm, isShowingProject, onSetFullScreen, onSetPlayer} = this.props;
            setEditor({vm, isShowingProject, onSetFullScreen, onSetPlayer});
        }
        render () {
            const {
                /* eslint-disable no-unused-vars */
                vm, isShowingProject, onSetFullScreen, onSetPlayer,
                /* eslint-enable no-unused-vars */
                ...componentProps
            } = this.props;
            return <WrappedComponent {...componentProps} />;
        }
    }
    EditorBridge.propTypes = {
        isShowingProject: PropTypes.bool,
        onSetFullScreen: PropTypes.func,
        onSetPlayer: PropTypes.func,
        vm: PropTypes.object
    };
    return connect(
        state => ({
            vm: state.scratchGui.vm,
            isShowingProject: getIsShowingProject(state.scratchGui.projectState.loadingState)
        }),
        dispatch => ({
            onSetFullScreen: on => dispatch(setFullScreen(on)),
            onSetPlayer: on => dispatch(setPlayer(on))
        })
    )(EditorBridge);
};

export {editorBridgeHOC as default, getEditor, setEditor, whenEditorReady};
