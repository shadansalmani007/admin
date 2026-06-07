import api from "./axios";

function unwrap(response) {
  return response.data;
}

export async function getDashboardStats() {
  const response = await api.get("/admin/dashboard/stats");
  return unwrap(response);
}

export async function createSeatLayout(payload) {
  const response = await api.post("/admin/seat-layouts", payload);
  return unwrap(response);
}

export async function getSeatLayouts(params) {
  const response = await api.get("/admin/seat-layouts", { params });
  return unwrap(response);
}

export async function listBuses(params) {
  const response = await api.get("/admin/buses", { params });
  return unwrap(response);
}

export async function getBuses(params) {
  return listBuses(params);
}

export async function getBusById(id) {
  const response = await api.get(`/admin/buses/${id}`);
  return unwrap(response);
}

export async function createBus(payload) {
  const response = await api.post("/admin/buses", payload);
  return unwrap(response);
}

export async function updateBus(id, payload) {
  const response = await api.patch(`/admin/buses/${id}`, payload);
  return unwrap(response);
}

export async function deleteBus(id) {
  const response = await api.delete(`/admin/buses/${id}`);
  return unwrap(response);
}

export async function publishBus(id) {
  const response = await api.patch(`/admin/buses/${id}/publish`);
  return unwrap(response);
}

export async function unpublishBus(id) {
  const response = await api.patch(`/admin/buses/${id}/unpublish`);
  return unwrap(response);
}

export async function listSeatLayouts(params) {
  const response = await api.get("/admin/seat-layouts", { params });
  return unwrap(response);
}

export async function getRoutes(params) {
  const response = await api.get("/admin/routes", { params });
  return unwrap(response);
}

export async function getRouteById(id) {
  const response = await api.get(`/admin/routes/${id}`);
  return unwrap(response);
}

export async function createRoute(payload) {
  const response = await api.post("/admin/routes", payload);
  return unwrap(response);
}

export async function updateRoute(id, payload) {
  const response = await api.patch(`/admin/routes/${id}`, payload);
  return unwrap(response);
}

export async function publishRoute(id) {
  const response = await api.patch(`/admin/routes/${id}/publish`);
  return unwrap(response);
}

export async function unpublishRoute(id) {
  const response = await api.patch(`/admin/routes/${id}/unpublish`);
  return unwrap(response);
}

export async function getSchedules(params) {
  const response = await api.get("/admin/schedules", { params });
  return unwrap(response);
}

export async function getScheduleById(id) {
  const response = await api.get(`/admin/schedules/${id}`);
  return unwrap(response);
}

export async function createSchedule(payload) {
  const response = await api.post("/admin/schedules", payload);
  return unwrap(response);
}

export async function updateSchedule(id, payload) {
  const response = await api.patch(`/admin/schedules/${id}`, payload);
  return unwrap(response);
}

export async function publishSchedule(id) {
  const response = await api.patch(`/admin/schedules/${id}/publish`);
  return unwrap(response);
}

export async function unpublishSchedule(id) {
  const response = await api.patch(`/admin/schedules/${id}/unpublish`);
  return unwrap(response);
}

export async function listEntities(resource, params) {
  const response = await api.get(`/admin/${resource}`, { params });
  return unwrap(response);
}

export async function getEntity(resource, id) {
  const response = await api.get(`/admin/${resource}/${id}`);
  return unwrap(response);
}

export async function createEntity(resource, payload) {
  const response = await api.post(`/admin/${resource}`, payload);
  return unwrap(response);
}

export async function updateEntity(resource, id, payload) {
  const response = await api.patch(`/admin/${resource}/${id}`, payload);
  return unwrap(response);
}

export async function deleteEntity(resource, id) {
  const response = await api.delete(`/admin/${resource}/${id}`);
  return unwrap(response);
}

export async function publishEntity(resource, id) {
  const response = await api.patch(`/admin/${resource}/${id}/publish`);
  return unwrap(response);
}

export async function unpublishEntity(resource, id) {
  const response = await api.patch(`/admin/${resource}/${id}/unpublish`);
  return unwrap(response);
}

export async function updateSchedulePricing(id, payload) {
  const response = await api.patch(`/admin/schedules/${id}/pricing`, payload);
  return unwrap(response);
}

export async function updateBookingStatus(id, payload) {
  const response = await api.patch(`/admin/bookings/${id}/status`, payload);
  return unwrap(response);
}

export async function getBookings(params) {
  const response = await api.get("/admin/bookings", { params });
  return unwrap(response);
}

export async function getBookingById(id) {
  const response = await api.get(`/admin/bookings/${id}`);
  return unwrap(response);
}
