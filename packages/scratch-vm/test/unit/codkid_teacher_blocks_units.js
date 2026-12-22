/**
 * CodKid teacher blocks: unit tests for the modules that the scenario tests only reach
 * indirectly: the Lesson extension (lesson-extension.js), building and copying hidden
 * definitions (build.js) and the VM hooks (vm-hooks.js).
 */
const path = require('path');
const test = require('tap').test;
const VirtualMachine = require('../../src/virtual-machine');
const Variable = require('../../src/engine/variable');
const ArgumentType = require('../../src/extension-support/argument-type');
const BlockType = require('../../src/extension-support/block-type');
const TargetType = require('../../src/extension-support/target-type');
const makeTestStorage = require('../fixtures/make-test-storage');
const readFileToBuffer = require('../fixtures/readProjectFile').readFileToBuffer;
const {addCallerScript, envelope, samples, teacherDef} = require('../fixtures/codkid-teacher-blocks');
const CodkidLessonBlocks = require('../../src/codkid/teacher-blocks/lesson-extension');
const {
    buildDefinitionBlocks,
    copyDefinitionBlocks,
    ensureStageVariable
} = require('../../src/codkid/teacher-blocks/build');
const {MARKER, findHiddenDefinitions} = require('../../src/codkid/teacher-blocks/hidden');
const {normalizeDefinitions} = require('../../src/codkid/teacher-blocks/definitions');
const {teacherKeysOf} = require('../../src/codkid/teacher-blocks/vm-hooks');

const project = readFileToBuffer(path.resolve(__dirname, '../fixtures/default.sb3'));
const {WALK_V1, WALK_V2, ADD_SCORE_V1, CRABBY_SAYS_V1} = samples;

const newVm = () => {
    const vm = new VirtualMachine();
    vm.attachStorage(makeTestStorage());
    vm.setCompatibilityMode(true);
    vm.runtime.currentStepTime = 1000 / 30;
    return vm;
};

const loadedVm = async () => {
    const vm = newVm();
    await vm.loadProject(project);
    return vm;
};

const firstSprite = vm => vm.runtime.targets.find(t => t.isSprite() && t.isOriginal);

const normalize = def => normalizeDefinitions(envelope([def]))[0];

// A definition that uses every kind of variable field and two inputs of different types.
const MIXED = teacherDef({
    id: 'mixed',
    version: 3,
    text: 'Mixed [STEPS] [NAME]',
    inputs: [
        {name: 'STEPS', type: 'number', default: 2},
        {name: 'NAME', type: 'string', default: 'hi'}
    ],
    variables: [
        {name: 'Score', type: 'variable'},
        {name: 'Items', type: 'list'},
        {name: 'go', type: 'broadcast'}
    ],
    warp: true,
    body: [
        {op: 'data_changevariableby', fields: {VARIABLE: {variable: 'Score'}}, inputs: {VALUE: {arg: 'STEPS'}}},
        {op: 'data_addtolist', fields: {LIST: {list: 'Items'}}, inputs: {ITEM: {arg: 'NAME', shadow: 'text'}}},
        {
            op: 'event_broadcast',
            inputs: {BROADCAST_INPUT: {op: 'event_broadcast_menu', fields: {BROADCAST_OPTION: {broadcast: 'go'}}}}
        }
    ]
});

const SPRITE_ONLY = teacherDef({id: 'jump', spriteOnly: true, body: [{op: 'motion_changeyby', inputs: {DY: 10}}]});
const GONE = teacherDef({id: 'gone', deleted: true, body: [{op: 'looks_nextcostume'}]});

// ---------------------------------------------------------------- Lesson extension: getInfo

test('getInfo: a runtime without teacher blocks gives an empty Lesson category', t => {
    const info = new CodkidLessonBlocks({}).getInfo();
    t.equal(info.id, 'codkidLesson');
    t.equal(info.name, 'Lesson');
    t.same(info.blocks, []);
    t.ok(info.color1 && info.color2 && info.color3, 'category has its colours');
    t.end();
});

