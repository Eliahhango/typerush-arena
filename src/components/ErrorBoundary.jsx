import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected rendering error occurred."
    };
  }

  componentDidCatch(error, info) {
    console.error("TypeRush Arena ErrorBoundary caught:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.history.replaceState({}, "", "/");
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        role="alert"
        style={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          background: "#070b12",
          color: "#f8fafc",
          fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
        }}
      >
        <div
          style={{
            maxWidth: "460px",
            width: "100%",
            background: "#0d131d",
            border: "1px solid rgba(255,255,255,0.09)",
            borderRadius: "16px",
            padding: "28px",
            boxShadow: "0 24px 48px -12px rgba(0,0,0,0.7)"
          }}
        >
          <div
            style={{
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#2dd4bf",
              marginBottom: "8px"
            }}
          >
            TypeRush Arena · Recovery
          </div>
          <h1 style={{ margin: "0 0 10px", fontSize: "20px", fontWeight: 800 }}>
            Something went off the track
          </h1>
          <p style={{ margin: "0 0 20px", fontSize: "13.5px", lineHeight: 1.55, color: "#94a3b8" }}>
            {this.state.message}
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                flex: 1,
                minWidth: "120px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "none",
                background: "linear-gradient(90deg, #34d399, #2dd4bf)",
                color: "#020617",
                fontWeight: 800,
                fontSize: "13px",
                cursor: "pointer"
              }}
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              style={{
                flex: 1,
                minWidth: "120px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "1px solid rgba(255,255,255,0.1)",
                background: "#131b28",
                color: "#e2e8f0",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer"
              }}
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
