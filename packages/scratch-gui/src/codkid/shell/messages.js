import {defineMessages} from 'react-intl';

const messages = defineMessages({
    stepOf: {
        id: 'codkid.shell.stepOf',
        defaultMessage: 'Step {current} of {total}',
        description: 'Step position'
    },
    freeBuild: {id: 'codkid.shell.freeBuild', defaultMessage: 'Free build', description: 'No steps'},
    freeBuildText: {
        id: 'codkid.shell.freeBuildText',
        defaultMessage: 'Make anything you like!',
        description: 'No steps: text'
    },
    back: {id: 'codkid.shell.back', defaultMessage: 'Back', description: 'Previous step'},
    next: {id: 'codkid.shell.next', defaultMessage: 'Next', description: 'Next step'},
    done: {id: 'codkid.shell.done', defaultMessage: 'Done!', description: 'Last step done'},
    hint: {id: 'codkid.shell.hint', defaultMessage: 'Hint', description: 'Hint label'},
    moreHint: {id: 'codkid.shell.moreHint', defaultMessage: 'More hint', description: 'Show the next hint'},
    saving: {id: 'codkid.shell.saving', defaultMessage: 'Saving…', description: 'Save status'},
    saved: {id: 'codkid.shell.saved', defaultMessage: 'Saved', description: 'Save status'},
    savedLocal: {
        id: 'codkid.shell.savedLocal',
        defaultMessage: 'Saved on this iPad',
        description: 'Save status when offline'
    },
    notSaved: {id: 'codkid.shell.notSaved', defaultMessage: 'Not saved', description: 'Save status: failed'},
    mySaves: {id: 'codkid.shell.mySaves', defaultMessage: 'My saves', description: 'Open save history'},
    mySavesEmpty: {
        id: 'codkid.shell.mySavesEmpty',
        defaultMessage: 'No saves yet.',
        description: 'Save history empty'
    },
    autoSave: {id: 'codkid.shell.autoSave', defaultMessage: 'Auto save', description: 'Save tag'},
    stepDone: {id: 'codkid.shell.stepDone', defaultMessage: 'Step {step} done', description: 'Save tag'},
    thisIpad: {id: 'codkid.shell.thisIpad', defaultMessage: 'On this iPad', description: 'Save tag: local only'},
    justNow: {id: 'codkid.shell.justNow', defaultMessage: 'just now', description: 'Time ago'},
    minAgo: {id: 'codkid.shell.minAgo', defaultMessage: '{n} min ago', description: 'Time ago'},
    hoursAgo: {id: 'codkid.shell.hoursAgo', defaultMessage: '{n} h ago', description: 'Time ago'},
    daysAgo: {id: 'codkid.shell.daysAgo', defaultMessage: '{n} days ago', description: 'Time ago'},
    logOut: {id: 'codkid.shell.logOut', defaultMessage: 'Log out', description: 'Log out button'},
    opening: {id: 'codkid.shell.opening', defaultMessage: 'Opening your lesson…', description: 'Cover'},
    greatJob: {
        id: 'codkid.shell.greatJob',
        defaultMessage: 'Great job! You did every step.',
        description: 'Toast after Done!'
    },
    loadFailed: {
        id: 'codkid.shell.loadFailed',
        defaultMessage: 'Cannot open your work. Ask your teacher.',
        description: 'Project failed to load'
    }
});

export default messages;