test('getInfo: blocks, argument types, defaults, palette and sprite-only filter', async t => {
    const vm = newVm();
    await vm.codkidTeacherBlocks.setDefinitions(
        envelope([WALK_V1, WALK_V2, CRABBY_SAYS_V1, SPRITE_ONLY, GONE])
    );
    const info = new CodkidLessonBlocks(vm.runtime).getInfo();
    const byOpcode = {};
    info.blocks.forEach(block => {
        byOpcode[block.opcode] = block;
    });
    t.same(Object.keys(byOpcode).sort(), ['crabbySays_v1', 'gone_v1', 'jump_v1', 'walk_v1', 'walk_v2']);

    info.blocks.forEach(block => {
        t.equal(block.blockType, BlockType.COMMAND, `${block.opcode} is a command block`);
        t.equal(block.func, 'runTeacherBlock', `${block.opcode} runs through runTeacherBlock`);
    });

    t.equal(byOpcode.walk_v2.text, 'Walk [STEPS] steps');
    t.same(byOpcode.walk_v2.arguments, {STEPS: {type: ArgumentType.NUMBER, defaultValue: 1}});
    t.same(byOpcode.crabbySays_v1.arguments, {MESSAGE: {type: ArgumentType.STRING, defaultValue: 'start'}});

    t.equal(byOpcode.walk_v2.hideFromPalette, false, 'newest version is in the palette');
    t.equal(byOpcode.walk_v1.hideFromPalette, true, 'older version still renders but is not in the palette');
    t.equal(byOpcode.gone_v1.hideFromPalette, true, 'deleted block is not in the palette');

    t.same(byOpcode.jump_v1.filter, [TargetType.SPRITE], 'sprite-only block is hidden on the stage');
    t.notOk(byOpcode.walk_v2.filter, 'other blocks show on the stage too');
    vm.quit();
});

// ---------------------------------------------------------------- Lesson extension: runTeacherBlock

const fakeUtil = paramNamesIdsAndDefaults => {
    const util = {
        stackFrame: {},
        asked: [],
        params: [],
        started: [],
        initParams: () => util.params.push('init'),
        pushParam: (name, value) => util.params.push([name, value]),
        getProcedureParamNamesIdsAndDefaults: proccode => {
            util.asked.push(proccode);
            return paramNamesIdsAndDefaults;
        },
        startProcedure: proccode => util.started.push(proccode)
    };
    return util;
};

const walkInfo = {opcode: 'walk_v1', arguments: {STEPS: {}}};

test('runTeacherBlock: passes arguments by input name and starts the hidden definition', t => {
    const ext = new CodkidLessonBlocks({});
    const util = fakeUtil([['STEPS'], ['STEPS'], ['1']]);
    ext.runTeacherBlock({STEPS: 5}, util, walkInfo);
    t.same(util.asked, ['codkid walk v1 %s']);
    t.same(util.params, ['init', ['STEPS', 5]]);
    t.same(util.started, ['codkid walk v1 %s']);
    t.equal(util.stackFrame.executed, true);
    t.end();
});

test('runTeacherBlock: a missing argument gets the definition default', t => {
    const ext = new CodkidLessonBlocks({});
    const util = fakeUtil([['STEPS', 'NAME'], ['STEPS', 'NAME'], ['2', 'hi']]);
    ext.runTeacherBlock({STEPS: 7}, util, {opcode: 'mixed_v3', arguments: {STEPS: {}, NAME: {}}});
    t.same(util.asked, ['codkid mixed v3 %s %s']);
    t.same(util.params, ['init', ['STEPS', 7], ['NAME', 'hi']]);
    t.end();
});

test('runTeacherBlock: runs once per call (second pass after the procedure returns does nothing)', t => {
    const ext = new CodkidLessonBlocks({});
    const util = fakeUtil([['STEPS'], ['STEPS'], ['1']]);
    util.stackFrame.executed = true;
    ext.runTeacherBlock({STEPS: 5}, util, walkInfo);
    t.same(util.asked, []);
    t.same(util.started, []);
    t.end();
});

test('runTeacherBlock: no hidden definition in the target does nothing, like a My Block', t => {
    const ext = new CodkidLessonBlocks({});
    const util = fakeUtil(null);
    ext.runTeacherBlock({STEPS: 5}, util, walkInfo);
    t.same(util.asked, ['codkid walk v1 %s']);
    t.same(util.params, []);
    t.same(util.started, []);
    t.notOk(util.stackFrame.executed);
    t.end();
});

test('runTeacherBlock: a malformed opcode or missing block info does nothing', t => {
    const ext = new CodkidLessonBlocks({});
    ['walk', 'walk_v0', 'walk_v1x', '1walk_v1', 'wa_lk_v1'].forEach(opcode => {
        const util = fakeUtil([[], [], []]);
        ext.runTeacherBlock({}, util, {opcode, arguments: {}});
        t.same(util.asked, [], `${opcode} is ignored`);
    });
    const util = fakeUtil([[], [], []]);
    ext.runTeacherBlock({}, util);
    t.same(util.asked, [], 'no block info is ignored');
    t.end();
});

