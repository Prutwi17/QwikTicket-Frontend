import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="container page center" style={{ paddingTop: "5rem" }}>
      <div className="hero-kicker">404</div>
      <h1>That page left the theatre</h1>
      <p className="muted">The link may be old, or the show was cancelled.</p>
      <Link className="btn btn-primary" to="/">
        Back to movies
      </Link>
    </div>
  );
}
