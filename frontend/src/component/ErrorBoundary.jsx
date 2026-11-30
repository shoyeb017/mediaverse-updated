import React from 'react';
export default class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) { console.error('Page rendering failed:', error, info.componentStack); }
  render() {
    if (this.state.failed) return <main className="page-status" role="alert"><h1>This page could not be displayed</h1><p>Your saved data has not been changed.</p><button onClick={() => window.location.reload()}>Reload page</button></main>;
    return this.props.children;
  }
}
