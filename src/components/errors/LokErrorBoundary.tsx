import React, { Suspense, lazy } from 'react';

const LazyErrorView = lazy(() =>
  import('./ErrorPage').then((m) => ({ default: m.ErrorView }))
);

interface LokErrorBoundaryState {
  hasError: boolean;
}

export class LokErrorBoundary extends React.Component<
  { children: React.ReactNode },
  LokErrorBoundaryState
> {
  state: LokErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): LokErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <Suspense fallback={null}>
          <LazyErrorView
            variant="application"
            onRetry={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
          />
        </Suspense>
      );
    }
    return this.props.children;
  }
}
