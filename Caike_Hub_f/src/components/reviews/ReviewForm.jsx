import { useState } from "react";

export function ReviewForm({ onSubmit }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [imagePreview, setImagePreview] = useState("");

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ rating: Number(rating), comment, imageUrl: imagePreview });
        setComment("");
        setImagePreview("");
      }}
    >
      <label>
        Rating
        <input
          type="number"
          min="1"
          max="5"
          step="0.1"
          value={rating}
          onChange={(event) => setRating(event.target.value)}
        />
      </label>
      <label>
        Comment
        <textarea
          rows="3"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Tell us what you loved"
        />
      </label>
      <label>
        Upload cake image
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) {
              setImagePreview("");
              return;
            }
            const reader = new FileReader();
            reader.onload = () => setImagePreview(reader.result?.toString() || "");
            reader.readAsDataURL(file);
          }}
        />
      </label>
      {imagePreview ? <img src={imagePreview} alt="Cake review preview" className="review-image-preview" /> : null}
      <button className="btn" type="submit">
        Submit review
      </button>
    </form>
  );
}
