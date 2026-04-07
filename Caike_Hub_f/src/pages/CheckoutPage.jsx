import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../hooks/useApp";
import { cakeService } from "../services/cakeService";
import { orderService } from "../services/orderService";
import { formatCurrency } from "../utils/format";
import "../styles/CheckoutPage.css";
import { FALLBACK_CAKE_DETAIL_IMAGE, normalizeImageUrl, resolveCakeImage } from "../utils/images";

export function CheckoutPage() {
  const { token, notify } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [cake, setCake] = useState(null);
  const [sizeOption, setSizeOption] = useState(null);
  const [address, setAddress] = useState("");
  const [paymentProvider, setPaymentProvider] = useState("cod");
  const [paymentReference, setPaymentReference] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);

  const orderState = location.state || {};
  const cakeId = orderState.cakeId;

  useEffect(() => {
    async function load() {
      if (!cakeId) {
        navigate("/catalog", { replace: true });
        return;
      }

      try {
        const data = await cakeService.details(cakeId);
        const cakeData = data.cake;
        const options = cakeData?.sizeOptions || [];
        const fallbackOption = options[0] || null;
        const matchedOption = options.find((option) => {
          if (orderState.sizeLabel && option.label === orderState.sizeLabel) return true;
          if (
            Number.isFinite(Number(orderState.sizeWeightKg)) &&
            Number(option.weightKg) === Number(orderState.sizeWeightKg)
          ) {
            return true;
          }
          return false;
        });
        setCake(cakeData);
        setSizeOption(matchedOption || fallbackOption);
      } catch (error) {
        notify(error.message, "error");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [cakeId, navigate, notify, orderState.sizeLabel, orderState.sizeWeightKg]);

  const price = useMemo(() => {
    if (!cake) return 0;
    if (sizeOption && Number.isFinite(Number(sizeOption.price))) {
      return Number(sizeOption.price);
    }
    return Number(cake.price) || 0;
  }, [cake, sizeOption]);

  const totalPrice = useMemo(() => price * quantity, [price, quantity]);

  const sizeText = useMemo(() => {
    if (sizeOption?.label) return sizeOption.label;
    if (Number.isFinite(Number(sizeOption?.weightKg))) return `${sizeOption.weightKg} kg`;
    return "Standard";
  }, [sizeOption]);

  async function placeOrder() {
    if (!token) {
      notify("Please login to place an order", "warning");
      return;
    }
    if (!address.trim()) {
      notify("Delivery address is required.", "warning");
      return;
    }
    if (!cake) return;

    setPlacing(true);
    try {
      const payload = {
        address: address.trim(),
        paymentProvider,
        paymentReference,
        items: [
          {
            cake: cake._id,
            quantity,
            priceSnapshot: price,
            customization: "",
            customizationImage: "",
            sizeLabel: sizeOption?.label || "",
            sizeWeightKg: sizeOption?.weightKg,
          },
        ],
      };
      const data = await orderService.place(payload, token);
      notify(`Order placed: ${data.order._id}`, "success");
      navigate("/orders");
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setPlacing(false);
    }
  }

  if (loading) {
    return <p>Loading order review...</p>;
  }

  if (!cake) {
    return <p>Unable to load this cake.</p>;
  }
  const imageUrl = normalizeImageUrl(cake.imageUrl);
  const imageSrc = resolveCakeImage(imageUrl, { detail: true });

  return (
    <div className="checkout-page stack-lg">
      <header className="checkout-header">
        <button type="button" className="btn ghost" onClick={() => navigate(-1)}>
          ← Back
        </button>
        <div>
          <h1>Review Your Order</h1>
          <p className="muted">Confirm details before payment.</p>
        </div>
      </header>

      <section className="checkout-steps">
        <div className="checkout-step active">1 Review</div>
        <div className="checkout-step">2 Payment</div>
      </section>

      <section className="panel checkout-card">
        <div className="checkout-item">
          <img
            src={imageSrc}
            alt={cake.name}
            onError={(event) => {
              event.currentTarget.src = FALLBACK_CAKE_DETAIL_IMAGE;
            }}
          />
          <div className="checkout-item-info">
            <strong>{cake.name}</strong>
            <span>Size: {sizeText}</span>
            <div className="checkout-qty">
              <span>Qty</span>
              <div className="checkout-qty-controls">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                >
                  −
                </button>
                <span className="qty-display">{quantity}</span>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setQuantity((prev) => prev + 1)}
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <div className="checkout-item-price">{formatCurrency(totalPrice)}</div>
        </div>
      </section>

      <section className="panel checkout-delivery">
        <div className="checkout-delivery-row">
          <div>
            <strong>Estimated delivery</strong>
            <p className="muted">Delivery date shown after payment confirmation.</p>
          </div>
          <span className="checkout-chip">Free Delivery</span>
        </div>
        <label>
          Delivery address
          <textarea
            rows="3"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="House number, street, city, pin"
          />
        </label>
      </section>

      <section className="panel checkout-payment">
        <h3>Payment</h3>
        <label>
          Payment method
          <select
            value={paymentProvider}
            onChange={(event) => {
              setPaymentProvider(event.target.value);
              setPaymentReference("");
            }}
          >
            <option value="cod">Cash on delivery</option>
            <option value="qrcode">UPI (QR code)</option>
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
      </section>

      <section className="checkout-footer">
        <div>
          <strong>{formatCurrency(totalPrice)}</strong>
          <span className="muted">Total payable</span>
        </div>
        <button type="button" className="btn" onClick={placeOrder} disabled={placing}>
          {placing ? "Placing..." : "Continue"}
        </button>
      </section>
    </div>
  );
}
