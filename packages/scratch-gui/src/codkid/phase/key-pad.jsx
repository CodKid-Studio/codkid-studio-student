/**
 * On-screen keys for playing a game on an iPad. Holding a key repeats it, like a real keyboard.
 */
import PropTypes from 'prop-types';
import React from 'react';

import Icon from '../brand/icon.jsx';
import styles from './key-pad.css';

const REPEAT_DELAY_MS = 300;
const REPEAT_MS = 60;

class KeyPad extends React.Component {
    constructor (props) {
        super(props);
        this.held = {}; // key → timer
        this.handleDown = this.handleDown.bind(this);
        this.handleUp = this.handleUp.bind(this);
    }
    componentWillUnmount () {
        Object.keys(this.held).forEach(key => this.release(key));
    }
    press (key) {
        this.props.onKey({key, isDown: true});
    }
    release (key) {
        if (!(key in this.held)) return;
        clearTimeout(this.held[key]);
        delete this.held[key];
        this.props.onKey({key, isDown: false});
    }
    handleDown (e) {
        const key = e.currentTarget.getAttribute('data-key');
        if (key in this.held) return;
        const repeat = () => {
            this.press(key);
            this.held[key] = setTimeout(repeat, REPEAT_MS);
        };
        this.press(key);
        this.held[key] = setTimeout(repeat, REPEAT_DELAY_MS);
    }
    handleUp (e) {
        this.release(e.currentTarget.getAttribute('data-key'));
    }
    render () {
        return (
            <div className={this.props.compact ? styles.compact : styles.pad}>
                {this.props.keys.map(({icon, key, label, name}) => (
                    <button
                        aria-label={name}
                        className={styles.key}
                        data-key={key}
                        key={key}
                        type="button"
                        onPointerCancel={this.handleUp}
                        onPointerDown={this.handleDown}
                        onPointerLeave={this.handleUp}
                        onPointerUp={this.handleUp}
                    >{icon ? <Icon name={icon} /> : label}</button>
                ))}
            </div>
        );
    }
}

KeyPad.propTypes = {
    compact: PropTypes.bool, // a lower row, below the editor
    keys: PropTypes.arrayOf(PropTypes.shape({
        icon: PropTypes.string, // a name of brand/icon.jsx, instead of the label
        key: PropTypes.string.isRequired,
        label: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired
    })).isRequired,
    onKey: PropTypes.func.isRequired // ({key, isDown}), the VM's keyboard data
};

export default KeyPad;
