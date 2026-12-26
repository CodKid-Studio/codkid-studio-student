/**
 * Read-only view of a student's work for a teacher (O-18). The operator app opens this app at
 * #view=<token>. There is no login, and nothing is saved or sent: the lesson screen that does that
 * (phase/lesson-shell.jsx) is not used here.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages} from 'react-intl';

import {openLesson} from '../lesson/lesson-store';
import NoticeScreen from '../screens/notice-screen.jsx';

const describe = 'Read-only view of a student\'s work, for the teacher (CodKid)';
const messages = defineMessages({
    opening: {id: 'codkid.view.opening', defaultMessage: 'Opening the work…', description: describe},
    title: {id: 'codkid.view.title', defaultMessage: 'View only', description: describe},
    old: {id: 'codkid.view.old', defaultMessage: 'This link is too old.', description: describe},
    again: {id: 'codkid.view.again', defaultMessage: 'Open it again from the teacher app.', description: describe},
    failed: {id: 'codkid.view.failed', defaultMessage: 'It did not open.', description: describe},
    retry: {id: 'codkid.view.retry', defaultMessage: 'Try again', description: describe}
});

const STATUS_LOADING = 'loading';
const STATUS_OLD = 'old';
const STATUS_FAILED = 'failed';
const STATUS_OPEN = 'open';

/**
 * Reads the token and takes it out of the address and the browser history.
 * @param {object} env - the browser's `window`, or a stand-in for tests
 * @returns {?string} the token of #view=<token>, or null
 */
const takeViewToken = env => {
    const match = /^#view=([\w.~+/=-]+)$/.exec(env.location.hash || '');
    if (!match) return null;
    env.history.replaceState(null, '', env.location.pathname + env.location.search);
    return match[1];
};

class ProjectView extends React.Component {
    constructor (props) {
        super(props);
        this.state = {status: STATUS_LOADING};
        this.mounted = false;
        this.handleLoad = this.handleLoad.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        this.handleLoad();
    }
    componentWillUnmount () {
        this.mounted = false;
    }
    async handleLoad () {
        const {api} = this.props;
        this.setState({status: STATUS_LOADING});
        let status = STATUS_OPEN;
        try {
            const {projectUrl, title} = await api.getProjectView();
            const project = await api.downloadProject(projectUrl);
            const name = [messages.title.defaultMessage, title].filter(Boolean).join(': ');
            openLesson({blockVisibility: null, material: {title: name, steps: []}, teacherBlocks: null}, project);
        } catch (error) {
            status = error.code === 'unauthorized' ? STATUS_OLD : STATUS_FAILED;
        }
        if (this.mounted) this.setState({status});
    }
    render () {
        switch (this.state.status) {
        case STATUS_OPEN:
            return this.props.children;
        case STATUS_OLD:
            return <NoticeScreen lines={[messages.old, messages.again]} />;
        case STATUS_FAILED:
            return (
                <NoticeScreen
                    button={messages.retry}
                    lines={[messages.failed]}
                    onButton={this.handleLoad}
                />
            );
        default:
            return <NoticeScreen lines={[messages.opening]} />;
        }
    }
}

ProjectView.propTypes = {
    api: PropTypes.shape({
        downloadProject: PropTypes.func.isRequired,
        getProjectView: PropTypes.func.isRequired
    }).isRequired,
    children: PropTypes.node
};

export {ProjectView as default, takeViewToken};
