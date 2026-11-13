/**
 * DEV / TEST ONLY: data of the mock student API. Made-up names; no real student data.
 *
 * Test logins (tenant "demo"):
 *   Class 3A: Aiko = star, fish, sun · Ben = apple, rocket, moon · Chloe = cat, dog, ball ·
 *             Leo = always locked ("Please ask your teacher.")
 *   Class 3B: Mia = tree, flower, car (this class has no lesson started: "no_lesson")
 */
import teacherBlocks from '../../teacher-blocks/samples/lesson-sample.json';

const CLASS_3A = 'c3a00000-0000-4000-8000-000000000001';
const CLASS_3B = 'c3b00000-0000-4000-8000-000000000002';

const MOCK_TENANTS = {
    demo: [
        {id: CLASS_3A, name: 'Class 3A'},
        {id: CLASS_3B, name: 'Class 3B'}
    ]
};

const student = (id, classId, firstName, displayColor, pictures, alwaysLocked) => ({
    id, classId, firstName, displayColor, pictures, alwaysLocked: !!alwaysLocked
});

const MOCK_STUDENTS = [
    student('a1000000-0000-4000-8000-000000000001', CLASS_3A, 'Aiko', '#c2410c', ['star', 'fish', 'sun']),
    student('a1000000-0000-4000-8000-000000000002', CLASS_3A, 'Ben', '#1d6fa5', ['apple', 'rocket', 'moon']),
    student('a1000000-0000-4000-8000-000000000003', CLASS_3A, 'Chloe', '#7b3fb8', ['cat', 'dog', 'ball']),
    student('a1000000-0000-4000-8000-000000000004', CLASS_3A, 'Leo', '#2f7d32', ['tree', 'tree', 'tree'], true),
    student('b1000000-0000-4000-8000-000000000001', CLASS_3B, 'Mia', '#a3195b', ['tree', 'flower', 'car'])
];

const MOCK_LESSONS = {
    [CLASS_3A]: {
        material: {
            id: 'e1000000-0000-4000-8000-000000000001',
            title: 'Crab Walk',
            steps: [
                {text: 'Drag "when green flag clicked" to the code area.',
                    hints: ['It is in Events.', 'It is yellow.']},
                {text: 'Snap "Walk 1 steps" under it.',
                    hints: ['It is in Lesson.', 'Snap it under the flag block.']},
                {text: 'Change 1 to 10. Click the green flag.',
                    hints: ['Tap the 1 in the block.']},
                {text: 'Add "forever". Put "Walk" inside it.',
                    hints: ['"forever" is in Control.', 'The crab walks and walks!']}
            ]
        },
        teacherBlocks,
        blockVisibility: {
            schemaVersion: 1,
            defaultCategory: 'hide',
            categories: {
                motion: {show: true, onlyBlocks: ['motion_movesteps', 'motion_turnright', 'motion_gotoxy']},
                looks: {show: true, onlyBlocks: ['looks_sayforsecs', 'looks_nextcostume']},
                events: {show: true, onlyBlocks: ['event_whenflagclicked']},
                control: {show: true, onlyBlocks: ['control_forever', 'control_wait']},
                lesson: {onlyBlocks: ['walk', 'crabbySays']}
            }
        }
    }
};

export {
    CLASS_3A,
    CLASS_3B,
    MOCK_LESSONS,
    MOCK_STUDENTS,
    MOCK_TENANTS
};
