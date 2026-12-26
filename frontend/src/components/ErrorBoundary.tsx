import { Component, type ErrorInfo, type ReactNode } from 'react';
import { safeRemoveItem } from '../utils/safeStorage';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Global React Error Boundary using strictly inline styles so it ALWAYS renders cleanly
 * even on older browsers where Tailwind v4 CSS rules (oklch / color-mix / @layer) may not apply.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error && error.message ? String(error.message).slice(0, 220) : 'Unexpected rendering error.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    try {
      console.error('AUREVIA ErrorBoundary caught error:', error, info.componentStack);
    } catch {
      // ignore console issues on restricted WebViews
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    ['aurevia-convs', 'aurevia-moods', 'aurevia-habits', 'aurevia-swarm-settings', 'aurevia-arena-config'].forEach(
      (k) => safeRemoveItem(k),
    );
    window.location.reload();
  };

  public render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        style={{
          minHeight: '100vh',
          width: '100%',
          backgroundColor: '#070C17',
          color: '#F1F5F9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          boxSizing: 'border-box',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '460px',
            backgroundColor: '#0E1626',
            border: '1px solid rgba(245,196,81,0.35)',
            borderRadius: '20px',
            padding: '28px 24px',
            textAlign: 'center',
            boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
          }}
        >
          <div
            style={{
              fontSize: '11px',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#F5C451',
              fontWeight: 700,
              marginBottom: '10px',
            }}
          >
            AUREVIA • SAFE RECOVERY
          </div>
          <h1
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: '#FFFFFF',
              margin: '0 0 10px 0',
              lineHeight: 1.25,
            }}
          >
            Something interrupted the view
          </h1>
          <p
            style={{
              fontSize: '13.5px',
              color: '#CBD5E1',
              lineHeight: 1.55,
              margin: '0 0 18px 0',
            }}
          >
            Your browser hit a temporary error. Tap reload to recover cleanly — or clear temporary settings if the issue keeps happening.
          </p>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px',
              justifyContent: 'center',
              marginBottom: '18px',
            }}
          >
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                backgroundColor: '#F5C451',
                color: '#070C17',
                border: 'none',
                borderRadius: '999px',
                padding: '11px 22px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Reload AUREVIA
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              style={{
                backgroundColor: '#131D31',
                color: '#E2E8F0',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '999px',
                padding: '11px 18px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Reset Cache & Reload
            </button>
          </div>

          <div
            style={{
              fontSize: '11px',
              color: '#94A3B8',
              borderTop: '1px solid rgba(255,255,255,0.1)',
              paddingTop: '12px',
              lineHeight: 1.5,
            }}
          >
            Urgent support (India): <strong style={{ color: '#FFFFFF' }}>112</strong> • Tele-MANAS{' '}
            <strong style={{ color: '#FFFFFF' }}>14416</strong>
            {this.state.message && (
              <div
                style={{
                  marginTop: '8px',
                  fontFamily: 'monospace',
                  fontSize: '10.5px',
                  color: '#FCA5A5',
                  wordBreak: 'break-word',
                }}
              >
                {this.state.message}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
}

interface SilentBoundaryProps {
  children: ReactNode;
  name?: string;
}

interface SilentBoundaryState {
  hasError: boolean;
}

/**
 * Isolates optional visual/analytics layers (WebGL swarm, botanical overlay, custom cursor,
 * Vercel Analytics) so failures in optional effects NEVER blank out the core AUREVIA UI.
 */
export class SilentBoundary extends Component<SilentBoundaryProps, SilentBoundaryState> {
  public state: SilentBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): SilentBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error) {
    try {
      console.warn(`Optional layer "${this.props.name || 'effect'}" disabled safely:`, error?.message);
    } catch {
      // ignore
    }
  }

  public render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}
