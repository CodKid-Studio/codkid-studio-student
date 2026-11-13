/**
 * QR login card scanner (S-01). Reads the card with the camera and hands the card's
 * `?tenant&class&student` to the login screen. The child still taps the 3 pictures.
 *
 * The camera needs HTTPS (or localhost). Without it, the modal says to use the iPad's Camera app,
 * which opens the card URL directly.
 */
import jsQR from 'jsqr';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage, injectIntl, intlShape} from 'react-intl';

import {parseLoginCard} from '../config/runtime-config';
import {Modal} from '../ui/components.jsx';
import messages from './messages';
import styles from './login.css';

const SCAN_INTERVAL_MS = 200;

const canUseCamera = () => typeof navigator === 'object' && !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function';

class QrScanner extends React.Component {
    constructor (props) {
        super(props);
        this.state = {problem: canUseCamera() ? null : 'noCamera'};
        this.setVideo = this.setVideo.bind(this);
        this.scan = this.scan.bind(this);
    }
    componentDidMount () {
        if (this.state.problem) return;
        navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}, audio: false})
            .then(stream => {
                if (this.unmounted) {
                    stream.getTracks().forEach(track => track.stop());
                    return;
                }
                this.stream = stream;
                this.video.srcObject = stream;
                this.video.setAttribute('playsinline', 'true'); // iPad Safari: no full screen
                return this.video.play().then(() => {
                    this.timer = setInterval(this.scan, SCAN_INTERVAL_MS);
                });
            })
            .catch(() => {
                if (!this.unmounted) this.setState({problem: 'noCamera'});
            });
    }
    componentWillUnmount () {
        this.unmounted = true;
        clearInterval(this.timer);
        if (this.stream) this.stream.getTracks().forEach(track => track.stop());
    }
    setVideo (element) {
        this.video = element;
    }
    scan () {
        const video = this.video;
        if (!video || video.readyState < 2 || !video.videoWidth) return;
        if (!this.canvas) this.canvas = document.createElement('canvas');
        const scale = Math.min(1, 640 / video.videoWidth);
        const width = Math.round(video.videoWidth * scale);
        const height = Math.round(video.videoHeight * scale);
        this.canvas.width = width;
        this.canvas.height = height;
        const context = this.canvas.getContext('2d');
        context.drawImage(video, 0, 0, width, height);
        const code = jsQR(context.getImageData(0, 0, width, height).data, width, height, {
            inversionAttempts: 'dontInvert'
        });
        if (!code) return;
        const card = parseLoginCard(code.data);
        if (card) {
            clearInterval(this.timer);
            this.props.onCard(card);
        } else if (this.state.problem !== 'notCard') {
            this.setState({problem: 'notCard'});
        }
    }
    render () {
        const {intl, onClose} = this.props;
        const {problem} = this.state;
        return (
            <Modal
                testId="codkid-qr-scanner"
                title={intl.formatMessage(messages.scanTitle)}
                onClose={onClose}
            >
                <p
                    aria-live="polite"
                    className={styles.help}
                >
                    {problem === 'noCamera' ? <FormattedMessage {...messages.scanNoCamera} /> : null}
                    {problem === 'notCard' ? <FormattedMessage {...messages.scanNotCard} /> : null}
                    {problem ? null : <FormattedMessage {...messages.scanHelp} />}
                </p>
                {problem === 'noCamera' ? null : (
                    <video
                        muted
                        playsInline
                        className={styles.scannerVideo}
                        ref={this.setVideo}
                    />
                )}
            </Modal>
        );
    }
}

QrScanner.propTypes = {
    intl: intlShape.isRequired,
    onCard: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired
};

export default injectIntl(QrScanner);
