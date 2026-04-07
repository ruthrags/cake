import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "../hooks/useApp";
import { adminService } from "../services/adminService";
import { cakeService } from "../services/cakeService";
import { orderService } from "../services/orderService";
import { formatCurrency } from "../utils/format";
import "../styles/AdminDashboardPage.css";
import { FALLBACK_CAKE_IMAGE, normalizeImageUrl } from "../utils/images";

export function AdminDashboardPage() {
  const { token, notify } = useApp();
  const [tab, setTab] = useState("cakes");
  const [cakes, setCakes] = useState([]);
  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cakeQuery, setCakeQuery] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [orderQuery, setOrderQuery] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [editingCakeId, setEditingCakeId] = useState("");
  const [cakeForm, setCakeForm] = useState({
    name: "",
    description: "",
    imageUrl: "",
    category: "classic",
    oneKgPrice: "",
    piecePrice: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cakeData, userData, orderData] = await Promise.all([
        cakeService.list(),
        adminService.users(token),
        orderService.listAll(token),
      ]);
      setCakes(cakeData.cakes || []);
      setUsers(userData.users || []);
      setOrders(orderData.orders || []);
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify, token]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAll();
  }, [loadAll]);

  const cakeCount = cakes.length;
  const userCount = users.length;
  const orderCount = orders.length;

  const orderTotals = useMemo(
    () =>
      orders.map((order) =>
        (order.items || []).reduce(
          (sum, item) => sum + (Number(item.priceSnapshot) || 0) * (Number(item.quantity) || 0),
          0
        )
      ),
    [orders]
  );

  const totalRevenue = useMemo(
    () => orderTotals.reduce((sum, value) => sum + value, 0),
    [orderTotals]
  );

  const statusCounts = useMemo(() => {
    return orders.reduce(
      (acc, order) => {
        const status = order.status || "placed";
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      },
      { placed: 0, baking: 0, delivered: 0 }
    );
  }, [orders]);

  const filteredCakes = useMemo(() => {
    const query = cakeQuery.trim().toLowerCase();
    if (!query) return cakes;
    return cakes.filter(
      (cake) =>
        (cake.name || "").toLowerCase().includes(query) ||
        (cake.category || "").toLowerCase().includes(query)
    );
  }, [cakeQuery, cakes]);

  const filteredUsers = useMemo(() => {
    const query = userQuery.trim().toLowerCase();
    if (!query) return users;
    return users.filter(
      (user) =>
        (user.name || "").toLowerCase().includes(query) ||
        (user.email || "").toLowerCase().includes(query) ||
        (user.role || "").toLowerCase().includes(query)
    );
  }, [userQuery, users]);

  const filteredOrders = useMemo(() => {
    const query = orderQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const statusMatch = orderStatus === "all" ? true : (order.status || "placed") === orderStatus;
      if (!statusMatch) return false;
      if (!query) return true;
      const reference = String(order._id || "").toLowerCase();
      const address = String(order.address || "").toLowerCase();
      const payment = String(order.paymentReference || "").toLowerCase();
      return reference.includes(query) || address.includes(query) || payment.includes(query);
    });
  }, [orders, orderQuery, orderStatus]);

  async function saveCake() {
    try {
      const isPiece = cakeForm.category === "piece";
      const oneKgPrice = Number(cakeForm.oneKgPrice);
      const piecePrice = Number(cakeForm.piecePrice);

      if (isPiece) {
        if (!Number.isFinite(piecePrice) || piecePrice <= 0) {
          notify("Piece price is required.", "warning");
          return;
        }
      } else {
        if (!Number.isFinite(oneKgPrice) || oneKgPrice <= 0) {
          notify("1 kg price is required.", "warning");
          return;
        }
      }

      const basePrice = isPiece ? piecePrice : oneKgPrice;

      const { halfKgPrice: _halfKgPrice, oneKgPrice: _oneKgPrice, ...rest } = cakeForm;
      const payload = {
        ...rest,
        price: basePrice,
      };
      if (editingCakeId) {
        await cakeService.update(editingCakeId, payload, token);
        notify("Cake updated", "success");
      } else {
        await cakeService.create(payload, token);
        notify("Cake created", "success");
      }
      setCakeForm({
        name: "",
        description: "",
        imageUrl: "",
        category: "classic",
        oneKgPrice: "",
        piecePrice: "",
      });
      setEditingCakeId("");
      loadAll();
    } catch (error) {
      notify(error.message, "error");
    }
  }

  async function updateRole(userId, role) {
    try {
      await adminService.setRole(userId, role, token);
      notify("User role updated", "success");
      loadAll();
    } catch (error) {
      notify(error.message, "error");
    }
  }

  async function setStatus(orderId, status) {
    try {
      await orderService.updateStatus(orderId, status, token);
      notify("Order status updated", "success");
      loadAll();
    } catch (error) {
      notify(error.message, "error");
    }
  }

  async function addCustomCakeToCatalog(item) {
    try {
      const customization = String(item.customization || "").trim();
      const imageUrl = String(item.customizationImage || "").trim();
      if (!customization && !imageUrl) {
        notify("No custom design found for this item", "warning");
        return;
      }
      const halfKgInput = window.prompt("Enter 0.5 kg price for this custom cake");
      const oneKgInput = window.prompt("Enter 1 kg price for this custom cake");
      const halfKgPrice = Number(halfKgInput);
      const oneKgPrice = Number(oneKgInput);

      if (!Number.isFinite(halfKgPrice) || halfKgPrice <= 0) {
        notify("0.5 kg price is required.", "warning");
        return;
      }

      if (!Number.isFinite(oneKgPrice) || oneKgPrice <= 0) {
        notify("1 kg price is required.", "warning");
        return;
      }

      const name = customization ? customization.slice(0, 60) : "Custom cake";
      await cakeService.create(
        {
          name,
          description: customization || "Customer customized design",
          imageUrl,
          category: "custom",
          sizeOptions: [
            { label: "0.5 kg", weightKg: 0.5, price: halfKgPrice },
            { label: "1 kg", weightKg: 1, price: oneKgPrice },
          ],
        },
        token
      );
      notify("Custom cake added to catalog", "success");
      loadAll();
    } catch (error) {
      notify(error.message, "error");
    }
  }

  return (
    <div className="stack-lg admin-dashboard">
      <div className="admin-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="admin-subtitle">Manage catalog, users, and orders in one place.</p>
        </div>
        <button className="btn ghost" type="button" onClick={loadAll} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh data"}
        </button>
      </div>

      <section className="admin-kpis">
        <div className="admin-kpi-card">
          <p>Total cakes</p>
          <h2>{cakeCount}</h2>
        </div>
        <div className="admin-kpi-card">
          <p>Total users</p>
          <h2>{userCount}</h2>
        </div>
        <div className="admin-kpi-card">
          <p>Total orders</p>
          <h2>{orderCount}</h2>
        </div>
        <div className="admin-kpi-card">
          <p>Total revenue</p>
          <h2>{formatCurrency(totalRevenue)}</h2>
        </div>
      </section>

      <div className="row-actions admin-tab-bar">
        {[
          ["cakes", `Cakes (${cakeCount})`],
          ["users", `Users (${userCount})`],
          ["orders", `Orders (${orderCount})`],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`btn ${tab === key ? "" : "ghost"}`}
            type="button"
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "cakes" ? (
        <section className="panel stack">
          <div className="admin-section-header">
            <div>
              <h3>Manage cakes</h3>
              <p className="admin-muted">Create new cakes and disable outdated items.</p>
            </div>
            <input
              className="admin-search"
              placeholder="Search cakes by name or category"
              value={cakeQuery}
              onChange={(event) => setCakeQuery(event.target.value)}
            />
          </div>
          <div className="grid-two">
            <input
              placeholder="Cake name"
              value={cakeForm.name}
              onChange={(event) => setCakeForm({ ...cakeForm, name: event.target.value })}
            />
            {cakeForm.category === "piece" ? (
              <input
                placeholder="Piece price"
                type="number"
                value={cakeForm.piecePrice}
                onChange={(event) => setCakeForm({ ...cakeForm, piecePrice: event.target.value })}
              />
            ) : (
              <input
                placeholder="1 kg price"
                type="number"
                value={cakeForm.oneKgPrice}
                onChange={(event) => setCakeForm({ ...cakeForm, oneKgPrice: event.target.value })}
              />
            )}
            <label className="admin-select">
              Category
              <select
                value={cakeForm.category}
                onChange={(event) => setCakeForm({ ...cakeForm, category: event.target.value })}
              >
                <option value="classic">Classic</option>
                <option value="wedding">Wedding</option>
                <option value="birthday">Birthday</option>
                <option value="custom">Custom</option>
                <option value="piece">Piece</option>
              </select>
            </label>
            <input
              placeholder="Image URL"
              value={cakeForm.imageUrl}
              onChange={(event) => setCakeForm({ ...cakeForm, imageUrl: event.target.value })}
            />
            {cakeForm.category === "piece" ? null : (
              <div className="admin-muted" style={{ gridColumn: "1 / -1" }}>
                Prices for 0.5 kg, 1.5 kg, and 2 kg will be auto-calculated from the 1 kg price.
              </div>
            )}
            <input
              placeholder="Description"
              value={cakeForm.description}
              onChange={(event) => setCakeForm({ ...cakeForm, description: event.target.value })}
            />
          </div>
          <div className="row-actions">
            <button className="btn" type="button" onClick={saveCake}>
              {editingCakeId ? "Update cake" : "Create cake"}
            </button>
            {editingCakeId ? (
              <button
                className="btn ghost"
                type="button"
                onClick={() => {
                  setCakeForm({
                    name: "",
                    description: "",
                    imageUrl: "",
                    category: "classic",
                    oneKgPrice: "",
                    piecePrice: "",
                  });
                  setEditingCakeId("");
                }}
              >
                Cancel
              </button>
            ) : null}
          </div>
          {!filteredCakes.length && !loading ? (
            <p className="admin-empty">No cakes match this search.</p>
          ) : null}
          {filteredCakes.map((cake) => (
            <article key={cake._id} className="cart-item">
              <span>
                {cake.name}{" "}
                <small className="muted">({(cake.category || "classic").toLowerCase()})</small>
              </span>
              <div className="row-actions">
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => {
                    setEditingCakeId(cake._id);
                    setCakeForm({
                      name: cake.name || "",
                      description: cake.description || "",
                      imageUrl: cake.imageUrl || "",
                      category: cake.category || "classic",
                      oneKgPrice:
                        (cake.sizeOptions || []).find((option) => Number(option.weightKg) === 1)?.price || "",
                      piecePrice: cake.category === "piece" ? Number(cake.price) || "" : "",
                    });
                  }}
                >
                  Edit
                </button>
                <button
                  className="btn ghost"
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Disable "${cake.name}"?`)) return;
                    await cakeService.remove(cake._id, token);
                    loadAll();
                  }}
                >
                  Disable
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {tab === "users" ? (
        <section className="panel stack">
          <div className="admin-section-header">
            <div>
              <h3>Manage users</h3>
              <p className="admin-muted">Assign admin roles or review customer accounts.</p>
            </div>
            <input
              className="admin-search"
              placeholder="Search users by name, email, or role"
              value={userQuery}
              onChange={(event) => setUserQuery(event.target.value)}
            />
          </div>
          {!filteredUsers.length && !loading ? <p className="admin-empty">No users found.</p> : null}
          {filteredUsers.map((item) => (
            <article key={item._id} className="cart-item">
              <span>
                {item.name} ({item.email})
              </span>
              <div className="row-actions">
                <button className="btn ghost" type="button" onClick={() => updateRole(item._id, "customer")}>
                  Customer
                </button>
                <button className="btn" type="button" onClick={() => updateRole(item._id, "admin")}>
                  Admin
                </button>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      {tab === "orders" ? (
        <section className="panel stack">
          <div className="admin-section-header">
            <div>
              <h3>Manage orders</h3>
              <p className="admin-muted">Track payments and move orders through fulfillment.</p>
            </div>
            <input
              className="admin-search"
              placeholder="Search by order id, address, or payment ref"
              value={orderQuery}
              onChange={(event) => setOrderQuery(event.target.value)}
            />
          </div>
          <div className="row-actions admin-status-filters">
            {[
              ["all", `All (${orderCount})`],
              ["placed", `Placed (${statusCounts.placed || 0})`],
              ["baking", `Baking (${statusCounts.baking || 0})`],
              ["delivered", `Delivered (${statusCounts.delivered || 0})`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`btn ${orderStatus === value ? "" : "ghost"}`}
                onClick={() => setOrderStatus(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {!filteredOrders.length && !loading ? <p className="admin-empty">No orders match this filter.</p> : null}
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Cake image</th>
                  <th>Cake</th>
                  <th>Address</th>
                  <th>Unit price</th>
                  <th>Qty</th>
                  <th>Line total</th>
                  <th>Payment</th>
                  <th>Payment ref</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.flatMap((order) =>
                  (order.items || []).map((item, index) => {
                    const cake = item.cake || {};
                    const customizationImage = normalizeImageUrl(item.customizationImage);
                    const cakeImage = normalizeImageUrl(typeof cake === "object" ? cake.imageUrl : "");
                    const imageUrl = customizationImage || cakeImage;
                    const customization = item.customization || "";
                    const customName = customization.trim();
                    const sizeLabel = String(item.sizeLabel || "").trim();
                    const sizeText =
                      sizeLabel ||
                      (Number.isFinite(Number(item.sizeWeightKg)) ? `${item.sizeWeightKg} kg` : "");
                    const name =
                      customName || (typeof cake === "object" ? cake.name : "Cake");
                    const qty = Number(item.quantity) || 0;
                    const unitPrice = Number(item.priceSnapshot) || 0;
                    const paymentProvider = (order.paymentProvider || "cod").toUpperCase();
                    const paymentStatus = order.paymentStatus || "pending";
                    const paymentReference = order.paymentReference || "—";
                    const status = order.status || "placed";
                    const normalizedProvider = (order.paymentProvider || "cod").toLowerCase();
                    const displayPaymentStatus =
                      normalizedProvider === "cod" && status === "delivered" ? "paid" : paymentStatus;
                    return (
                      <tr key={`${order._id}-${index}`}>
                        <td>#{String(order._id).slice(-8).toUpperCase()}</td>
                        <td>
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={name}
                              className="admin-cake-thumb"
                              onError={(event) => {
                                event.currentTarget.src = FALLBACK_CAKE_IMAGE;
                              }}
                            />
                          ) : (
                            <div className="admin-cake-thumb admin-cake-thumb-empty">No image</div>
                          )}
                        </td>
                        <td>
                          <div className="stack">
                            <strong>{name}</strong>
                            {sizeText ? <small className="muted">Size: {sizeText}</small> : null}
                            {customization && !customName ? (
                              <small className="muted">{customization}</small>
                            ) : null}
                          </div>
                        </td>
                        <td className="admin-address">{order.address || "N/A"}</td>
                        <td>{formatCurrency(unitPrice)}</td>
                        <td>{qty}</td>
                        <td>{formatCurrency(unitPrice * qty)}</td>
                        <td>
                          {paymentProvider} · {displayPaymentStatus}
                        </td>
                        <td>{paymentReference}</td>
                        <td>
                          <span className={`admin-status-chip ${status}`}>{status}</span>
                        </td>
                        <td>
                          <div className="row-actions admin-row-actions">
                            {customName || item.customizationImage ? (
                              <button
                                className="btn ghost"
                                type="button"
                                onClick={() => addCustomCakeToCatalog(item)}
                              >
                                Add to catalog
                              </button>
                            ) : null}
                            <button className="btn ghost" type="button" onClick={() => setStatus(order._id, "placed")}>
                              placed
                            </button>
                            <button className="btn ghost" type="button" onClick={() => setStatus(order._id, "baking")}>
                              baking
                            </button>
                            <button className="btn" type="button" onClick={() => setStatus(order._id, "delivered")}>
                              delivered
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
