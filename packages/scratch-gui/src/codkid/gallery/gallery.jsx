/**
 * Class gallery (S-12): play the works of the class and give one GOOD, one LIKE and one BEST stamp.
 * No comments. Tapping a given stamp takes it back; on another work it moves there.
 */
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import cordyUrl from '../../../../../codkid-assets/characters/cordy.svg';
import Icon from '../brand/icon.jsx';
import SectionTitle from '../brand/section-title.jsx';
import LessonScreen from '../screens/lesson-screen.jsx';
import ShareWork from './share-work.jsx';
import styles from './gallery.css';

const POLL_MS = 10000;

const describe = 'Class gallery (CodKid)';
const messages = defineMessages({
    title: {id: 'codkid.gallery.title', defaultMessage: 'Class gallery', description: describe},
    loading: {id: 'codkid.gallery.loading', defaultMessage: 'Loading…', description: describe},
    games: {id: 'codkid.gallery.games', defaultMessage: 'Play the games', description: describe},
    empty: {id: 'codkid.gallery.empty', defaultMessage: 'No games yet. Share yours!', description: describe},
    offline: {id: 'codkid.gallery.offline', defaultMessage: 'Can\'t connect. Wait a little.', description: describe},
    play: {id: 'codkid.gallery.play', defaultMessage: 'Play', description: describe},
    mine: {id: 'codkid.gallery.mine', defaultMessage: 'My game', description: describe},
    good: {id: 'codkid.gallery.good', defaultMessage: 'GOOD', description: describe},
    like: {id: 'codkid.gallery.like', defaultMessage: 'LIKE', description: describe},
    best: {id: 'codkid.gallery.best', defaultMessage: 'BEST', description: describe}
});

const STAMPS = ['good', 'like', 'best']; // also the names of their icons

const pathOf = url => (url || '').split('?')[0];

/**
 * Every answer has newly signed thumbnail URLs. Keep the old URL of an unchanged picture, so 30
 * iPads do not download all pictures again every 10 seconds.
 * @param {Array<object>} works - the new list
 * @param {?Array<object>} previous - the list on the screen
 * @returns {Array<object>} the new list
 */
const keepThumbnails = (works, previous) => works.map(work => {
    const old = (previous || []).find(({id}) => id === work.id);
    return old && pathOf(old.thumbnailUrl) === pathOf(work.thumbnailUrl) ?
        {...work, thumbnailUrl: old.thumbnailUrl} : work;
});

class Gallery extends React.Component {
    constructor (props) {
        super(props);
        this.state = {busy: false, myStamps: {}, offline: false, works: null};
        this.mounted = false;
        this.timer = null;
        this.handlePlay = this.handlePlay.bind(this);
        this.handleShare = this.handleShare.bind(this);
        this.handleStamp = this.handleStamp.bind(this);
        this.poll = this.poll.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        this.poll();
    }
    componentWillUnmount () {
        this.mounted = false;
        clearTimeout(this.timer);
    }
    poll () {
        clearTimeout(this.timer);
        return this.refresh().then(() => {
            clearTimeout(this.timer);
            if (this.mounted) this.timer = setTimeout(this.poll, this.props.pollMs);
        });
    }
    refresh () {
        return this.props.api.getGallery().then(
            ({works, myStamps}) => {
                if (!this.mounted) return;
                this.setState(state => ({
                    myStamps,
                    offline: false,
                    works: keepThumbnails(works, state.works)
                }));
            },
            () => {
                if (this.mounted) this.setState({offline: true});
            }
        );
    }
    handlePlay (e) {
        const id = e.currentTarget.getAttribute('data-work');
        this.props.onPlay(this.state.works.find(work => work.id === id));
    }
    handleShare (title) {
        return this.props.onShare(title).then(() => this.poll());
    }
    handleStamp (e) {
        const kind = e.currentTarget.getAttribute('data-stamp');
        const id = e.currentTarget.getAttribute('data-work');
        this.setState({busy: true});
        this.props.api.giveStamp(kind, this.state.myStamps[kind] === id ? null : id)
            .then(() => this.poll(), () => this.mounted && this.setState({offline: true}))
            .then(() => this.mounted && this.setState({busy: false}));
    }
    renderWork (work) {
        const {busy, myStamps} = this.state;
        return (
            <li
                className={styles.work}
                key={work.id}
            >
                <img
                    alt=""
                    className={styles.thumbnail}
                    draggable={false}
                    src={work.thumbnailUrl || cordyUrl}
                />
                <p className={styles.workTitle}>{work.title}</p>
                <p className={styles.author}>
                    <span
                        aria-hidden="true"
                        className={styles.dot}
                        style={{backgroundColor: work.displayColor}}
                    />
                    {work.mine ? <FormattedMessage {...messages.mine} /> : work.firstName}
                </p>
                <button
                    className={styles.play}
                    data-work={work.id}
                    type="button"
                    onClick={this.handlePlay}
                >
                    <Icon name="play" />{' '}
                    <FormattedMessage {...messages.play} />
                </button>
                <div className={styles.stamps}>
                    {STAMPS.map(kind => (
                        <button
                            aria-pressed={myStamps[kind] === work.id}
                            className={styles.stamp}
                            data-stamp={kind}
                            data-work={work.id}
                            disabled={busy || work.mine}
                            key={kind}
                            type="button"
                            onClick={this.handleStamp}
                        >
                            <span className={styles.stampIcon}>
                                <Icon name={kind} />
                                {myStamps[kind] === work.id ? <Icon name="check" /> : null}
                            </span>
                            <FormattedMessage {...messages[kind]} />
                            <span className={styles.count}>{work.stamps[kind]}</span>
                        </button>
                    ))}
                </div>
            </li>
        );
    }
    render () {
        const {shareQuestion} = this.props;
        const {offline, works} = this.state;
        return (
            <LessonScreen title={<FormattedMessage {...messages.title} />}>
                {shareQuestion ? <p className={styles.question}>{shareQuestion}</p> : null}
                {offline ? (
                    <p
                        className={styles.note}
                        role="alert"
                    ><FormattedMessage {...messages.offline} /></p>
                ) : null}
                {!works && !offline ? (
                    <p className={styles.note}><FormattedMessage {...messages.loading} /></p>
                ) : null}
                {works && !works.some(work => work.mine) ? <ShareWork onShare={this.handleShare} /> : null}
                {works && !works.length ? (
                    <p className={styles.note}><FormattedMessage {...messages.empty} /></p>
                ) : null}
                {works && works.length ? (
                    <SectionTitle><FormattedMessage {...messages.games} /></SectionTitle>
                ) : null}
                <ul className={styles.works}>{(works || []).map(work => this.renderWork(work))}</ul>
            </LessonScreen>
        );
    }
}

Gallery.propTypes = {
    api: PropTypes.shape({
        getGallery: PropTypes.func.isRequired,
        giveStamp: PropTypes.func.isRequired
    }).isRequired,
    onPlay: PropTypes.func.isRequired, // (work)
    onShare: PropTypes.func.isRequired, // (title) => Promise
    pollMs: PropTypes.number,
    shareQuestion: PropTypes.string
};

Gallery.defaultProps = {
    pollMs: POLL_MS
};

export {Gallery as default, keepThumbnails};
