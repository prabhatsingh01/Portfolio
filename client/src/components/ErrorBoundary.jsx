import { Component } from 'react';

// A bug in one screen shows a recovery message instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="p-10 text-center" role="alert">
        <p className="mb-5">Something went wrong while showing this page.</p>
        <button className="btn-primary" onClick={() => window.location.assign('/')}>Reload the website</button>
      </div>
    );
  }
}
