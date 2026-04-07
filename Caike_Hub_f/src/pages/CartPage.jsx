import { useEffect, useMemo, useState } from "react";
import { useApp } from "../hooks/useApp";
import { cartService } from "../services/cartService";
import { orderService } from "../services/orderService";
import { formatCurrency } from "../utils/format";
import "../styles/CartPage.css";
import { FALLBACK_CAKE_IMAGE, normalizeImageUrl } from "../utils/images";

export function CartPage() {
  const { token, notify, setCartCount } = useApp();
  const [cart, setCart] = useState({ items: [] });
  const [address, setAddress] = useState("");
  const [paymentProvider, setPaymentProvider] = useState("cod");
  const [paymentReference, setPaymentReference] = useState("");
  const [loading, setLoading] = useState(true);
  const [orderPlaced, setOrderPlaced] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const data = await cartService.get(token);
        setCart(data.cart || { items: [] });
        setOrderPlaced(false);
        const count = (data.cart?.items || []).reduce((sum, item) => sum + item.quantity, 0);
        setCartCount(count);
      } catch (error) {
        notify(error.message, "error");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [notify, setCartCount, token]);

  const total = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.priceSnapshot * item.quantity, 0),
    [cart.items]
  );

  const expandedItems = useMemo(
    () =>
      cart.items.flatMap((item) => {
        const qty = Number(item.quantity) || 0;
        return Array.from({ length: qty }, (_, index) => ({ item, index }));
      }),
    [cart.items]
  );

  const isCheckoutDisabled =
    !address.trim() || cart.items.length === 0 || (paymentProvider === "qrcode" && !paymentReference.trim());

  async function removeItem(item) {
    const cakeId = item.cake?._id || item.cake;
    try {
      const data = await cartService.remove(cakeId, token, {
        sizeLabel: item.sizeLabel || "",
        sizeWeightKg: item.sizeWeightKg,
        customization: item.customization || "",
        customizationImage: item.customizationImage || "",
      });
      setCart(data.cart || { items: [] });
      const count = (data.cart?.items || []).reduce((sum, item) => sum + item.quantity, 0);
      setCartCount(count);
      notify("Removed from cart", "info");
    } catch (error) {
      notify(error.message, "error");
    }
  }

  async function updateQuantity(item, nextQuantity) {
    const cakeId = item.cake?._id || item.cake;

    try {
      if (nextQuantity <= 0) {
        await removeItem(item);
        return;
      }

      await cartService.remove(cakeId, token, {
        sizeLabel: item.sizeLabel || "",
        sizeWeightKg: item.sizeWeightKg,
        customization: item.customization || "",
        customizationImage: item.customizationImage || "",
      });
      const data = await cartService.add(
        {
          cakeId,
          quantity: nextQuantity,
          customization: item.customization || "",
          customizationImage: item.customizationImage || "",
          sizeLabel: item.sizeLabel || "",
          sizeWeightKg: item.sizeWeightKg,
        },
        token
      );

      setCart(data.cart || { items: [] });
      const count = (data.cart?.items || []).reduce((sum, cartItem) => sum + cartItem.quantity, 0);
      setCartCount(count);
      notify("Cart quantity updated", "success");
    } catch (error) {
      notify(error.message, "error");
    }
  }

  async function checkout() {
    try {
      const data = await orderService.checkout(
        { paymentProvider, address, paymentReference },
        token
      );
      setCart({ items: [] });
      setOrderPlaced(true);
      setCartCount(0);
      notify(`Order placed: ${data.order._id}`, "success");
    } catch (error) {
      notify(error.message, "error");
    }
  }

  return (
    <div className="stack-lg">
      <h1>Cart & Checkout</h1>
      <section className="checkout-journey panel">
        <div className="journey-track">
          {[
            ["ingredients", "Ingredients"],
            ["oven", "Oven"],
            ["delivery", "Delivery"],
          ].map(([key, label], index) => {
            const hasItems = cart.items.length > 0;
            const hasAddress = Boolean(address.trim());
            const activeStep = orderPlaced ? 3 : hasAddress ? 2 : hasItems ? 1 : 0;
            const done = index + 1 <= activeStep;

            return (
              <div key={key} className={`journey-node ${done ? "done" : ""}`}>
                <span>{label}</span>
              </div>
            );
          })}
        </div>
        {orderPlaced ? (
          <div className="celebration-pop" role="status" aria-live="polite">
            <p>Your cake is on the way. Celebration mode unlocked.</p>
            <span className="confetti confetti-1" aria-hidden="true" />
            <span className="confetti confetti-2" aria-hidden="true" />
            <span className="confetti confetti-3" aria-hidden="true" />
          </div>
        ) : null}
      </section>
      {loading ? <p>Loading cart...</p> : null}
      <section className="panel stack">
        <h3>Items in cart ({expandedItems.length})</h3>
        {expandedItems.length ? (
          <div className="cart-summary-list">
            {expandedItems.map(({ item, index }, itemIndex) => {
              const cake = item.cake || {};
              const name = typeof cake === "object" ? cake.name : "Cake";
              const cakeId = cake._id || item.cake || "item";
              const customization = item.customization?.trim();
              const sizeLabel = item.sizeLabel?.trim();
              const sizeText =
                sizeLabel || (Number.isFinite(Number(item.sizeWeightKg)) ? `${item.sizeWeightKg} kg` : "");
              return (
                <div key={`${cakeId}-${index}-${itemIndex}`} className="cart-summary-pill">
                  <strong>{name}</strong>
                  {sizeText ? <span className="cart-summary-custom">{sizeText}</span> : null}
                  {customization ? <span className="cart-summary-custom">{customization}</span> : null}
                </div>
              );
            })}
          </div>
        ) : (
          <p>Your cart is empty.</p>
        )}
      </section>
      <div className="stack">
        {cart.items.map((item) => {
          const cake = item.cake || {};
          const customizationImage = normalizeImageUrl(item.customizationImage);
          const cakeImage = normalizeImageUrl(typeof cake === "object" ? cake.imageUrl : "");
          const imgSrc = customizationImage || cakeImage;
          const name = typeof cake === "object" ? cake.name : "Cake";
          const desc = typeof cake === "object" ? cake.description : "";
          const customization = item.customization?.trim();
          const sizeLabel = item.sizeLabel?.trim();
          const sizeText =
            sizeLabel || (Number.isFinite(Number(item.sizeWeightKg)) ? `${item.sizeWeightKg} kg` : "");
          const cakeId = cake._id || item.cake;
          const itemKey = `${cakeId}-${sizeLabel || "default"}-${customization || "none"}`;
          return (
            <article key={itemKey} className="cart-item">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={name}
                  className="cart-item-img"
                  onError={(event) => {
                    event.currentTarget.src = FALLBACK_CAKE_IMAGE;
                  }}
                />
              ) : (
                <div className="cart-item-img no-img">🎂</div>
              )}
              <div className="cart-item-info">
                <h4>{name}</h4>
                {desc ? <p className="cart-item-desc">{desc}</p> : null}
                {sizeText ? <p className="cart-item-customization">Size: {sizeText}</p> : null}
                {customization ? <p className="cart-item-customization">{customization}</p> : null}
                <p>{formatCurrency(item.priceSnapshot)} / pc &nbsp;·&nbsp; {item.quantity} pc{item.quantity !== 1 ? "s" : ""} &nbsp;= <strong>{formatCurrency(item.priceSnapshot * item.quantity)}</strong></p>
              </div>
              <div className="row-actions">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => updateQuantity(item, item.quantity - 1)}
                >
                  −
                </button>
                <span className="qty-display">{item.quantity}</span>
                <button className="btn ghost" type="button" onClick={() => updateQuantity(item, item.quantity + 1)}>
                  +
                </button>
                <button className="btn ghost" type="button" onClick={() => removeItem(item)}>
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="panel stack">
        <h3>Checkout</h3>
        <p>Total {formatCurrency(total)}</p>
        <label>
          Delivery address
          <textarea
            rows="3"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="House number, street, city, pin"
          />
        </label>
        <label>
          Payment provider
          <select
            value={paymentProvider}
            onChange={(event) => {
              setPaymentProvider(event.target.value);
              setPaymentReference("");
            }}
          >
            <option value="cod">Cash on delivery</option>
            <option value="qrcode">QR code (UPI)</option>
          </select>
        </label>
        {paymentProvider === "qrcode" ? (
          <div className="qr-payment-card">
            <img src="/qrcode.jpeg" alt="Scan QR code to pay" className="qr-image" />
            <div className="qr-details">
              <p className="qr-title">Scan and pay, then share your UPI reference</p>
              <p className="qr-subtitle">Enter the UTR/Transaction ID so the admin can verify your payment.</p>
              <input
                placeholder="UPI reference / UTR number"
                value={paymentReference}
                onChange={(event) => setPaymentReference(event.target.value)}
              />
            </div>
          </div>
        ) : null}
        <button className="btn" type="button" onClick={checkout} disabled={isCheckoutDisabled}>
          Place order
        </button>
      </section>
    </div>
  );
}
