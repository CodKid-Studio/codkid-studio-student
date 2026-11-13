/**
 * Input help popovers (S-05): the number pad and the word picker, next to the tapped input.
 * Tapping the backdrop closes without changes. "Type it" switches to the normal keyboard.
 */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, defineMessages, injectIntl, intlShape} from 'react-intl';

import {Button} from '../ui/components.jsx';
import ui from '../ui/tokens.css';
import {
    QUICK_NUMBERS,
    addWord,
    finishNumber,
    pressNumberKey,
    removeLastWord,
    startNumber
} from './input-logic';
import styles from './input-help.css';

const messages = defineMessages({
    numberTitle: {id: 'codkid.inputHelp.numberTitle', defaultMessage: 'Tap a number', description: 'Number pad'},
    wordTitle: {id: 'codkid.inputHelp.wordTitle', defaultMessage: 'Tap the words', description: 'Word picker'},
    ok: {id: 'codkid.inputHelp.ok', defaultMessage: 'OK', description: 'Use this value'},
    typeIt: {id: 'codkid.inputHelp.typeIt', defaultMessage: 'Type it', description: 'Use the keyboard'},
    delete: {id: 'codkid.inputHelp.delete', defaultMessage: 'Delete', description: 'Delete key label'},
    minus: {id: 'codkid.inputHelp.minus', defaultMessage: 'Minus', description: 'Minus key label'}
});

const WIDTH = 236;
const MARGIN = 8;

/**
 * Place the popover below the input (or above it when there is no room), inside the window.
 * @param {{left: number, top: number, bottom: number, width: number}} anchor - input rect.
 * @param {number} height - popover height.
 * @returns {{left: number, top: number}} position.
 */
const placePopover = (anchor, height) => {
    const viewWidth = window.innerWidth;
    const viewHeight = window.innerHeight;
    let left = anchor.left + (anchor.width / 2) - (WIDTH / 2);
    left = Math.max(MARGIN, Math.min(left, viewWidth - WIDTH - MARGIN));
    let top = anchor.bottom + MARGIN;
    if (top + height > viewHeight - MARGIN) top = anchor.top - height - MARGIN;
    top = Math.max(MARGIN, Math.min(top, viewHeight - height - MARGIN));
    return {left, top};
};

