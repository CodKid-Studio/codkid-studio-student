/**
 * Sample login data for development (S-01). Not real students. The API connection replaces this
 * through setLoginSource() in login-source.js.
 *
 * Every sample student's pictures are listed here so a developer can log in:
 *   Class 3A: Mia → cat, star, apple | Leo → dog, sun, car | Emma → fish, moon, tree
 *   Class 4B: Noah → rocket, ball, frog | Aiko → flower, bird, banana
 * Locked (to try the "ask your teacher" message): Class 4B, Sam.
 */
const CLASSES = [
    {id: 'sample-class-3a', name: 'Class 3A'},
    {id: 'sample-class-4b', name: 'Class 4B'}
];

const STUDENTS = [
    {
        id: 'sample-mia',
        classId: 'sample-class-3a',
        firstName: 'Mia',
        displayColor: '#e5527a',
        pictures: ['cat', 'star', 'apple']
    },
    {
        id: 'sample-leo',
        classId: 'sample-class-3a',
        firstName: 'Leo',
        displayColor: '#2e86de',
        pictures: ['dog', 'sun', 'car']
    },
    {
        id: 'sample-emma',
        classId: 'sample-class-3a',
        firstName: 'Emma',
        displayColor: '#20a56b',
        pictures: ['fish', 'moon', 'tree']
    },
    {
        id: 'sample-noah',
        classId: 'sample-class-4b',
        firstName: 'Noah',
        displayColor: '#8e44ad',
        pictures: ['rocket', 'ball', 'frog']
    },
    {
        id: 'sample-aiko',
        classId: 'sample-class-4b',
        firstName: 'Aiko',
        displayColor: '#e67e22',
        pictures: ['flower', 'bird', 'banana']
    },
    {
        id: 'sample-sam',
        classId: 'sample-class-4b',
        firstName: 'Sam',
        displayColor: '#16a085',
        pictures: ['cat', 'dog', 'fish'],
        locked: true
    }
];

const publicStudent = ({id, firstName, displayColor}) => ({id, firstName, displayColor});

const byName = (a, b) => a.firstName.localeCompare(b.firstName);

const sampleLoginSource = {
    listClasses () {
        return Promise.resolve(CLASSES.map(c => ({...c})));
    },
    listStudents (classId) {
        return Promise.resolve(STUDENTS
            .filter(s => s.classId === classId)
            .sort(byName)
            .map(publicStudent));
    },
    login ({classId, studentId, pictures}) {
        const student = STUDENTS.find(s => s.id === studentId && s.classId === classId);
        // Like the API: an unknown class or student looks the same as wrong pictures.
        if (!student) return Promise.resolve({ok: false, code: 'wrong_pictures'});
        if (student.locked) return Promise.resolve({ok: false, code: 'locked'});
        const right = Array.isArray(pictures) &&
            pictures.length === student.pictures.length &&
            pictures.every((p, i) => p === student.pictures[i]);
        if (!right) return Promise.resolve({ok: false, code: 'wrong_pictures'});
        return Promise.resolve({
            ok: true,
            token: `sample-token-${student.id}`,
            expiresAt: new Date(Date.now() + (4 * 60 * 60 * 1000)).toISOString(),
            student: publicStudent(student)
        });
    }
};

export default sampleLoginSource;
