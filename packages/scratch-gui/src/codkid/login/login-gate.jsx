/**
 * Shows the student login screen (S-01) first, and renders its children (the editor) only after
 * a successful login. The editor (and its VM) is not created before that.
 *
 * The login screen sits outside the GUI's LocalizationHOC, so it gets its own IntlProvider.
 * Student screens are English (CodKid product rule).
 */
import PropTypes from 'prop-types';
import React from 'react';
import {IntlProvider} from 'react-intl';

import LoginScreen from './login-screen.jsx';
import {getLoginSource} from './login-source';
import {getSession, setSession, shouldShowLogin, subscribeSession} from './session';

const defaultEnabled = () => typeof window === 'object' && shouldShowLogin({
    search: window.location.search,
    webdriver: !!(window.navigator && window.navigator.webdriver)
});

class LoginGate extends React.Component {
    constructor (props) {
        super(props);
        const enabled = typeof props.enabled === 'boolean' ? props.enabled : defaultEnabled();
        this.state = {loggedIn: !enabled || !!getSession()};
        this.enabled = enabled;
        this.handleLogin = this.handleLogin.bind(this);
    }
    componentDidMount () {
        // clearSession() brings the login back, for example when the session ran out.
        this.unsubscribe = subscribeSession(session => {
            if (!session && this.enabled) this.setState({loggedIn: false});
        });
    }
    componentWillUnmount () {
        this.unsubscribe();
    }
    handleLogin (result) {
        setSession(result);
        this.setState({loggedIn: true});
    }
    render () {
        if (this.state.loggedIn) return this.props.children;
        return (
            <IntlProvider
                locale="en"
                messages={{}}
            >
                <LoginScreen
                    card={this.props.card}
                    source={this.props.source || getLoginSource()}
                    onLogin={this.handleLogin}
                />
            </IntlProvider>
        );
    }
}

LoginGate.propTypes = {
    card: PropTypes.object, // from a login card's QR code (login-link.js)
    children: PropTypes.node,
    enabled: PropTypes.bool, // default: from the URL and the browser (session.js shouldShowLogin)
    source: PropTypes.object // default: getLoginSource()
};

export default LoginGate;
