/**
 * CodKid input help (S-05): when a child taps a number or text input on a block (teacher-block
 * inputs too), show the number pad or the word picker instead of the iPad keyboard.
 * "Type it" opens the normal editor (keyboard).
 *
 * How: wrap scratch-blocks' `showEditor_` of FieldNumber and FieldTextInput. Only plain number
 * and text fields are changed (not angle, dropdown, note, …), only on touch, and only when the
 * student app enabled it (`enableInputHelp`), so the upstream playground is unchanged.
 * Hook point: containers/blocks.jsx calls installInputHelp(ScratchBlocks) (marked `// CodKid:`).
 * The new value goes through `field.setValue`, which fires the normal Blockly change event, so
 * the VM is updated exactly as when typing.
 */
import React from 'react';
import ReactDOM from 'react-dom';
import {IntlProvider} from 'react-intl';

import log from '../../lib/log';
import {DEFAULT_WORDS, normalizeWords} from './input-logic';
import InputHelpPopover from './popover.jsx';

const state = {
    enabled: false,
    words: DEFAULT_WORDS.slice(),
    container: null,
    installedOn: null
};

/** The student app turns input help on (render-student-app.jsx). */
const enableInputHelp = () => {
    state.enabled = true;
};

/**
 * @param {*} words - the lesson's word list, or undefined for the default list.
 */
const setInputHelpWords = words => {
    state.words = normalizeWords(words);
};

const closePopover = () => {
    if (!state.container) return;
    ReactDOM.unmountComponentAtNode(state.container);
    state.container.remove();
    state.container = null;
};

/**
 * Open the number pad / word picker for a field.
 * @param {object} field - the scratch-blocks field.
 * @param {string} kind - number or text.
 * @param {function} typeIt - opens the normal editor.
 * @param {object} ScratchBlocks - the scratch-blocks instance.
 */
const openPopover = (field, kind, typeIt, ScratchBlocks) => {
    closePopover();
    if (ScratchBlocks.WidgetDiv) ScratchBlocks.WidgetDiv.hide();
    if (ScratchBlocks.DropDownDiv) ScratchBlocks.DropDownDiv.hideWithoutAnimation();
    const root = field.getSvgRoot && field.getSvgRoot();
    const rect = root ? root.getBoundingClientRect() : {left: 0, top: 0, bottom: 0, width: 0};
    const handleDone = value => {
        closePopover();
        try {
            const valid = typeof field.callValidator === 'function' ? field.callValidator(value) : value;
            if (valid !== null && typeof valid !== 'undefined') field.setValue(String(valid));
        } catch (error) {
            log.warn('CodKid input help: could not set the value', error);
        }
    };
    const handleTypeIt = () => {
        closePopover();
        typeIt();
    };
    state.container = document.createElement('div');
    state.container.setAttribute('data-codkid', 'input-help');
    document.body.appendChild(state.container);
    /* eslint-disable react/jsx-no-bind */
    ReactDOM.render(
        <IntlProvider
            locale="en"
            messages={{}}
        >
            <InputHelpPopover
                allow={{decimal: field.decimalAllowed_ !== false, negative: field.negativeAllowed_ !== false}}
                anchor={{left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width}}
                kind={kind}
                value={String(field.getValue())}
                words={state.words}
                onCancel={closePopover}
                onDone={handleDone}
                onTypeIt={handleTypeIt}
            />
        </IntlProvider>,
        state.container
    );
    /* eslint-enable react/jsx-no-bind */
};

/**
 * Install input help on a scratch-blocks instance (once). Does nothing unless enabled.
 * @param {object} ScratchBlocks - the scratch-blocks instance (Blockly namespace).
 * @returns {function} call it to uninstall.
 */
const installInputHelp = ScratchBlocks => {
    if (!state.enabled || !ScratchBlocks || !ScratchBlocks.FieldNumber || !ScratchBlocks.FieldTextInput ||
        state.installedOn === ScratchBlocks) {
        return () => {};
    }
    const {FieldNumber, FieldTextInput} = ScratchBlocks;
    const numberEditor = FieldNumber.prototype.showEditor_;
    const textEditor = FieldTextInput.prototype.showEditor_;

    FieldNumber.prototype.showEditor_ = function (...args) {
        if (this.constructor !== FieldNumber || !this.useTouchInteraction_) return numberEditor.apply(this, args);
        openPopover(this, 'number', () => {
            // Without the touch flag, scratch-blocks opens the text editor with the keyboard.
            this.useTouchInteraction_ = false;
            numberEditor.apply(this, args);
        }, ScratchBlocks);
    };
    FieldTextInput.prototype.showEditor_ = function (...args) {
        if (this.constructor !== FieldTextInput || !this.useTouchInteraction_) return textEditor.apply(this, args);
        openPopover(this, 'text', () => textEditor.apply(this, args), ScratchBlocks);
    };
    state.installedOn = ScratchBlocks;

    return () => {
        FieldNumber.prototype.showEditor_ = numberEditor;
        FieldTextInput.prototype.showEditor_ = textEditor;
        state.installedOn = null;
        closePopover();
    };
};

export {closePopover, enableInputHelp, installInputHelp, setInputHelpWords};
