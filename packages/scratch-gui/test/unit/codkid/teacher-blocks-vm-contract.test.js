/**
 * CodKid teacher blocks: contract tests between scratch-gui and a real scratch-vm.
 *
 * The other GUI tests use a stub VM and hand-written Lesson category XML. These tests check that
 * the two packages still agree:
 * - the GUI's copy of the opcode format (src/codkid/teacher-blocks/opcode.js) matches the VM's;
 * - the bundled sample definitions are valid for the VM;
 * - the Lesson category XML that the VM really makes goes through the GUI block visibility filter.
 *
 * `@scratch/scratch-vm` resolves to its built `dist/`, like the other GUI tests that use a real VM.
 */
import VM from '@scratch/scratch-vm';

import log from '../../../src/lib/log';
import makeToolboxXML from '../../../src/lib/make-toolbox-xml';
import {
    connectTeacherBlocksToVM,
    createSampleSource,
    EXTENSION_ID,
    loadTeacherBlocks,
    setTeacherBlockDefinitions,
    setTeacherBlockSource,
    teacherBlockIdOf,
    unloadTeacherBlocks
} from '../../../src/codkid/teacher-blocks';
import {filterToolboxXML} from '../../../src/codkid/block-visibility/filter-toolbox-xml';
import {normalizeConfig} from '../../../src/codkid/block-visibility/normalize-config';
import {
    LESSON_CATEGORY_ID,
    resolveCategoryId
} from '../../../src/codkid/block-visibility/known-categories';
import sample from '../../../src/codkid/teacher-blocks/samples/lesson-sample.json';

// The VM's opcode module has no dependencies, so its source can be loaded directly. It is not
// exported from the VM's package entry point.
const vmOpcode = require('../../../../scratch-vm/src/codkid/teacher-blocks/opcode.js');

const elementChildren = node => Array.prototype.filter.call(node.childNodes, child => child.nodeType === 1);
const parseXml = xml => new DOMParser().parseFromString(xml, 'text/xml').documentElement;

/**
 * @param {string} xml - toolbox XML, or a single category.
 * @param {string} id - category id.
 * @returns {?Element} the category element.
 */
const findCategory = (xml, id) => {
    const root = parseXml(xml);
    if (root.tagName.toLowerCase() === 'category') return root.getAttribute('id') === id ? root : null;
    return elementChildren(root).find(child =>
        child.tagName.toLowerCase() === 'category' && child.getAttribute('id') === id) || null;
};

const blockTypesIn = category => (category ?
    elementChildren(category)
        .filter(child => child.tagName.toLowerCase() === 'block')
        .map(child => child.getAttribute('type')) :
    []);

const lessonCategoryOf = vm => vm.runtime.getBlocksXML().find(category => category.id === EXTENSION_ID);

/**
 * A real VM wired to the GUI definition store, like containers/blocks.jsx does. `settled()`
 * resolves when the VM has applied the last definitions the GUI sent.
 * @returns {{vm: VM, disconnect: function, settled: function}} the VM and helpers.
 */
const connectRealVm = () => {
    const vm = new VM();
    const controller = vm.codkidTeacherBlocks;
    const setDefinitions = controller.setDefinitions.bind(controller);
    let last = Promise.resolve();
    controller.setDefinitions = json => {
        last = setDefinitions(json);
        return last;
    };
    const disconnect = connectTeacherBlocksToVM(vm);
    // Wait for a send that happens in a promise callback (loadTeacherBlocks), then for the VM.
    const settled = () => new Promise(resolve => setTimeout(resolve, 0)).then(() => last);
    return {vm, disconnect, settled};
};

describe('CodKid teacher blocks: GUI and VM agree on the opcode format', () => {
    test('the extension id is the same', () => {
        expect(EXTENSION_ID).toBe(vmOpcode.EXTENSION_ID);
    });

    test('the block visibility config maps the VM extension id to the Lesson category', () => {
        expect(resolveCategoryId(vmOpcode.EXTENSION_ID)).toBe(LESSON_CATEGORY_ID);
    });

    test('the GUI reads the id from every opcode the VM makes', () => {
        const cases = [['walk', 1], ['walk', 2], ['addScore', 12], ['crabbySays', 1], ['a', 1], ['X9y', 100]];
        cases.forEach(([id, version]) => {
            expect(teacherBlockIdOf(vmOpcode.opcodeOf(id, version))).toBe(id);
        });
    });

    test('the GUI and the VM accept and reject the same opcodes', () => {
        const opcodes = [
            'codkidLesson_walk_v1',
            'codkidLesson_addScore_v12',
            'codkidLesson_walk',
            'codkidLesson_walk_v0',
            'codkidLesson_walk_v01',
            'codkidLesson_walk_v1x',
            'codkidLesson_walk_v-1',
            'codkidLesson_1walk_v1',
            'codkidLesson_my_block_v1',
            'codkidLesson__v1',
            'codkidLesson_',
            'codkidlesson_walk_v1',
            'xcodkidLesson_walk_v1',
            'motion_movesteps',
            'procedures_call',
            '',
            null,
            void 0,
            42
        ];
        opcodes.forEach(opcode => {
            const parsed = vmOpcode.parseTeacherOpcode(opcode);
            expect([opcode, teacherBlockIdOf(opcode)]).toEqual([opcode, parsed ? parsed.id : null]);
        });
    });
});

