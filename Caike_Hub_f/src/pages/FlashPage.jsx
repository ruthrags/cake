import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/FlashPage.css";

export function FlashPage() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const state = location.state || {};
    const duration = Number.isFinite(state.duration) ? state.duration : 5000;
    const redirectTo = state.redirectTo || "/";

    const timer = setTimeout(() => {
      navigate(redirectTo, { replace: true });
    }, Math.max(1000, duration));

    return () => clearTimeout(timer);
  }, [location.state, navigate]);

  return (
    <section className="flash-page">
      <div className="flash-glow" aria-hidden="true" />
      <div className="flash-orbits" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="flash-swirls" aria-hidden="true">
        <span />
        <span />
      </div>
      <div className="flash-stars" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="flash-content">
        <p className="flash-eyebrow">Freshly Baked Studio</p>
        <h1 className="flash-title">Dreamy Delights</h1>
        <p className="flash-tagline">
          A dreamy, butter-forward cake shop where each layer melts into
          something unforgettable.
        </p>
        <div className="flash-sparkles" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    </section>
  );
}
