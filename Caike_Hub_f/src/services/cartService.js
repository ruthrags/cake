import { api } from "./api";

export const cartService = {
  get: (token) => api.get("/cart", { token }),
  add: (payload, token) => api.post("/cart", payload, { token }),
  remove: (cakeId, token, params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") return;
      query.set(key, String(value));
    });
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return api.delete(`/cart/${cakeId}${suffix}`, { token });
  },
};
