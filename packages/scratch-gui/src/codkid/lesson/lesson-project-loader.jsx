/**
 * Load the lesson's project (.sb3 bytes) into the VM, the same way the upstream file uploader
 * does (lib/sb-file-uploader-hoc.jsx): ask for an upload, load into the VM, then report the result
 * to the project state machine. The student app has no project id (no HashParserHOC), so the
 * editor starts in NOT_LOADED and never fetches the upstream default project.
 * Renders nothing. Must be inside the GUI (it reads the Redux store).
 */
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';

import log from '../../lib/log';
import {closeLoadingProject, openLoadingProject} from '../../reducers/modals';
import {
    LoadingState,
    getIsShowingProject,
    onLoadedProject,
    requestProjectUpload
} from '../../reducers/project-state';
import {setProjectTitle} from '../../reducers/project-title';

class LessonProjectLoader extends React.Component {
    componentDidMount () {
        this.step();
    }
    componentDidUpdate () {
        this.step();
    }
    componentWillUnmount () {
        this.unmounted = true;
        clearTimeout(this.waitTimer);
    }
    step () {
        const {loadingState, vm} = this.props;
        if (this.unmounted) return;
        if (!this.requested && !vm.renderer) {
            // The stage attaches the renderer when it mounts; load after that.
            clearTimeout(this.waitTimer);
            this.waitTimer = setTimeout(() => this.step(), 50);
            return;
        }
        if (!this.requested && (loadingState === LoadingState.NOT_LOADED || getIsShowingProject(loadingState))) {
            this.requested = true;
            this.props.requestUpload(loadingState);
            return;
        }
        if (this.requested && !this.started && loadingState === LoadingState.LOADING_VM_FILE_UPLOAD) {
            this.started = true;
            this.load();
        }
    }
    load () {
        const {projects, vm} = this.props;
        this.props.openLoading();
        // Try each project in order (e.g. the latest save, then the starter) until one loads.
        const tryAt = index => {
            if (index >= projects.length) return Promise.resolve(-1);
            // loadProject may keep the buffer: give it a copy.
            return vm.loadProject(projects[index].bytes.slice(0))
                .then(() => index)
                .catch(error => {
                    log.warn(`CodKid lesson: could not load the ${projects[index].kind} project`, error);
                    return tryAt(index + 1);
                });
        };
        tryAt(0).then(index => {
            const success = index >= 0;
            if (success) this.props.setTitle(this.props.title);
            this.props.loaded(LoadingState.LOADING_VM_FILE_UPLOAD, success);
            this.props.closeLoading();
            this.props.onDone(success ? projects[index] : null, vm);
        });
    }
    render () {
        return null;
    }
}

LessonProjectLoader.propTypes = {
    closeLoading: PropTypes.func.isRequired,
    loaded: PropTypes.func.isRequired,
    loadingState: PropTypes.string,
    onDone: PropTypes.func.isRequired,
    openLoading: PropTypes.func.isRequired,
    projects: PropTypes.arrayOf(PropTypes.shape({
        kind: PropTypes.string.isRequired,
        bytes: PropTypes.instanceOf(ArrayBuffer).isRequired
    })).isRequired,
    requestUpload: PropTypes.func.isRequired,
    setTitle: PropTypes.func.isRequired,
    title: PropTypes.string,
    vm: PropTypes.shape({loadProject: PropTypes.func.isRequired, renderer: PropTypes.object}).isRequired
};

const mapStateToProps = state => ({
    loadingState: state.scratchGui.projectState.loadingState,
    vm: state.scratchGui.vm
});

const mapDispatchToProps = dispatch => ({
    closeLoading: () => dispatch(closeLoadingProject()),
    loaded: (loadingState, success) => dispatch(onLoadedProject(loadingState, false, success)),
    openLoading: () => dispatch(openLoadingProject()),
    requestUpload: loadingState => dispatch(requestProjectUpload(loadingState)),
    setTitle: title => dispatch(setProjectTitle(title || ''))
});

export {LessonProjectLoader as LessonProjectLoaderComponent};
export default connect(mapStateToProps, mapDispatchToProps)(LessonProjectLoader);