test('a teacher block whose hidden definition is missing is skipped; the script goes on', async t => {
    const vm = await loadedVm();
    await vm.codkidTeacherBlocks.setDefinitions(envelope([WALK_V1]));
    const sprite = firstSprite(vm);
    findHiddenDefinitions(sprite.blocks).forEach(found => sprite.blocks.deleteBlock(found.topId));
    t.same(findHiddenDefinitions(sprite.blocks), [], 'definition removed from the sprite');
    addCallerScript(sprite, WALK_V1, {args: {STEPS: 3}, after: [{op: 'motion_changeyby', inputs: {DY: 5}}]});
    const x = sprite.x;
    const y = sprite.y;
    vm.greenFlag();
    for (let i = 0; i < 5; i++) vm.runtime._step();
    t.equal(sprite.x, x, 'walk did not run');
    t.equal(sprite.y, y + 5, 'the next block ran');
    t.equal(vm.runtime.threads.length, 0, 'the script finished');
    vm.quit();
});

// ---------------------------------------------------------------- build.js

test('buildDefinitionBlocks: definition, prototype, argument reporters and body', async t => {
    const vm = await loadedVm();
    const stage = vm.runtime.getTargetForStage();
    const def = normalize(MIXED);
    const blocks = buildDefinitionBlocks(def, stage);
    const byId = {};
    blocks.forEach(block => {
        byId[block.id] = block;
    });

    const [definition, prototype] = blocks;
    t.equal(definition.opcode, 'procedures_definition');
    t.equal(definition.topLevel, true);
    t.equal(definition.parent, null);
    t.equal(definition.inputs.custom_block.block, prototype.id);

    t.equal(prototype.opcode, 'procedures_prototype');
    t.equal(prototype.shadow, true);
    t.equal(prototype.parent, definition.id);
    t.equal(prototype.mutation.proccode, 'codkid mixed v3 %s %s');
    t.same(JSON.parse(prototype.mutation.argumentids), ['STEPS', 'NAME']);
    t.same(JSON.parse(prototype.mutation.argumentnames), ['STEPS', 'NAME']);
    t.same(JSON.parse(prototype.mutation.argumentdefaults), ['2', 'hi'], 'defaults are strings');
    t.equal(prototype.mutation.warp, 'true');
    const meta = JSON.parse(prototype.mutation[MARKER]);
    t.equal(meta.id, 'mixed');
    t.equal(meta.version, 3);
    t.notOk(meta.blocks, 'the marker has metadata only, not the body');

    ['STEPS', 'NAME'].forEach(name => {
        const reporter = byId[prototype.inputs[name].block];
        t.equal(reporter.opcode, 'argument_reporter_string_number');
        t.equal(reporter.fields.VALUE.value, name);
        t.equal(reporter.parent, prototype.id);
    });

    const top = byId[definition.next];
    t.equal(top.opcode, 'data_changevariableby', 'body follows the definition');
    t.equal(top.parent, definition.id);
    t.equal(top.topLevel, false);
    t.notOk('x' in top, 'body top has no position');

    const sourceIds = Object.keys(MIXED.blocks);
    blocks.forEach(block => {
        t.notOk(sourceIds.includes(block.id), `block ${block.opcode} has a new id`);
        t.notEqual(block.next, undefined, `${block.opcode}.next is set`);
        t.notEqual(block.parent, undefined, `${block.opcode}.parent is set`);
        if (block.next) t.ok(byId[block.next], `${block.opcode}.next is in the result`);
        if (block.parent) t.ok(byId[block.parent], `${block.opcode}.parent is in the result`);
        Object.keys(block.inputs).forEach(name => {
            const input = block.inputs[name];
            t.notEqual(input.block, undefined, `${block.opcode}.${name}.block is set`);
            t.notEqual(input.shadow, undefined, `${block.opcode}.${name}.shadow is set`);
        });
    });
    t.equal(MIXED.blocks[Object.keys(MIXED.blocks)[0]].parent, null, 'the source definition is not changed');
    vm.quit();
});

test('buildDefinitionBlocks: variable, list and broadcast fields link to stage variables of their type', async t => {
    const vm = await loadedVm();
    const stage = vm.runtime.getTargetForStage();
    stage.createVariable('existing-score', 'Score', Variable.SCALAR_TYPE);
    const blocks = buildDefinitionBlocks(normalize(MIXED), stage);
    const fieldOf = (opcode, name) => blocks.find(block => block.opcode === opcode).fields[name];

    t.equal(fieldOf('data_changevariableby', 'VARIABLE').id, 'existing-score', 'existing variable is reused');
    const items = stage.lookupVariableByNameAndType('Items', Variable.LIST_TYPE);
    t.ok(items, 'list is created on the stage');
    t.equal(fieldOf('data_addtolist', 'LIST').id, items.id);
    const go = stage.lookupVariableByNameAndType('go', Variable.BROADCAST_MESSAGE_TYPE);
    t.ok(go, 'broadcast message is created on the stage');
    t.equal(fieldOf('event_broadcast_menu', 'BROADCAST_OPTION').id, go.id);

    const scoreCount = Object.values(stage.variables).filter(v => v.name === 'Score').length;
    t.equal(scoreCount, 1, 'no duplicate Score variable');
    vm.quit();
});