describe('CodKid teacher blocks: the sample definitions in a real VM', () => {
    let warn;
    let connection;
    beforeEach(() => {
        warn = jest.spyOn(log, 'warn').mockImplementation(() => {});
        connection = connectRealVm();
    });
    afterEach(() => {
        connection.disconnect();
        connection.vm.quit();
        setTeacherBlockSource(null);
        setTeacherBlockDefinitions(null);
        warn.mockRestore();
    });

    const loadSample = async () => {
        setTeacherBlockSource(createSampleSource({'lesson-sample': sample}));
        await expect(loadTeacherBlocks({lessonId: 'lesson-sample'})).resolves.toBe(true);
        await connection.settled();
    };

    test('the VM accepts every sample definition', async () => {
        await loadSample();
        const keys = connection.vm.codkidTeacherBlocks.getDefinitions()
            .map(definition => `${definition.id}_v${definition.version}`);
        expect(keys).toEqual(sample.definitions.map(definition => `${definition.id}_v${definition.version}`));
        expect(warn).not.toHaveBeenCalled();
    });

    test('the Lesson palette shows the newest version of each sample block, in sample order', async () => {
        await loadSample();
        const category = lessonCategoryOf(connection.vm);
        expect(category).toBeDefined();
        expect(blockTypesIn(findCategory(category.xml, EXTENSION_ID))).toEqual([
            'codkidLesson_crabbySays_v1',
            'codkidLesson_walk_v2',
            'codkidLesson_addScore_v1'
        ]);
    });

    test('the GUI reads a teacher block id from every block in the VM\'s Lesson category', async () => {
        await loadSample();
        const types = blockTypesIn(findCategory(lessonCategoryOf(connection.vm).xml, EXTENSION_ID));
        const sampleIds = sample.definitions.map(definition => definition.id);
        types.forEach(type => {
            expect(sampleIds).toContain(teacherBlockIdOf(type));
        });
    });

    test('lesson onlyBlocks keeps the chosen VM block with its input', async () => {
        await loadSample();
        const xml = makeToolboxXML(false, false, 'sprite1', [lessonCategoryOf(connection.vm)],
            'costume1', 'backdrop1', 'pop');
        const rules = normalizeConfig({schemaVersion: 1, defaultCategory: 'hide', categories: {
            events: {},
            lesson: {onlyBlocks: ['walk']}
        }});
        const lesson = findCategory(filterToolboxXML(xml, rules, 1), EXTENSION_ID);
        expect(blockTypesIn(lesson)).toEqual(['codkidLesson_walk_v2']);

        // The number input and its default value survive the filter.
        const walk = elementChildren(lesson)[0];
        const value = elementChildren(walk)[0];
        expect(value.tagName.toLowerCase()).toBe('value');
        expect(value.getAttribute('name')).toBe('STEPS');
        const shadow = elementChildren(value)[0];
        expect(shadow.getAttribute('type')).toBe('math_number');
        expect(elementChildren(shadow)[0].textContent).toBe('1');
    });

    test('lesson hideBlocks removes the VM block by its teacher block id', async () => {
        await loadSample();
        const xml = makeToolboxXML(false, false, 'sprite1', [lessonCategoryOf(connection.vm)],
            'costume1', 'backdrop1', 'pop');
        const rules = normalizeConfig({schemaVersion: 1, defaultCategory: 'show', categories: {
            lesson: {hideBlocks: ['crabbySays']}
        }});
        const lesson = findCategory(filterToolboxXML(xml, rules, 1), EXTENSION_ID);
        expect(blockTypesIn(lesson)).toEqual(['codkidLesson_walk_v2', 'codkidLesson_addScore_v1']);
    });

    test('closing the lesson empties the VM\'s Lesson palette', async () => {
        await loadSample();
        unloadTeacherBlocks();
        await connection.settled();
        expect(connection.vm.codkidTeacherBlocks.getDefinitions()).toEqual([]);
        const category = lessonCategoryOf(connection.vm);
        const types = category ? blockTypesIn(findCategory(category.xml, EXTENSION_ID)) : [];
        expect(types).toEqual([]);
    });
});
