import api from "./axios";

function unwrap(response) {
  return response.data;
}

export async function createBus(payload) {
  const response = await api.post("/admin/buses", payload);
  return unwrap(response);
}

export async function getSeatLayouts() {
  const response = await api.get("/admin/seat-layouts");
  return unwrap(response);
}
