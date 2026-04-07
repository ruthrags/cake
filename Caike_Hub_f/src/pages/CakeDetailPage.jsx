import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useApp } from "../hooks/useApp";
import { cakeService } from "../services/cakeService";
import "../styles/CakeDetailPage.css";
import { reviewService } from "../services/reviewService";
import { ReviewForm } from "../components/reviews/ReviewForm";
import { ReviewList } from "../components/reviews/ReviewList";
import { formatCurrency } from "../utils/format";
import {
  FALLBACK_CAKE_DETAIL_IMAGE,
  normalizeImageUrl,
  resolveCakeImage,
} from "../utils/images";

export function CakeDetailPage() {
  const { cakeId } = useParams();
  const { token, notify, user } = useApp();
  const navigate = useNavigate();
  const [cake, setCake] = useState(null);
  const [ratings, setRatings] = useState({ averageRating: 0, reviews: [], reviewCount: 0 });
  const [selectedSize, setSelectedSize] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const [cakeData, reviewData] = await Promise.all([
          cakeService.details(cakeId),
          reviewService.listForCake(cakeId),
        ]);
        setCake(cakeData.cake);
        const options = cakeData.cake?.sizeOptions || [];
        if (options.length) {
          setSelectedSize(options[0].label || "");
        } else {
          setSelectedSize("");
        }
        setRatings(reviewData);
      } catch (error) {
        notify(error.message, "error");
      }
    }

    load();
  }, [cakeId, notify]);

  async function submitReview(payload) {
    if (!token) {
      notify("Login required for reviews", "warning");
      return;
    }

    try {
      await reviewService.submit({ ...payload, cakeId }, token);
      const reviewData = await reviewService.listForCake(cakeId);
      setRatings(reviewData);
      notify("Review saved", "success");
    } catch (error) {
      notify(error.message, "error");
    }
  }

  if (!cake) {
    return <p>Loading cake details...</p>;
  }

  const sizeOptions = (cake.sizeOptions || [])
    .slice()
    .sort((a, b) => Number(a.weightKg) - Number(b.weightKg));
  const selectedOption =
    sizeOptions.find((item) => (item.label || "") === selectedSize) || sizeOptions[0];
  const displayPrice = selectedOption?.price ?? cake.price;
  const imageUrl = normalizeImageUrl(cake.imageUrl);
  const imageSrc = resolveCakeImage(imageUrl, { detail: true });

  function handleBuyNow() {
    if (!token) {
      notify("Please login to place an order", "warning");
      return;
    }

    if (cake.category === "piece") {
      navigate("/checkout", {
        state: {
          cakeId: cake._id,
          sizeLabel: "Piece",
          sizeWeightKg: null,
        },
      });
      return;
    }

    navigate("/checkout", {
      state: {
        cakeId: cake._id,
        sizeLabel: selectedOption?.label || "",
        sizeWeightKg: selectedOption?.weightKg,
      },
    });
  }

  return (
    <div className="stack-lg">
      <section className="detail-grid">
        <img
          className="detail-image"
          src={imageSrc}
          alt={cake.name}
          onError={(event) => {
            event.currentTarget.src = FALLBACK_CAKE_DETAIL_IMAGE;
          }}
        />
        <article className="stack">
          <h1>{cake.name}</h1>
          <p>{cake.description || "No description"}</p>
          <div className="cake-meta">
            <strong>{formatCurrency(displayPrice)}</strong>
            <span>
              Avg rating {Number(ratings.averageRating || 0).toFixed(1)} ({ratings.reviewCount})
            </span>
          </div>
          {sizeOptions.length ? (
            <div className="detail-size-select">
              <span>Size</span>
              <div className="detail-size-options">
                {sizeOptions.map((option) => {
                  const value = option.label || "";
                  const isActive = value === (selectedOption?.label || "");
                  return (
                    <button
                      key={option.label || option.weightKg}
                      type="button"
                      className={`detail-size-chip ${isActive ? "active" : ""}`}
                      onClick={() => setSelectedSize(value)}
                    >
                      {option.label || `${option.weightKg} kg`} · {formatCurrency(option.price || 0)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : cake.category === "piece" ? (
            <div className="detail-size-select">
              <span>Size</span>
              <strong>Piece · {formatCurrency(cake.price)}</strong>
            </div>
          ) : null}
          {user?.role === "customer" ? (
            <div className="row-actions">
              <button type="button" className="btn" onClick={handleBuyNow}>
                Buy Now
              </button>
            </div>
          ) : null}
        </article>
      </section>

      <section className="grid-two">
        {user?.role === "customer" ? (
          <article className="panel">
            <h2>Add review</h2>
            <ReviewForm onSubmit={submitReview} />
          </article>
        ) : null}
        <article className="panel">
          <h2>Customer reviews</h2>
          <ReviewList reviews={ratings.reviews} />
        </article>
      </section>
    </div>
  );
}
