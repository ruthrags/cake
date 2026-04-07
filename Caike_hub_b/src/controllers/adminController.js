const Cake = require("../models/Cake");
const User = require("../models/User");
const Order = require("../models/Order");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

function buildSizeOptionsFromBasePrice(basePrice) {
  const numericPrice = Number(basePrice);
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
    throw new AppError("1 kg price must be a positive number.", 400);
  }

  return [
    { label: "0.5 kg", weightKg: 0.5, price: Math.round(numericPrice * 0.5) },
    { label: "1 kg", weightKg: 1, price: Math.round(numericPrice) },
    { label: "1.5 kg", weightKg: 1.5, price: Math.round(numericPrice * 1.5) },
    { label: "2 kg", weightKg: 2, price: Math.round(numericPrice * 2) },
  ];
}

const createCake = asyncHandler(async (req, res) => {
  const { name, description, category, price } = req.body;
  const imageUrl = String(req.body.imageUrl || "").trim();
  if (!name) {
    throw new AppError("Cake name is required.", 400);
  }

  if (category === "piece") {
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      throw new AppError("Piece price must be a positive number.", 400);
    }
    const cake = await Cake.create({
      name,
      description,
      imageUrl,
      category,
      price: numericPrice,
      sizeOptions: [],
    });
    res.status(201).json({ success: true, cake });
    return;
  }

  const options = buildSizeOptionsFromBasePrice(price);
  const basePrice = Number(price);

  const cake = await Cake.create({
    name,
    description,
    imageUrl,
    category,
    price: basePrice,
    sizeOptions: options,
  });
  res.status(201).json({ success: true, cake });
});

const updateCake = asyncHandler(async (req, res) => {
  const payload = { ...req.body };
  if (payload.imageUrl !== undefined) {
    payload.imageUrl = String(payload.imageUrl || "").trim();
  }
  const existingCake = await Cake.findById(req.params.cakeId);
  if (!existingCake) {
    throw new AppError("Cake not found.", 404);
  }

  const effectiveCategory = payload.category || existingCake.category;
  if (effectiveCategory === "piece") {
    const numericPrice = Number(payload.price ?? existingCake.price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      throw new AppError("Piece price must be a positive number.", 400);
    }
    payload.price = numericPrice;
    payload.sizeOptions = [];
    payload.category = "piece";
  } else {
    const basePrice = Number(payload.price ?? existingCake.price);
    const options = buildSizeOptionsFromBasePrice(basePrice);
    payload.price = basePrice;
    payload.sizeOptions = options;
  }

  const cake = await Cake.findByIdAndUpdate(req.params.cakeId, payload, {
    new: true,
    runValidators: true,
  });

  res.json({ success: true, cake });
});

const deleteCake = asyncHandler(async (req, res) => {
  const cake = await Cake.findById(req.params.cakeId);
  if (!cake) {
    throw new AppError("Cake not found.", 404);
  }

  cake.isActive = false;
  await cake.save();

  res.json({ success: true, message: "Cake deactivated." });
});

const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 });
  res.json({ success: true, users });
});

const updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;

  if (!["customer", "admin"].includes(role)) {
    throw new AppError("Invalid role.", 400);
  }

  const user = await User.findByIdAndUpdate(req.params.userId, { role }, { new: true }).select("-password");
  if (!user) {
    throw new AppError("User not found.", 404);
  }

  res.json({ success: true, user });
});

const listOrders = asyncHandler(async (_req, res) => {
  const orders = await Order.find()
    .populate("user", "name email role")
    .populate("items.cake")
    .sort({ createdAt: -1 });
  res.json({ success: true, orders });
});

module.exports = {
  createCake,
  updateCake,
  deleteCake,
  listUsers,
  updateUserRole,
  listOrders,
};
