const mongoose = require("mongoose");

const cakeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    sizeOptions: [
      {
        label: {
          type: String,
          trim: true,
          default: "",
        },
        weightKg: {
          type: Number,
          min: 0,
        },
        price: {
          type: Number,
          min: 0,
        },
      },
    ],
    category: {
      type: String,
      enum: ["classic", "wedding", "birthday", "custom", "piece"],
      default: "classic",
      lowercase: true,
      trim: true,
    },
    imageUrl: {
      type: String,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cake", cakeSchema);
