/**
 * Guards for the 44px tap targets of the stage controls (product rule: tap targets 44px or larger).
 *
 * PR #8 changed upstream CSS so that Go, Stop, the full screen button and the stage size toggle
 * buttons are 44px. Nothing checked it: a merge from upstream, or a later style change, could put
 * them back to 32-34px and every other test would still pass.
 *
 * Two parts:
 * 1. The CSS: every rule that sizes the button class must give 44px or more (base, :active,
 *    :first-child, media queries, ...). The app uses `box-sizing: border-box` everywhere and the
 *    default root font size (1rem = 16px), so `width` is the size of the tap area.
 * 2. The wiring: the component puts that class on the element that handles the tap. CSS imports
 *    are mapped to an empty object in jest, so for this file the style mock returns the class name.
 */
import fs from 'fs';
import path from 'path';
import postcss from 'postcss';
import React from 'react';
import {Provider} from 'react-redux';
import configureStore from 'redux-mock-store';
import {mount} from 'enzyme';
import VM from '@scratch/scratch-vm';

import {mountWithIntl} from '../../helpers/intl-helpers.jsx';
import GreenFlag from '../../../src/components/green-flag/green-flag.jsx';
import StopAll from '../../../src/components/stop-all/stop-all.jsx';
import ToggleButtons from '../../../src/components/toggle-buttons/toggle-buttons.jsx';
import StageHeader from '../../../src/components/stage-header/stage-header.jsx';

// CSS modules: `styles.greenFlag` → 'greenFlag', so the class on each element can be checked.
jest.mock('../../__mocks__/styleMock.js', () => new Proxy({}, {
    get: (target, key) => (key === '__esModule' ? false : key)
}));

// The real Controls container needs a VM with a runtime; the stage header test does not.
jest.mock('../../../src/containers/controls.jsx', () => () => null);

const MIN_TAP_PX = 44;
const ROOT_FONT_PX = 16;
const SRC = path.join(__dirname, '../../../src/components');

const TARGETS = [
    {file: 'green-flag/green-flag.css', className: 'green-flag', label: 'Go (green flag)'},
    {file: 'stop-all/stop-all.css', className: 'stop-all', label: 'Stop'},
    {file: 'stage-header/stage-header.css', className: 'stage-button', label: 'Full screen'},
    {file: 'toggle-buttons/toggle-buttons.css', className: 'button', label: 'Stage size toggles'}
];

const SIZE_PROPS = ['width', 'height', 'min-width', 'min-height', 'max-width', 'max-height'];

/**
 * @param {string} value - a CSS length: px, rem, or calc() of px and rem terms added together.
 * @returns {?number} the length in px, or null when the value cannot be read.
 */
const toPx = value => {
    const term = /^\s*(-?\d*\.?\d+)(px|rem)\s*$/;
    const one = text => {
        const match = term.exec(text);
        if (!match) return null;
        return parseFloat(match[1]) * (match[2] === 'rem' ? ROOT_FONT_PX : 1);
    };
    const calc = /^calc\((.*)\)$/.exec(value.trim());
    if (!calc) return one(value);
    const parts = calc[1].split('+').map(one);
    return parts.some(part => part === null) ? null : parts.reduce((sum, part) => sum + part, 0);
};

/**
 * Does this selector style the element with the class itself (not a child of it, and not a
 * longer class name such as `.stage-button-icon`)?
 * @param {string} selector - one selector of a rule.
 * @param {string} className - the class, without the dot.
 * @returns {boolean} whether the last compound selector has the class.
 */
const targetsClass = (selector, className) => {
    const compounds = selector.trim().split(/\s*[\s>+~]\s*/);
    const last = compounds[compounds.length - 1].replace(/::?[a-z-]+(\([^)]*\))?/g, '');
    return new RegExp(`\\.${className}(?![\\w-])`).test(last) &&
        !/::before|::after/.test(compounds[compounds.length - 1]);
};

const sizeDeclarations = (file, className) => {
    const root = postcss.parse(fs.readFileSync(path.join(SRC, file), 'utf8'));
    const found = [];
    root.walkRules(rule => {
        const selectors = rule.selectors.filter(selector => targetsClass(selector, className));
        if (selectors.length === 0) return;
        rule.walkDecls(decl => {
            if (SIZE_PROPS.indexOf(decl.prop) >= 0) {
                found.push({selector: selectors.join(', '), prop: decl.prop, value: decl.value});
            }
        });
    });
    return found;
};

