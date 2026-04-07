import { Link } from "react-router-dom";
import { FALLBACK_CAKE_IMAGE, normalizeImageUrl, resolveCakeImage } from "../../utils/images";
export function CakeCard({ cake, onAdd, hideActions = false, showDetails = false }) {
  const imageUrl = normalizeImageUrl(cake?.imageUrl);
  const imageSrc = resolveCakeImage(imageUrl);
  return (
    <article className="cake-card">
      <div className="cake-card-badge">Kid favorite</div>
      <Link to={`/catalog/${cake._id}`} className="cake-card-image-link">
        <img
          src={imageSrc}
          alt={cake.name}
          onError={(event) => {
            event.currentTarget.src = FALLBACK_CAKE_IMAGE;
          }}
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
