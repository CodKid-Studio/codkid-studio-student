/**
 * Share my work in the class gallery (S-11): pick two words for the title, then Share.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import {FIRST_WORDS, SECOND_WORDS} from './title-words';
import Icon from '../brand/icon.jsx';
import SectionTitle from '../brand/section-title.jsx';
import styles from './gallery.css';

const describe = 'Share a work in the class gallery (CodKid)';
const messages = defineMessages({
    name: {id: 'codkid.share.name', defaultMessage: 'Name your game. Tap two words.', description: describe},
    share: {id: 'codkid.share.share', defaultMessage: 'Share', description: describe},
    sharing: {id: 'codkid.share.sharing', defaultMessage: 'Sharing…', description: describe},
    failed: {id: 'codkid.share.failed', defaultMessage: 'It did not work. Try again.', description: describe}
});

class ShareWork extends React.Component {
    constructor (props) {
        super(props);
        this.state = {busy: false, failed: false, first: null, second: null};
        this.mounted = false;
        this.handleFirst = this.handleFirst.bind(this);
        this.handleSecond = this.handleSecond.bind(this);
        this.handleShare = this.handleShare.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
    }
    componentWillUnmount () {
        this.mounted = false;
    }
    handleFirst (e) {
        this.setState({first: e.currentTarget.getAttribute('data-word')});
    }
    handleSecond (e) {
        this.setState({second: e.currentTarget.getAttribute('data-word')});
    }
    handleShare () {
        const {first, second} = this.state;
        this.setState({busy: true, failed: false});
        this.props.onShare(`${first} ${second}`).then(
            () => this.mounted && this.setState({busy: false}),
            () => this.mounted && this.setState({busy: false, failed: true})
        );
    }
    renderWords (words, picked, onClick) {
        return (
            <div className={styles.words}>
                {words.map(word => (
                    <button
                        aria-pressed={word === picked}
                        className={styles.word}
                        data-word={word}
                        key={word}
                        type="button"
                        onClick={onClick}
                    >{word}</button>
                ))}
            </div>
        );
    }
    render () {
        const {busy, failed, first, second} = this.state;
        return (
            <section className={styles.share}>
                <SectionTitle><FormattedMessage {...messages.name} /></SectionTitle>
                {this.renderWords(FIRST_WORDS, first, this.handleFirst)}
                {this.renderWords(SECOND_WORDS, second, this.handleSecond)}
                {failed ? (
                    <p role="alert">
                        <Icon name="cross" />{' '}
                        <FormattedMessage {...messages.failed} />
                    </p>
                ) : null}
                <button
                    className={styles.shareButton}
                    disabled={busy || !first || !second}
                    type="button"
                    onClick={this.handleShare}
                ><FormattedMessage {...(busy ? messages.sharing : messages.share)} /></button>
            </section>
        );
    }
}

ShareWork.propTypes = {
    onShare: PropTypes.func.isRequired // (title) => Promise
};

export default ShareWork;
