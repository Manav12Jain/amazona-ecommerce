import React from 'react';

// Limit a third-party failure to the widget, including scripts that never
// finish loading or throw while mounting their React components.
export default class ExternalWidget extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidMount() {
    this.timer = setTimeout(this.fail, 12000);
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  ready = () => clearTimeout(this.timer);

  fail = () => {
    clearTimeout(this.timer);
    this.setState({ failed: true });
  };

  render() {
    return this.state.failed ? this.props.fallback : this.props.children(this.ready, this.fail);
  }
}