class InputHelpPopover extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            number: startNumber(props.value),
            phrase: '',
            position: {left: -9999, top: -9999}
        };
        [
            'handleBackdrop', 'handleKey', 'handleWord', 'handleDeleteWord', 'handleOk', 'handleTypeIt',
            'setRef', 'handleKeyDown'
        ].forEach(name => {
            this[name] = this[name].bind(this);
        });
    }
    componentDidMount () {
        this.place();
        if (this.element) this.element.focus();
    }
    place () {
        if (!this.element) return;
        this.setState({position: placePopover(this.props.anchor, this.element.offsetHeight)});
    }
    setRef (element) {
        this.element = element;
    }
    handleBackdrop () {
        this.props.onCancel();
    }
    handleKeyDown (event) {
        if (event.key === 'Escape') this.props.onCancel();
    }
    handleKey (event) {
        const key = event.currentTarget.getAttribute('data-key');
        this.setState(state => ({number: pressNumberKey(state.number, key, this.props.allow)}));
    }
    handleWord (event) {
        const word = event.currentTarget.getAttribute('data-word');
        this.setState(state => ({phrase: addWord(state.phrase, word)}));
    }
    handleDeleteWord () {
        this.setState(state => ({phrase: removeLastWord(state.phrase)}));
    }
    handleOk () {
        if (this.props.kind === 'number') this.props.onDone(finishNumber(this.state.number.text));
        else this.props.onDone(this.state.phrase);
    }
    handleTypeIt () {
        // Must run inside the tap, so iPad Safari opens the keyboard.
        this.props.onTypeIt();
    }
    renderKey (key, label, ariaLabel, disabled) {
        return (
            <button
                aria-label={ariaLabel}
                className={styles.key}
                data-key={key}
                data-testid={`codkid-numpad-${key}`}
                disabled={disabled}
                key={key}
                type="button"
                onClick={this.handleKey}
            >
                {label}
            </button>
        );
    }
    renderNumberPad () {
        const {allow, intl} = this.props;
        const {number} = this.state;
        return (
            <React.Fragment>
                <p className={styles.title}><FormattedMessage {...messages.numberTitle} /></p>
                <div
                    aria-live="polite"
                    className={styles.display}
                    data-testid="codkid-numpad-display"
                >
                    {number.text}
                </div>
                <div className={styles.chips}>
                    {QUICK_NUMBERS.filter(q => allow.negative || q[0] !== '-').map(q => (
                        <button
                            className={styles.chip}
                            data-key={`quick:${q}`}
                            data-testid={`codkid-numpad-quick-${q}`}
                            key={q}
                            type="button"
                            onClick={this.handleKey}
                        >
                            {q}
                        </button>
                    ))}
                </div>
                <div className={styles.keys}>
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => this.renderKey(k, k, k))}
                    {this.renderKey('-', '−', intl.formatMessage(messages.minus), !allow.negative)}
                    {this.renderKey('0', '0', '0')}
                    {this.renderKey('.', '.', '.', !allow.decimal)}
                    {this.renderKey('delete', '⌫', intl.formatMessage(messages.delete))}
                    <button
                        className={classNames(styles.key, styles.ok)}
                        data-testid="codkid-input-ok"
                        type="button"
                        onClick={this.handleOk}
                    >
                        <FormattedMessage {...messages.ok} />
                    </button>
                </div>
            </React.Fragment>
        );
    }
    renderWordPicker () {
        const {words} = this.props;
        const {phrase} = this.state;
        return (
            <React.Fragment>
                <p className={styles.title}><FormattedMessage {...messages.wordTitle} /></p>
                <div
                    aria-live="polite"
                    className={classNames(styles.display, styles.displayText)}
                    data-testid="codkid-word-display"
                >
                    {phrase}
                </div>
                <div className={styles.words}>
                    {words.map(word => (
                        <button
                            className={styles.word}
                            data-word={word}
                            key={word}
                            type="button"
                            onClick={this.handleWord}
                        >
                            {word}
                        </button>
                    ))}
                </div>
                <div className={styles.row}>
                    <button
                        className={styles.key}
                        disabled={!phrase}
                        type="button"
                        onClick={this.handleDeleteWord}
                    >
                        {'⌫'}
                    </button>
                    <button
                        className={classNames(styles.key, styles.ok)}
                        data-testid="codkid-input-ok"
                        disabled={!phrase}
                        type="button"
                        onClick={this.handleOk}
                    >
                        <FormattedMessage {...messages.ok} />
                    </button>
                </div>
            </React.Fragment>
        );
    }
    render () {
        const {kind} = this.props;
        return (
            <div className={ui.codkid}>
                <div
                    className={styles.backdrop}
                    data-testid="codkid-input-backdrop"
                    onClick={this.handleBackdrop}
                />
                <div
                    className={styles.popover}
                    data-testid={kind === 'number' ? 'codkid-number-pad' : 'codkid-word-picker'}
                    ref={this.setRef}
                    role="dialog"
                    style={this.state.position}
                    tabIndex={-1}
                    onKeyDown={this.handleKeyDown}
                >
                    {kind === 'number' ? this.renderNumberPad() : this.renderWordPicker()}
                    <Button
                        className={styles.typeIt}
                        data-testid="codkid-input-type-it"
                        onClick={this.handleTypeIt}
                    >
                        <FormattedMessage {...messages.typeIt} />
                    </Button>
                </div>
            </div>
        );
    }
}

InputHelpPopover.propTypes = {
    allow: PropTypes.shape({decimal: PropTypes.bool, negative: PropTypes.bool}),
    anchor: PropTypes.shape({
        bottom: PropTypes.number,
        left: PropTypes.number,
        top: PropTypes.number,
        width: PropTypes.number
    }).isRequired,
    intl: intlShape.isRequired,
    kind: PropTypes.oneOf(['number', 'text']).isRequired,
    onCancel: PropTypes.func.isRequired,
    onDone: PropTypes.func.isRequired,
    onTypeIt: PropTypes.func.isRequired,
    value: PropTypes.string,
    words: PropTypes.arrayOf(PropTypes.string)
};

InputHelpPopover.defaultProps = {
    allow: {decimal: true, negative: true},
    words: []
};

export {placePopover};
export default injectIntl(InputHelpPopover);
