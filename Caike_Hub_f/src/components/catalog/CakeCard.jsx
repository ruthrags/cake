import { Link } from "react-router-dom";
export function CakeCard({ cake, onAdd, hideActions = false, showDetails = false }) {
  return (
    <article className="cake-card">
      <div className="cake-card-badge">Kid favorite</div>
      <Link to={`/catalog/${cake._id}`} className="cake-card-image-link">
        <img
          src={cake.imageUrl || "https://images.unsplash.com/photo-1578985545062-69928b1d9587?q=80&w=600"}
          alt={cake.name}
        />
      </Link>
      <div className="cake-card-body">
        <h3>{cake.name}</h3>
        <p>{cake.description || "No description available"}</p>
        <div className="cake-meta" />
        {showDetails || !hideActions ? (
          <div className="row-actions catalog-actions">
            {showDetails ? (
              <Link className="btn ghost" to={`/catalog/${cake._id}`}>
                Details
              </Link>
            ) : null}
            {hideActions ? null : (
              <button type="button" className="btn ghost" onClick={() => onAdd(cake)}>
                Add
              </button>
            )}
          </div>
        ) : null}
      </div>
    </article>
  );
}