describe('CodKid tap targets: the CSS sizes stage controls 44px or larger', () => {
    test('the value reader understands the units used here', () => {
        expect(toPx('44px')).toBe(44);
        expect(toPx('2.75rem')).toBe(44);
        expect(toPx('calc(2rem + 2px)')).toBe(34);
        expect(toPx('100%')).toBeNull();
    });

    test('the selector check matches the element, not its children or longer class names', () => {
        expect(targetsClass('.button', 'button')).toBe(true);
        expect(targetsClass('.disabled .button', 'button')).toBe(true);
        expect(targetsClass('[dir="rtl"] .button:last-child', 'button')).toBe(true);
        expect(targetsClass('.button > img', 'button')).toBe(false);
        expect(targetsClass('.button:focus::before', 'button')).toBe(false);
        expect(targetsClass('.stage-button-icon', 'stage-button')).toBe(false);
    });

    TARGETS.forEach(({file, className, label}) => {
        test(`${label}: .${className} in ${file}`, () => {
            const declarations = sizeDeclarations(file, className);
            const props = declarations.map(decl => decl.prop);
            // The base rule must set both sizes, so the size never falls back to the icon size.
            expect(props).toContain('width');
            expect(props).toContain('height');
            declarations.forEach(decl => {
                const px = toPx(decl.value);
                const where = `${decl.selector} { ${decl.prop}: ${decl.value} }`;
                // Fail loudly on a value this test cannot read, instead of skipping it.
                expect({where, px: px === null ? 'unreadable' : px >= MIN_TAP_PX})
                    .toEqual({where, px: true});
            });
        });
    });
});

describe('CodKid tap targets: the sized class is on the element that takes the tap', () => {
    test('Go and Stop', () => {
        const onClick = jest.fn();
        const flag = mount(<GreenFlag onClick={onClick} />).find('img');
        expect(flag.prop('className').split(' ')).toContain('greenFlag');
        flag.simulate('click');
        const stop = mount(<StopAll onClick={onClick} />).find('img');
        expect(stop.prop('className').split(' ')).toContain('stopAll');
        stop.simulate('click');
        expect(onClick).toHaveBeenCalledTimes(2);
    });

    test('toggle buttons', () => {
        const small = jest.fn();
        const buttons = mount(
            <ToggleButtons
                buttons={[
                    {title: 'Small', icon: 'small.svg', handleClick: small},
                    {title: 'Large', icon: 'large.svg', handleClick: jest.fn()}
                ]}
            />
        ).find('button');
        expect(buttons).toHaveLength(2);
        buttons.forEach(button => expect(button.prop('className')).toBe('button'));
        buttons.first().simulate('click');
        expect(small).toHaveBeenCalled();
    });

    const mountHeader = props => mountWithIntl(
        <Provider store={configureStore()({scratchGui: {stageSize: {stageSize: 'large'}}})}>
            <StageHeader
                isPlayerOnly={false}
                showBranding={false}
                vm={new VM()}
                onKeyPress={jest.fn()}
                onSetStageLarge={jest.fn()}
                onSetStageSmall={jest.fn()}
                onSetStageUnFull={jest.fn()}
                {...props}
            />
        </Provider>
    );

    test('stage header: full screen button and stage size toggles', () => {
        const onSetStageFull = jest.fn();
        const header = mountHeader({isFullScreen: false, onSetStageFull});
        const full = header.find('.stageButton').hostNodes();
        expect(full).toHaveLength(1);
        full.simulate('click');
        expect(onSetStageFull).toHaveBeenCalled();
        expect(header.find('button.button')).toHaveLength(2);
    });

    test('stage header in full screen: the exit button', () => {
        const onSetStageUnFull = jest.fn();
        const header = mountHeader({isFullScreen: true, onSetStageFull: jest.fn(), onSetStageUnFull});
        const exit = header.find('.stageButton').hostNodes();
        expect(exit).toHaveLength(1);
        exit.simulate('click');
        expect(onSetStageUnFull).toHaveBeenCalled();
    });
});
