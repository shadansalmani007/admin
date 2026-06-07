import api from "./axios";

function unwrap(response) {
  return response.data;
}

export async function loginAdmin(payload) {
  const response = await api.post("/auth/admin/login", payload);
  return unwrap(response);
}

export async function logoutAdmin() {
  const response = await api.post("/auth/logout");
  return unwrap(response);
}
