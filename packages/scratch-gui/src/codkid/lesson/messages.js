import {defineMessages} from 'react-intl';

const messages = defineMessages({
    opening: {id: 'codkid.lesson.opening', defaultMessage: 'Opening your lesson…', description: 'Lesson loading'},
    waitTitle: {
        id: 'codkid.lesson.waitTitle',
        defaultMessage: 'Wait for your teacher.',
        description: 'No lesson started yet (title)'
    },
    waitHelp: {
        id: 'codkid.lesson.waitHelp',
        defaultMessage: 'The lesson opens when your teacher starts it.',
        description: 'No lesson started yet (help)'
    },
    offline: {id: 'codkid.lesson.offline', defaultMessage: 'No internet. Try again.', description: 'Offline'},
    error: {
        id: 'codkid.lesson.error',
        defaultMessage: 'Cannot open the lesson. Try again.',
        description: 'Lesson failed to load'
    },
    tryAgain: {id: 'codkid.lesson.tryAgain', defaultMessage: 'Try again', description: 'Retry button'},
    logOut: {id: 'codkid.lesson.logOut', defaultMessage: 'Log out', description: 'Log out button'}
});

export default messages;
