import {defineMessages} from 'react-intl';

/* Student-facing text: short English, one instruction per line (docs/design/student-ui.md). */
const messages = defineMessages({
    hello: {id: 'codkid.login.hello', defaultMessage: 'Hello!', description: 'Login title'},
    subtitle: {
        id: 'codkid.login.subtitle',
        defaultMessage: 'Tap your name. Tap your 3 pictures.',
        description: 'Login instructions'
    },
    change: {id: 'codkid.login.change', defaultMessage: 'Change', description: 'Change the class'},
    pickClass: {id: 'codkid.login.pickClass', defaultMessage: 'Pick your class', description: 'Class modal title'},
    noClass: {id: 'codkid.login.noClass', defaultMessage: 'Pick a class', description: 'Class pill, none picked'},
    whoAreYou: {id: 'codkid.login.whoAreYou', defaultMessage: 'Who are you?', description: 'Name panel title'},
    yourKey: {id: 'codkid.login.yourKey', defaultMessage: 'Your picture key', description: 'Key panel title'},
    pickNameFirst: {
        id: 'codkid.login.pickNameFirst',
        defaultMessage: 'Pick your name first',
        description: 'Key panel title before a name is picked'
    },
    wrongKey: {id: 'codkid.login.wrongKey', defaultMessage: 'Not this key. Try again!', description: 'Wrong key'},
    locked: {id: 'codkid.login.locked', defaultMessage: 'Please ask your teacher.', description: 'Locked out'},
    offline: {id: 'codkid.login.offline', defaultMessage: 'No internet. Try again.', description: 'Offline'},
    busy: {id: 'codkid.login.busy', defaultMessage: 'Wait a moment. Try again.', description: 'Rate limited'},
    error: {id: 'codkid.login.error', defaultMessage: 'Something went wrong. Try again.', description: 'Error'},
    checking: {id: 'codkid.login.checking', defaultMessage: 'Checking…', description: 'Login in progress'},
    loading: {id: 'codkid.login.loading', defaultMessage: 'Loading…', description: 'Loading names'},
    tryAgain: {id: 'codkid.login.tryAgain', defaultMessage: 'Try again', description: 'Retry button'},
    undo: {id: 'codkid.login.undo', defaultMessage: 'Undo', description: 'Remove the last picture'},
    slot: {id: 'codkid.login.slot', defaultMessage: 'Picture {number}', description: 'Key slot label'},
    scanCard: {id: 'codkid.login.scanCard', defaultMessage: 'Scan card', description: 'Open the QR scanner'},
    scanTitle: {id: 'codkid.login.scanTitle', defaultMessage: 'Scan your card', description: 'QR modal title'},
    scanHelp: {
        id: 'codkid.login.scanHelp',
        defaultMessage: 'Show your card to the camera.',
        description: 'QR modal help'
    },
    scanNoCamera: {
        id: 'codkid.login.scanNoCamera',
        defaultMessage: 'No camera here. Use the Camera app to scan the card.',
        description: 'QR scanning not possible'
    },
    scanNotCard: {
        id: 'codkid.login.scanNotCard',
        defaultMessage: 'This is not a CodKid card.',
        description: 'QR is not a login card'
    },
    setupTitle: {id: 'codkid.setup.title', defaultMessage: 'Set up this iPad', description: 'Tenant setup title'},
    setupHelp: {
        id: 'codkid.setup.help',
        defaultMessage: 'Teacher: type the school code. Or scan a login card.',
        description: 'Tenant setup help (for the teacher)'
    },
    setupLabel: {id: 'codkid.setup.label', defaultMessage: 'School code', description: 'Tenant code field'},
    setupSave: {id: 'codkid.setup.save', defaultMessage: 'Save', description: 'Save tenant code'},
    setupBad: {
        id: 'codkid.setup.bad',
        defaultMessage: 'This code does not work. Check it.',
        description: 'Tenant code invalid or unknown'
    }
});

export default messages;
