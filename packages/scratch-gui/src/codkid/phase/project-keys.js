/**
 * Which keyboard keys a project uses, so the key pad can offer them on an iPad without a keyboard.
 */
const SPECIAL_KEYS = {
    'left arrow': {key: 'ArrowLeft', icon: 'left', label: '←'},
    'up arrow': {key: 'ArrowUp', icon: 'up', label: '↑'},
    'down arrow': {key: 'ArrowDown', icon: 'down', label: '↓'},
    'right arrow': {key: 'ArrowRight', icon: 'right', label: '→'},
    'space': {key: ' ', label: 'Space'},
    'enter': {key: 'Enter', label: 'Enter'}
};
const ORDER = Object.keys(SPECIAL_KEYS);
const KEY_OPCODES = ['event_whenkeypressed', 'sensing_keyoptions'];

const rank = name => (ORDER.includes(name) ? ORDER.indexOf(name) : ORDER.length);

/**
 * @param {object} vm - the VM with the project
 * @returns {Array<{name: string, key: string, label: string, icon: ?string}>} keys; `key` is a KeyboardEvent.key
 */
const getProjectKeys = vm => {
    const names = new Set();
    vm.runtime.targets.forEach(target => {
        const blocks = target.blocks._blocks;
        Object.keys(blocks).forEach(id => {
            const {opcode, fields} = blocks[id];
            if (KEY_OPCODES.includes(opcode) && fields.KEY_OPTION) names.add(fields.KEY_OPTION.value);
        });
    });
    names.delete('any');
    return Array.from(names)
        .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
        .map(name => ({name, ...(SPECIAL_KEYS[name] || {key: name, label: name.toUpperCase()})}));
};

export default getProjectKeys;