test('buildDefinitionBlocks: an empty body gives a definition with no next block', async t => {
    const vm = await loadedVm();
    const def = normalize(teacherDef({id: 'empty', body: []}));
    const blocks = buildDefinitionBlocks(def, vm.runtime.getTargetForStage());
    t.equal(blocks.length, 2);
    t.equal(blocks[0].next, null);
    t.equal(blocks[1].mutation.proccode, 'codkid empty v1');
    t.equal(blocks[1].mutation.warp, 'false');
    vm.quit();
});

test('ensureStageVariable: reuses by name and type, creates otherwise', async t => {
    const vm = await loadedVm();
    const stage = vm.runtime.getTargetForStage();
    const first = ensureStageVariable(stage, 'Lives', Variable.SCALAR_TYPE, 'lives-id');
    t.equal(first.created, true);
    t.equal(first.variable.id, 'lives-id');
    const again = ensureStageVariable(stage, 'Lives', Variable.SCALAR_TYPE, 'other-id');
    t.equal(again.created, false);
    t.equal(again.variable.id, 'lives-id');
    const list = ensureStageVariable(stage, 'Lives', Variable.LIST_TYPE);
    t.equal(list.created, true, 'same name, other type is a different variable');
    t.notEqual(list.variable.id, 'lives-id');
    vm.quit();
});

test('copyDefinitionBlocks: new block ids, same structure, variable ids kept', async t => {
    const vm = await loadedVm();
    await vm.codkidTeacherBlocks.setDefinitions(envelope([ADD_SCORE_V1]));
    const sprite = firstSprite(vm);
    const [found] = findHiddenDefinitions(sprite.blocks);
    const copy = copyDefinitionBlocks(sprite.blocks, found.topId);
    const byId = {};
    copy.forEach(block => {
        byId[block.id] = block;
    });

    t.equal(copy[0].opcode, 'procedures_definition');
    copy.forEach(block => {
        t.notOk(sprite.blocks.getBlock(block.id), `${block.opcode} has a new id`);
        if (block.next) t.ok(byId[block.next], `${block.opcode}.next is in the copy`);
        if (block.parent) t.ok(byId[block.parent], `${block.opcode}.parent is in the copy`);
    });
    const score = vm.runtime.getTargetForStage().lookupVariableByNameAndType('Score', Variable.SCALAR_TYPE);
    const change = copy.find(block => block.opcode === 'data_changevariableby');
    t.equal(change.fields.VARIABLE.id, score.id, 'variable field still points to the stage variable');
    t.equal(sprite.blocks.getBlock(found.topId).opcode, 'procedures_definition', 'source is not changed');
    vm.quit();
});

// ---------------------------------------------------------------- vm-hooks.js

test('teacherKeysOf: unique registry keys of teacher block calls only', t => {
    t.same(teacherKeysOf([
        {opcode: 'codkidLesson_walk_v1'},
        {opcode: 'codkidLesson_walk_v1'},
        {opcode: 'codkidLesson_walk_v2'},
        {opcode: 'motion_movesteps'},
        {opcode: 'codkidLesson_walk'},
        {opcode: 'codkidLesson_walk_v0'},
        null,
        {}
    ]).sort(), ['walk_v1', 'walk_v2']);
    t.same(teacherKeysOf([]), []);
    t.end();
});

test('PROJECT_CHANGED: many changes in one tick restore variables once', async t => {
    const vm = newVm();
    let calls = 0;
    vm.codkidTeacherBlocks.restoreVariables = () => {
        calls++;
        return false;
    };
    vm.runtime.emit('PROJECT_CHANGED');
    vm.runtime.emit('PROJECT_CHANGED');
    vm.runtime.emit('PROJECT_CHANGED');
    t.equal(calls, 0, 'not run synchronously');
    await Promise.resolve();
    await Promise.resolve();
    t.equal(calls, 1);
    vm.runtime.emit('PROJECT_CHANGED');
    await Promise.resolve();
    await Promise.resolve();
    t.equal(calls, 2, 'a later change runs again');
    vm.quit();
});
