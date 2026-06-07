export function getInitials(value = "") {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function formatLabel(value = "") {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatCurrency(value, currency = "USD") {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(value) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatDate(value) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
  }).format(date);
}

export function toFriendlyFieldLabel(value = "") {
  const normalizedValue = String(value || "")
    .replace(/^body\./, "")
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean)
    .pop()
    ?.replace(/Id$/, " id")
    ?.replace(/([a-z])([A-Z])/g, "$1 $2")
    ?.replace(/[_-]/g, " ")
    ?.trim();

  return formatLabel(normalizedValue || value || "field");
}

export function sanitizeErrorText(value) {
  if (!value) {
    return "";
  }

  let message = String(value).trim();

  message = message.replace(/^Validation failed[:\s-]*/i, "").trim();
  message = message.replace(/"body\.([^"]+)"/g, (_match, field) => toFriendlyFieldLabel(field));
  message = message.replace(/body\.([A-Za-z0-9_.[\]-]+)/g, (_match, field) => toFriendlyFieldLabel(field));

  if (/^"[^"]+" .+/.test(message)) {
    message = message.replace(/^"([^"]+)"\s+/, (_match, field) => `${toFriendlyFieldLabel(field)} `);
  }

  message = message.replace(/\s+/g, " ").trim();

  if (!message) {
    return "";
  }

  return message.charAt(0).toUpperCase() + message.slice(1);
}

export function flattenErrors(errors) {
  if (!Array.isArray(errors)) {
    return [];
  }

  return errors
    .map((error) => {
      if (typeof error === "string") {
        return sanitizeErrorText(error);
      }

      if (error?.msg) {
        return sanitizeErrorText(error.msg);
      }

      if (error?.message) {
        return sanitizeErrorText(error.message);
      }

      return sanitizeErrorText(JSON.stringify(error));
    })
    .filter(Boolean);
}

export function getFriendlyErrorMessage(response, error, fallbackErrors = []) {
  const responseMessage = String(response?.message || "").trim();

  if (/^validation failed$/i.test(responseMessage)) {
    return fallbackErrors.length > 0
      ? "Please check the highlighted fields and try again."
      : "Please review the form and try again.";
  }

  const sanitizedResponseMessage = sanitizeErrorText(responseMessage);

  if (sanitizedResponseMessage) {
    return sanitizedResponseMessage;
  }

  const sanitizedErrorMessage = sanitizeErrorText(error?.message || "");

  if (sanitizedErrorMessage) {
    return sanitizedErrorMessage;
  }

  return "Something went wrong while talking to the server.";
}

export function normalizeFieldErrors(rawErrors = []) {
  if (!Array.isArray(rawErrors)) {
    return {};
  }

  return rawErrors.reduce((accumulator, entry) => {
    if (typeof entry === "string") {
      return accumulator;
    }

    const rawPath = entry?.path || entry?.param || entry?.field || "";
    const fieldKey = rawPath.replace(/^body\./, "").replace(/\[(\d+)\]/g, ".$1");
    const message = sanitizeErrorText(entry?.msg || entry?.message || "Invalid value.");

    if (!fieldKey || !message) {
      return accumulator;
    }

    accumulator[fieldKey] = [...(accumulator[fieldKey] || []), message];
    return accumulator;
  }, {});
}

export function normalizeApiError(error) {
  const response = error?.response?.data;
  const errors = flattenErrors(response?.errors);
  const fieldErrors = normalizeFieldErrors(response?.errors);

  return {
    message: getFriendlyErrorMessage(response, error, errors),
    errors,
    fieldErrors,
  };
}

export function stripEmptyValues(payload) {
  if (Array.isArray(payload)) {
    return payload
      .map(stripEmptyValues)
      .filter((item) => item !== "" && item !== null && item !== undefined);
  }

  if (payload && typeof payload === "object") {
    return Object.entries(payload).reduce((accumulator, [key, value]) => {
      if (value === "" || value === null || value === undefined) {
        return accumulator;
      }

      accumulator[key] = stripEmptyValues(value);
      return accumulator;
    }, {});
  }

  return payload;
}

export function matchesSearch(item, searchTerm, searchFields = []) {
  if (!searchTerm) {
    return true;
  }

  const normalizedTerm = searchTerm.toLowerCase();
  const haystacks =
    searchFields.length > 0
      ? searchFields.map((field) => getValueByPath(item, field))
      : Object.values(item || {});

  return haystacks.some((value) =>
    String(value ?? "")
      .toLowerCase()
      .includes(normalizedTerm),
  );
}

export function getValueByPath(object, path) {
  if (!object || !path) {
    return undefined;
  }

  return path.split(".").reduce((current, segment) => current?.[segment], object);
}

export function ensureArray(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (value === undefined || value === null) {
    return [];
  }

  return [value];
}

export function extractCollection(payload) {
  const data = payload?.data;

  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.items)) {
    return data.items;
  }

  if (Array.isArray(data?.docs)) {
    return data.docs;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  if (Array.isArray(data?.records)) {
    return data.records;
  }

  return [];
}

export function extractPagination(payload) {
  return payload?.pagination || payload?.data?.pagination || payload?.meta?.pagination || null;
}

export function extractEntity(payload) {
  const data = payload?.data;

  if (!data) {
    return null;
  }

  if (Array.isArray(data)) {
    return data[0] ?? null;
  }

  if (data.item) {
    return data.item;
  }

  if (data.record) {
    return data.record;
  }

  return data;
}

export function getEntityId(item) {
  return item?._id || item?.id;
}

export function getStatusTone(status = "") {
  const normalized = status.toLowerCase();

  if (["active", "published", "confirmed", "completed", "ready"].includes(normalized)) {
    return "emerald";
  }

  if (["pending", "draft"].includes(normalized)) {
    return "amber";
  }

  if (["inactive", "archived", "cancelled"].includes(normalized)) {
    return "slate";
  }

  return "indigo";
}

export function getStatusClasses(status) {
  const tone = getStatusTone(status);
  const classMap = {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    slate: "bg-slate-100 text-slate-600 border-slate-200",
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
  };

  return classMap[tone];
}
