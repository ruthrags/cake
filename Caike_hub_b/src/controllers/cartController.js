const Cart = require("../models/Cart");
const Cake = require("../models/Cake");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

function normalizeLabel(value) {
  return String(value || "").trim().toLowerCase();
}

function resolveSizeOption(cake, sizeLabel, sizeWeightKg) {
  const options = Array.isArray(cake.sizeOptions) ? cake.sizeOptions : [];
  if (!options.length) {
    return null;
  }

  const label = normalizeLabel(sizeLabel);
  const weight = Number(sizeWeightKg);
  const matched = options.find((option) => {
    const optionLabel = normalizeLabel(option.label);
    const optionWeight = Number(option.weightKg);
    if (label && optionLabel && optionLabel === label) return true;
    if (Number.isFinite(weight) && Number.isFinite(optionWeight) && optionWeight === weight) return true;
    return false;
  });

  return matched || options[0];
}

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) {
    cart = await Cart.create({ user: userId, items: [] });
  }
  return cart;
}

const viewCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  await cart.populate("items.cake");

  const totalAmount = cart.items.reduce(
    (sum, item) => sum + item.priceSnapshot * item.quantity,
    0
  );

  res.json({ success: true, cart, totalAmount });
});

const addToCart = asyncHandler(async (req, res) => {
  const {
    cakeId,
    quantity = 1,
    customization = "",
    customizationImage = "",
    sizeLabel = "",
    sizeWeightKg,
  } = req.body;
  const normalizedQty = Number(quantity);

  if (!cakeId) {
    throw new AppError("cakeId is required.", 400);
  }

  if (!Number.isFinite(normalizedQty) || normalizedQty < 1) {
    throw new AppError("quantity must be a number greater than 0.", 400);
  }

  const cake = await Cake.findById(cakeId);
  if (!cake || !cake.isActive) {
    throw new AppError("Cake not found.", 404);
  }

  const selectedOption = resolveSizeOption(cake, sizeLabel, sizeWeightKg);
  const resolvedSizeLabel = selectedOption ? selectedOption.label || "" : "";
  const resolvedSizeWeightKg =
    selectedOption && Number.isFinite(Number(selectedOption.weightKg))
      ? Number(selectedOption.weightKg)
      : undefined;
  const resolvedPrice = selectedOption
    ? Number(selectedOption.price)
    : Number(cake.price);

  if (selectedOption && !Number.isFinite(resolvedPrice)) {
    throw new AppError("Selected size price is invalid.", 400);
  }

  const cart = await getOrCreateCart(req.user._id);
  const existingItem = cart.items.find(
    (item) =>
      item.cake.toString() === cakeId &&
      (item.customization || "") === (customization || "") &&
      (item.customizationImage || "") === (customizationImage || "") &&
      normalizeLabel(item.sizeLabel) === normalizeLabel(resolvedSizeLabel) &&
      (Number(item.sizeWeightKg) || 0) === (Number(resolvedSizeWeightKg) || 0)
  );

  if (existingItem) {
    existingItem.quantity += normalizedQty;
    existingItem.customization = customization || existingItem.customization;
    existingItem.customizationImage = customizationImage || existingItem.customizationImage;
    existingItem.priceSnapshot = Number.isFinite(resolvedPrice) ? resolvedPrice : cake.price;
    existingItem.sizeLabel = resolvedSizeLabel;
    if (Number.isFinite(resolvedSizeWeightKg)) {
      existingItem.sizeWeightKg = resolvedSizeWeightKg;
    }
  } else {
    cart.items.push({
      cake: cake._id,
      quantity: normalizedQty,
      customization,
      customizationImage,
      priceSnapshot: Number.isFinite(resolvedPrice) ? resolvedPrice : cake.price,
      sizeLabel: resolvedSizeLabel,
      sizeWeightKg: resolvedSizeWeightKg,
    });
  }

  await cart.save();
  await cart.populate("items.cake");

  res.status(201).json({ success: true, cart });
});

const removeFromCart = asyncHandler(async (req, res) => {
  const { cakeId } = req.params;
  const sizeLabel = normalizeLabel(req.query.sizeLabel);
  const hasSizeWeight = req.query.sizeWeightKg !== undefined && req.query.sizeWeightKg !== "";
  const sizeWeightKg = hasSizeWeight ? Number(req.query.sizeWeightKg) : NaN;
  const customization = String(req.query.customization || "");
  const customizationImage = String(req.query.customizationImage || "");

  const cart = await getOrCreateCart(req.user._id);
  cart.items = cart.items.filter((item) => {
    if (item.cake.toString() !== cakeId) return true;

    if (sizeLabel || (hasSizeWeight && Number.isFinite(sizeWeightKg)) || customization || customizationImage) {
      const matchesLabel = sizeLabel ? normalizeLabel(item.sizeLabel) === sizeLabel : true;
      const matchesWeight = hasSizeWeight && Number.isFinite(sizeWeightKg)
        ? Number(item.sizeWeightKg) === sizeWeightKg
        : true;
      const matchesCustomization = customization ? (item.customization || "") === customization : true;
      const matchesImage = customizationImage
        ? (item.customizationImage || "") === customizationImage
        : true;

      return !(matchesLabel && matchesWeight && matchesCustomization && matchesImage);
    }

    return false;
  });
  await cart.save();
  await cart.populate("items.cake");

  res.json({ success: true, cart });
});

module.exports = { viewCart, addToCart, removeFromCart };
