import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Save, Settings2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import ErrorMessage from "../../components/common/ErrorMessage";
import {
  createBus,
  getBusById,
  getEntity,
  getRoutes,
  getSchedules,
  listBuses,
  publishBus,
  updateBus,
} from "../../api/adminApi";
import {
  buildBusPayload,
  busFromResponse,
  normalizeBusApiError,
  normalizeBusFormValues,
  validateBusForm,
} from "./busUtils";
import { seatLayoutFromResponse } from "../seat-layouts/seatLayoutUtils";
import { extractCollection, extractPagination, getEntityId } from "../../utils/helpers";

const defaultBusValues = {
  busName: "",
  busNumber: "",
  totalSeats: "",
  amenities: "",
};

const DEFAULT_STATIC_SEAT_COUNT = 72;
const CUSTOM_SETTING_TYPE_ID = 1072;
const PAGE_SIZE = 100;

function getAutoSeatLayoutName(count) {
  const numericCount = Number(count);
  return Number.isFinite(numericCount) && numericCount > 0 ? `${numericCount} Seat Layout` : "Seat Layout";
}

function isGeneratedSeatLayoutName(value = "") {
  return /^\d+\s+seat(?:\s+static)?\s+layout$/i.test(String(value || "").trim()) || /^\d+\s+seated$/i.test(String(value || "").trim());
}

function createStaticLayoutCode(count) {
  return `STATIC-${count}-${Date.now()}`;
}

function createStaticSeat(index, overrides = {}) {
  return {
    seatIndex: index + 1,
    kind: "seat",
    seatNumber: String(index + 1),
    isWindow: false,
    isLeft: false,
    isRight: false,
    isLuggage: false,
    ...overrides,
  };
}

function createStaticSeats(count = DEFAULT_STATIC_SEAT_COUNT) {
  return Array.from({ length: count }, (_, index) => createStaticSeat(index));
}

function getDefaultSeatLayoutState(count = DEFAULT_STATIC_SEAT_COUNT) {
  return {
    formValues: {
      name: getAutoSeatLayoutName(count),
      status: "active",
    },
    layoutCode: createStaticLayoutCode(count),
    totalBoxCount: String(count),
    leftSeatsPerRow: "2",
    rightSeatsPerRow: "3",
    isLuggageMode: false,
    staticSeats: createStaticSeats(count),
  };
}

function getLayoutItems(layout) {
  if (!layout) {
    return [];
  }

  if (Array.isArray(layout.seat_layout)) {
    return layout.seat_layout;
  }

  if (Array.isArray(layout.layoutStructure)) {
    return layout.layoutStructure;
  }

  return [];
}

function getClientSeatLayoutConfig(layout) {
  if (!layout || typeof layout !== "object") {
    return null;
  }

  return (
    layout.clientSeatLayout ||
    layout.client_seat_layout ||
    layout.clientSeatLayoutConfig ||
    layout.client_seat_layout_config ||
    null
  );
}

function getStaticSeatsFromRecord(layout) {
  const clientSeatLayoutConfig = getClientSeatLayoutConfig(layout);

  if (clientSeatLayoutConfig && Array.isArray(clientSeatLayoutConfig.boxes) && clientSeatLayoutConfig.boxes.length > 0) {
    const totalBoxes = normalizeBoxCount(
      clientSeatLayoutConfig.totalBoxes,
      clientSeatLayoutConfig.boxes.length,
    );

    return Array.from({ length: totalBoxes }, (_, index) => {
      const box = clientSeatLayoutConfig.boxes[index];

      if (!box) {
        return createStaticSeat(index);
      }

      return createStaticSeat(index, {
        kind: box.sourceKind === "back" || box.sourceIsBackSeat || box.kind === "back" ? "back" : "seat",
        seatNumber: box.isLuggage
          ? String(box.sourceSeatNumber || box.seatNumber || "").trim()
          : box.seatNumber === undefined || box.seatNumber === null || String(box.seatNumber).trim() === ""
            ? String(index + 1)
            : String(box.seatNumber).trim(),
        isWindow: box.isLuggage
          ? Boolean(box.sourceIsWindowSeat ?? box.isWindowSeat ?? box.isWindow)
          : Boolean(box.isWindowSeat ?? box.isWindow),
        isLeft: box.isLuggage
          ? Boolean(box.sourceSide === "left" || box.sourceIsLeft || box.isLeft)
          : Boolean(box.isLeft ?? (box.side === "left" || box.section === "left")),
        isRight: box.isLuggage
          ? Boolean(box.sourceSide === "right" || box.sourceIsRight || box.isRight)
          : Boolean(box.isRight ?? (box.side === "right" || box.section === "right")),
        isLuggage: Boolean(box.isLuggage),
      });
    });
  }

  const layoutItems = getLayoutItems(layout).filter((item) => item?.type !== "walkway");
  const sortedLayoutItems = [...layoutItems].sort((leftItem, rightItem) => {
    const rowDifference = Number(leftItem?.row || 0) - Number(rightItem?.row || 0);

    if (rowDifference !== 0) {
      return rowDifference;
    }

    const columnDifference = Number(leftItem?.column || 0) - Number(rightItem?.column || 0);

    if (columnDifference !== 0) {
      return columnDifference;
    }

    return String(leftItem?.positionId || "").localeCompare(String(rightItem?.positionId || ""));
  });
  const configuredTotalSeats = Number(layout?.total_seat ?? layout?.totalSeats ?? 0);
  const seatCount = sortedLayoutItems.length || configuredTotalSeats || DEFAULT_STATIC_SEAT_COUNT;

  return Array.from({ length: seatCount }, (_, index) => {
    const layoutItem = sortedLayoutItems[index];

    if (!layoutItem) {
      return createStaticSeat(index);
    }

    return createStaticSeat(index, {
      kind: layoutItem.section === "back" ? "back" : "seat",
      seatNumber: layoutItem.type === "luggage" ? "" : String(layoutItem.seatNumber || "").trim(),
      isWindow: Boolean(layoutItem.isWindow),
      isLeft: layoutItem.section === "left",
      isRight: layoutItem.section === "right",
      isLuggage: layoutItem.type === "luggage",
    });
  });
}

function getSeatLayoutStateFromRecord(layout) {
  const staticSeats = getStaticSeatsFromRecord(layout);
  const clientSeatLayoutConfig = getClientSeatLayoutConfig(layout);
  const rawLayoutName = String(layout?.name || layout?.title || "").trim();
  const layoutName =
    !rawLayoutName || isGeneratedSeatLayoutName(rawLayoutName)
      ? getAutoSeatLayoutName(staticSeats.length)
      : rawLayoutName;

  return {
    formValues: {
      name: layoutName,
      status: String(layout?.status || "active").trim() || "active",
    },
    layoutCode: String(layout?.code || "").trim() || createStaticLayoutCode(staticSeats.length),
    totalBoxCount: String(
      normalizeBoxCount(clientSeatLayoutConfig?.totalBoxes, staticSeats.length) || staticSeats.length,
    ),
    leftSeatsPerRow: String(clientSeatLayoutConfig?.leftSeatsPerRow || layout?.left_seats_per_row || 2),
    rightSeatsPerRow: String(clientSeatLayoutConfig?.rightSeatsPerRow || layout?.right_seats_per_row || 3),
    isLuggageMode: false,
    staticSeats,
  };
}

function FieldError({ errors = [] }) {
  if (!errors.length) {
    return null;
  }

  return (
    <ul className="mt-2 space-y-1 text-xs font-medium text-rose-600">
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

function getDefaultSectionFromIndex(index, leftSeatsPerRowValue = 2, rightSeatsPerRowValue = 3) {
  const leftSeatsPerRow = normalizeSeatsPerRow(leftSeatsPerRowValue);
  const rightSeatsPerRow = normalizeSeatsPerRow(rightSeatsPerRowValue);
  const seatsPerRow = Math.max(leftSeatsPerRow + rightSeatsPerRow, 1);
  const positionInRow = index % seatsPerRow;

  return positionInRow < leftSeatsPerRow ? "left" : "right";
}

function normalizeSeatNumber(value) {
  return String(value || "").trim();
}

function normalizeSeatsPerRow(value, fallback = 1) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return fallback;
  }

  return Math.max(1, Math.floor(numericValue));
}

function normalizeBoxCount(value, fallback = 0) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return fallback;
  }

  return Math.max(1, Math.floor(numericValue));
}

function isConfiguredSideSeat(seat) {
  return seat.kind === "seat" && normalizeSeatNumber(seat.seatNumber) && (seat.isLeft || seat.isRight);
}

function isConfiguredBackSeat(seat) {
  return seat.kind === "back" && normalizeSeatNumber(seat.seatNumber);
}

function isConfiguredSeat(seat) {
  return isConfiguredSideSeat(seat) || isConfiguredBackSeat(seat);
}

function getPreviewSeatLabel(seat) {
  const seatSection = seat.side || seat.section;
  const prefix = seat.isBackSeat || seatSection === "back" ? "Back" : seatSection === "left" ? "L" : "R";
  const windowLabel = seat.isWindowSeat || seat.isWindow ? " W" : "";
  return `${prefix} ${seat.seatNumber}${windowLabel}`;
}

function chunkArray(items, chunkSize) {
  const chunks = [];

  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }

  return chunks;
}

function buildEditorBoxRows(staticSeats, leftSeatsPerRowValue, rightSeatsPerRowValue) {
  const leftSeatsPerRow = normalizeSeatsPerRow(leftSeatsPerRowValue);
  const rightSeatsPerRow = normalizeSeatsPerRow(rightSeatsPerRowValue);
  const seatsPerEditorRow = leftSeatsPerRow + rightSeatsPerRow;
  const rows = [];

  for (let index = 0; index < staticSeats.length; index += seatsPerEditorRow) {
    const rowSeats = staticSeats.slice(index, index + seatsPerEditorRow);

    rows.push({
      rowNumber: rows.length + 1,
      leftSeats: rowSeats.slice(0, leftSeatsPerRow),
      rightSeats: rowSeats.slice(leftSeatsPerRow, leftSeatsPerRow + rightSeatsPerRow),
    });
  }

  return rows;
}

function getRowMinWidth(leftSeatsPerRow, rightSeatsPerRow, aisleWidth = 88) {
  const totalSeats = Math.max(leftSeatsPerRow + rightSeatsPerRow, 1);
  return Math.max(totalSeats * 150 + aisleWidth, 640);
}

function resizeStaticSeats(staticSeats, nextCount) {
  return Array.from({ length: nextCount }, (_, index) => {
    const existingSeat = staticSeats[index];

    if (!existingSeat) {
      return createStaticSeat(index);
    }

    return {
      ...existingSeat,
      seatIndex: index + 1,
    };
  });
}

function getSeatValidationErrors(staticSeats, leftSeatsPerRow, rightSeatsPerRow) {
  const errors = [];
  const normalizedLeftSeatsPerRow = normalizeSeatsPerRow(leftSeatsPerRow, 0);
  const normalizedRightSeatsPerRow = normalizeSeatsPerRow(rightSeatsPerRow, 0);

  if (normalizedLeftSeatsPerRow <= 0) {
    errors.push("Enter a valid left side seats-per-row value.");
  }

  if (normalizedRightSeatsPerRow <= 0) {
    errors.push("Enter a valid right side seats-per-row value.");
  }

  staticSeats.forEach((seat) => {
    const seatNumber = normalizeSeatNumber(seat.seatNumber);

    if (seat.isLuggage) {
      return;
    }

    if (!seatNumber) {
      return;
    }

    if (seat.kind === "back") {
      return;
    }
  });

  return errors;
}

function createActualSeatItem(entry) {
  const isBackSeat = entry.section === "back";

  return {
    type: "seat",
    seatIndex: entry.seatIndex,
    seatNumber: entry.seatNumber,
    side: isBackSeat ? null : entry.section,
    section: entry.section,
    label: null,
    isWindow: Boolean(entry.isWindow),
    isWindowSeat: Boolean(entry.isWindow),
    isBackSeat,
  };
}

function createLuggageItem(entry) {
  return {
    type: "luggage",
    seatIndex: entry.seatIndex,
    seatNumber: null,
    side: null,
    section: entry.section,
    label: "Luggage",
    isWindow: false,
    isWindowSeat: false,
    isBackSeat: false,
    sourceSeatNumber: entry.hasActualSeat ? entry.seatNumber : null,
  };
}

function buildSectionDisplayItems(entries) {
  const displayItems = [];
  const displacedSeats = [];

  entries.forEach((entry) => {
    if (entry.isLuggage) {
      displayItems.push(createLuggageItem(entry));

      if (entry.hasActualSeat) {
        displacedSeats.push(createActualSeatItem(entry));
      }

      return;
    }

    if (!entry.hasActualSeat) {
      return;
    }

    if (displacedSeats.length > 0) {
      displayItems.push(...displacedSeats.splice(0));
    }

    displayItems.push(createActualSeatItem(entry));
  });

  if (displacedSeats.length > 0) {
    displayItems.push(...displacedSeats);
  }

  return displayItems;
}

function buildEditorLayoutData(staticSeats, leftSeatsPerRowValue, rightSeatsPerRowValue) {
  const leftSeatsPerRow = normalizeSeatsPerRow(leftSeatsPerRowValue);
  const rightSeatsPerRow = normalizeSeatsPerRow(rightSeatsPerRowValue);
  const leftEntries = [];
  const rightEntries = [];
  const backEntries = [];
  const layoutStructure = [];

  staticSeats.forEach((seat, index) => {
    const seatNumber = normalizeSeatNumber(seat.seatNumber);
    const fallbackSection = getDefaultSectionFromIndex(index, leftSeatsPerRow, rightSeatsPerRow);
    const resolvedSection =
      seat.kind === "back" ? "back" : seat.isLeft ? "left" : seat.isRight ? "right" : fallbackSection;
    const hasActualSeat = Boolean(seatNumber) && isConfiguredSeat({ ...seat, seatNumber });
    const baseEntry = {
      seatIndex: seat.seatIndex,
      seatNumber,
      isWindow: Boolean(seat.isWindow),
      section: resolvedSection,
      isLuggage: Boolean(seat.isLuggage),
      kind: seat.kind,
      hasActualSeat,
    };

    if (resolvedSection === "back") {
      backEntries.push(baseEntry);
    } else if (resolvedSection === "left") {
      leftEntries.push(baseEntry);
    } else {
      rightEntries.push(baseEntry);
    }
  });

  const leftItems = buildSectionDisplayItems(leftEntries);
  const rightItems = buildSectionDisplayItems(rightEntries);
  const backItems = buildSectionDisplayItems(backEntries);
  const leftSeats = leftItems.filter((item) => item.type === "seat");
  const rightSeats = rightItems.filter((item) => item.type === "seat");
  const backSeats = backItems.filter((item) => item.type === "seat");
  const leftSeatRows = chunkArray(leftItems, leftSeatsPerRow);
  const rightSeatRows = chunkArray(rightItems, rightSeatsPerRow);
  const sideRowCount = Math.max(leftSeatRows.length, rightSeatRows.length);
  const previewSideRows = Array.from({ length: sideRowCount }, (_, index) => ({
    rowNumber: index + 1,
    leftSeats: leftSeatRows[index] || [],
    rightSeats: rightSeatRows[index] || [],
  }));
  const backRowCapacity = Math.max(1, leftSeatsPerRow + rightSeatsPerRow);
  const previewBackRows = chunkArray(backItems, backRowCapacity).map((rowSeats, index) => ({
    rowNumber: index + 1,
    seats: rowSeats,
  }));
  const luggageAreas = [];

  function pushLayoutItem(section, row, column, seat) {
    const layoutItem = {
      positionId: `${section}-${layoutStructure.filter((item) => item.section === section).length + 1}`,
      seatNumber: seat.seatNumber,
      row,
      column,
      type: "seat",
      deck: "lower",
      section,
      isWindow: Boolean(seat.isWindow),
      order: layoutStructure.filter((item) => item.section === section).length + 1,
    };

    layoutStructure.push(layoutItem);
  }

  previewSideRows.forEach((row) => {
    row.leftSeats.forEach((seat, index) => {
      if (seat.type === "seat") {
        pushLayoutItem("left", row.rowNumber, index + 1, seat);
        return;
      }

      luggageAreas.push({
        type: "luggage",
        label: "Luggage",
        seatNumber: null,
        side: null,
        isWindowSeat: false,
        isBackSeat: false,
        section: "left",
        visualSection: "left",
        row: row.rowNumber,
        column: index + 1,
        boxIndex: seat.seatIndex,
        sourceSeatNumber: seat.sourceSeatNumber,
      });
    });

    layoutStructure.push({
      positionId: `aisle-${row.rowNumber}`,
      seatNumber: `AISLE_${row.rowNumber}`,
      row: row.rowNumber,
      column: leftSeatsPerRow + 1,
      type: "walkway",
      deck: "lower",
      section: "aisle",
      isWindow: false,
    });

    row.rightSeats.forEach((seat, index) => {
      if (seat.type === "seat") {
        pushLayoutItem("right", row.rowNumber, leftSeatsPerRow + 2 + index, seat);
        return;
      }

      luggageAreas.push({
        type: "luggage",
        label: "Luggage",
        seatNumber: null,
        side: null,
        isWindowSeat: false,
        isBackSeat: false,
        section: "right",
        visualSection: "right",
        row: row.rowNumber,
        column: leftSeatsPerRow + 2 + index,
        boxIndex: seat.seatIndex,
        sourceSeatNumber: seat.sourceSeatNumber,
      });
    });
  });

  previewBackRows.forEach((row) => {
    row.seats.forEach((seat, index) => {
      if (seat.type === "seat") {
        pushLayoutItem("back", sideRowCount + row.rowNumber, index + 1, seat);
        return;
      }

      luggageAreas.push({
        type: "luggage",
        label: "Luggage",
        seatNumber: null,
        side: null,
        isWindowSeat: false,
        isBackSeat: false,
        section: "back",
        visualSection: "back",
        row: sideRowCount + row.rowNumber,
        column: index + 1,
        boxIndex: seat.seatIndex,
        sourceSeatNumber: seat.sourceSeatNumber,
      });
    });
  });

  return {
    totalSeats: leftSeats.length + rightSeats.length + backSeats.length,
    leftTotalSeats: leftSeats.length,
    rightTotalSeats: rightSeats.length,
    backSeatsCount: backSeats.length,
    luggageCount: luggageAreas.length,
    windowSeatsCount: [...leftSeats, ...rightSeats, ...backSeats].filter((seat) => seat.isWindowSeat).length,
    previewSideRows,
    previewBackRows,
    previewLuggageRows: [],
    leftRows: chunkArray(leftSeats, leftSeatsPerRow).length,
    rightRows: chunkArray(rightSeats, rightSeatsPerRow).length,
    leftSeatsPerRow,
    rightSeatsPerRow,
    rows: sideRowCount + previewBackRows.length,
    columns: Math.max(leftSeatsPerRow + rightSeatsPerRow + 1, backRowCapacity, 1),
    layoutStructure,
    luggageSpaces: [],
    luggageAreas,
  };
}

function buildClientSeatLayoutPayload(seatLayoutState, layoutData) {
  const editorRows = buildEditorBoxRows(
    seatLayoutState.staticSeats,
    seatLayoutState.leftSeatsPerRow,
    seatLayoutState.rightSeatsPerRow,
  ).map((row) => ({
    rowNumber: row.rowNumber,
    leftBoxes: row.leftSeats.map((seat) => seat.seatIndex),
    rightBoxes: row.rightSeats.map((seat) => seat.seatIndex),
  }));

  return {
    version: 1,
    totalBoxes: seatLayoutState.staticSeats.length,
    leftSeatsPerRow: layoutData.leftSeatsPerRow,
    rightSeatsPerRow: layoutData.rightSeatsPerRow,
    totalSeats: layoutData.totalSeats,
    leftTotalSeats: layoutData.leftTotalSeats,
    rightTotalSeats: layoutData.rightTotalSeats,
    backSeatsCount: layoutData.backSeatsCount,
    windowSeatsCount: layoutData.windowSeatsCount,
    luggageCount: layoutData.luggageCount,
    luggageAreas: layoutData.luggageAreas,
    boxes: seatLayoutState.staticSeats.map((seat, index) => ({
      boxIndex: seat.seatIndex,
      type: seat.isLuggage ? "luggage" : "seat",
      label: seat.isLuggage ? "Luggage" : null,
      seatNumber: seat.isLuggage ? null : normalizeSeatNumber(seat.seatNumber),
      sourceSeatNumber: seat.isLuggage ? normalizeSeatNumber(seat.seatNumber) : null,
      sourceKind: seat.kind === "back" ? "back" : "seat",
      kind: seat.kind === "back" ? "back" : "seat",
      side: seat.isLuggage ? null : seat.kind === "back" ? null : seat.isLeft ? "left" : seat.isRight ? "right" : null,
      sourceSide: seat.kind === "back" ? null : seat.isLeft ? "left" : seat.isRight ? "right" : null,
      section:
        seat.kind === "back"
          ? "back"
          : seat.isLeft
            ? "left"
            : seat.isRight
              ? "right"
              : getDefaultSectionFromIndex(index, layoutData.leftSeatsPerRow, layoutData.rightSeatsPerRow),
      isWindow: seat.isLuggage ? false : Boolean(seat.isWindow),
      isWindowSeat: seat.isLuggage ? false : Boolean(seat.isWindow),
      sourceIsWindowSeat: Boolean(seat.isWindow),
      isLeft: seat.isLuggage ? false : Boolean(seat.isLeft),
      sourceIsLeft: Boolean(seat.isLeft),
      isRight: seat.isLuggage ? false : Boolean(seat.isRight),
      sourceIsRight: Boolean(seat.isRight),
      isBackSeat: seat.isLuggage ? false : seat.kind === "back",
      sourceIsBackSeat: seat.kind === "back",
      isLuggage: Boolean(seat.isLuggage),
      isActive: Boolean(isConfiguredSeat(seat)),
    })),
    editorRows,
    preview: {
      sideRows: layoutData.previewSideRows,
      backRows: layoutData.previewBackRows,
      luggageRows: layoutData.previewLuggageRows,
    },
  };
}

function buildStaticSeatLayoutPayload(seatLayoutState) {
  const layoutData = buildEditorLayoutData(
    seatLayoutState.staticSeats,
    seatLayoutState.leftSeatsPerRow,
    seatLayoutState.rightSeatsPerRow,
  );
  const clientSeatLayout = buildClientSeatLayoutPayload(seatLayoutState, layoutData);

  return {
    name: String(seatLayoutState.formValues.name || "").trim() || getAutoSeatLayoutName(layoutData.totalSeats),
    title: getAutoSeatLayoutName(layoutData.totalSeats),
    code: seatLayoutState.layoutCode,
    layoutType: "custom_layout",
    deckType: "single",
    totalSeats: layoutData.totalSeats,
    total_seat: layoutData.totalSeats,
    rows: layoutData.rows,
    columns: layoutData.columns,
    setting_type_id: CUSTOM_SETTING_TYPE_ID,
    left_total_seats: layoutData.leftTotalSeats,
    right_total_seats: layoutData.rightTotalSeats,
    left_rows: layoutData.leftRows,
    right_rows: layoutData.rightRows,
    left_seats_per_row: layoutData.leftSeatsPerRow,
    right_seats_per_row: layoutData.rightSeatsPerRow,
    back_seats_count: layoutData.backSeatsCount,
    luggage_spaces: [],
    luggageSpaces: [],
    seat_layout: layoutData.layoutStructure,
    layoutStructure: layoutData.layoutStructure,
    clientSeatLayout,
    client_seat_layout: clientSeatLayout,
  };
}

function getSeatLayoutPayloadSignature(seatLayoutState) {
  return JSON.stringify(buildStaticSeatLayoutPayload(seatLayoutState));
}

async function fetchAllItems(fetcher, params = {}) {
  const items = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const response = await fetcher({
      ...params,
      page,
      limit: PAGE_SIZE,
      pageSize: PAGE_SIZE,
    });
    const currentItems = extractCollection(response);
    const pagination = extractPagination(response);

    items.push(...currentItems);

    if (pagination?.totalPages) {
      hasMore = page < Number(pagination.totalPages);
    } else {
      hasMore = currentItems.length === PAGE_SIZE;
    }

    page += 1;
  }

  return items;
}

function getScheduleBusId(schedule) {
  const bus = schedule?.bus || schedule?.busId || null;
  return typeof bus === "object" ? getEntityId(bus) : bus;
}

function getScheduleRouteEntity(schedule) {
  return schedule?.route || schedule?.routeId || null;
}

function getScheduleRouteId(schedule) {
  const route = getScheduleRouteEntity(schedule);
  return typeof route === "object" ? getEntityId(route) : route;
}

function getRouteOptionLabel(route) {
  return [
    `${route?.source || "Unknown source"} to ${route?.destination || "Unknown destination"}`,
    route?.estimatedDuration || "Duration N/A",
    route?.distanceKm ? `${route.distanceKm} km` : "Distance N/A",
  ].join(" - ");
}

function BusForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const busNumberFieldRef = useRef(null);
  const initialSeatLayoutSignatureRef = useRef("");
  const [busValues, setBusValues] = useState(defaultBusValues);
  const [existingBuses, setExistingBuses] = useState([]);
  const [existingRoutes, setExistingRoutes] = useState([]);
  const [existingSchedules, setExistingSchedules] = useState([]);
  const [seatLayoutState, setSeatLayoutState] = useState(getDefaultSeatLayoutState);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [previewLayout, setPreviewLayout] = useState(null);
  const [isBusNumberDropdownOpen, setIsBusNumberDropdownOpen] = useState(false);
  const [selectedRelatedBusId, setSelectedRelatedBusId] = useState("");
  const [selectedRelatedRouteId, setSelectedRelatedRouteId] = useState("");

  const pageTitle = useMemo(() => (isEditMode ? "Edit Bus" : "Create Bus"), [isEditMode]);
  const layoutData = useMemo(
    () =>
      buildEditorLayoutData(
        seatLayoutState.staticSeats,
        seatLayoutState.leftSeatsPerRow,
        seatLayoutState.rightSeatsPerRow,
      ),
    [seatLayoutState.leftSeatsPerRow, seatLayoutState.rightSeatsPerRow, seatLayoutState.staticSeats],
  );
  const editorBoxRows = useMemo(
    () =>
      buildEditorBoxRows(
        seatLayoutState.staticSeats,
        seatLayoutState.leftSeatsPerRow,
        seatLayoutState.rightSeatsPerRow,
      ),
    [seatLayoutState.leftSeatsPerRow, seatLayoutState.rightSeatsPerRow, seatLayoutState.staticSeats],
  );
  const seatCount = useMemo(() => layoutData.totalSeats, [layoutData]);
  const luggageCount = useMemo(() => layoutData.luggageCount, [layoutData]);
  const windowCount = useMemo(() => layoutData.windowSeatsCount, [layoutData]);
  const leftCount = useMemo(() => layoutData.leftTotalSeats, [layoutData]);
  const rightCount = useMemo(() => layoutData.rightTotalSeats, [layoutData]);
  const backCount = useMemo(() => layoutData.backSeatsCount, [layoutData]);
  const busNumberSuggestions = useMemo(() => {
    const normalizedSearch = String(busValues.busNumber || "").trim().toLowerCase();

    if (isEditMode || !normalizedSearch) {
      return [];
    }

    return existingBuses
      .filter((bus) => String(bus?.busNumber || "").trim())
      .filter((bus) => String(bus?.busNumber || "").toLowerCase().includes(normalizedSearch))
      .sort((leftBus, rightBus) => {
        const leftBusNumber = String(leftBus?.busNumber || "");
        const rightBusNumber = String(rightBus?.busNumber || "");
        const leftStartsWith = leftBusNumber.toLowerCase().startsWith(normalizedSearch);
        const rightStartsWith = rightBusNumber.toLowerCase().startsWith(normalizedSearch);

        if (leftStartsWith !== rightStartsWith) {
          return leftStartsWith ? -1 : 1;
        }

        return leftBusNumber.localeCompare(rightBusNumber);
      })
      .slice(0, 6);
  }, [busValues.busNumber, existingBuses, isEditMode]);
  const selectedRelatedBus = useMemo(
    () => existingBuses.find((bus) => String(getEntityId(bus)) === String(selectedRelatedBusId)) || null,
    [existingBuses, selectedRelatedBusId],
  );
  const relatedRouteSuggestions = useMemo(() => {
    if (!selectedRelatedBusId) {
      return [];
    }

    const routeMap = new Map();

    existingSchedules.forEach((schedule) => {
      if (String(getScheduleBusId(schedule)) !== String(selectedRelatedBusId)) {
        return;
      }

      const scheduleRoute = getScheduleRouteEntity(schedule);
      const scheduleRouteId = String(getScheduleRouteId(schedule) || "");

      if (!scheduleRouteId) {
        return;
      }

      const resolvedRoute =
        existingRoutes.find((route) => String(getEntityId(route)) === scheduleRouteId) ||
        (typeof scheduleRoute === "object" ? scheduleRoute : null);

      if (resolvedRoute && !routeMap.has(scheduleRouteId)) {
        routeMap.set(scheduleRouteId, resolvedRoute);
      }
    });

    return [...routeMap.values()].sort((leftRoute, rightRoute) =>
      getRouteOptionLabel(leftRoute).localeCompare(getRouteOptionLabel(rightRoute)),
    );
  }, [existingRoutes, existingSchedules, selectedRelatedBusId]);

  useEffect(() => {
    setBusValues((current) => {
      const nextTotalSeats = seatCount ? String(seatCount) : "";

      if (current.totalSeats === nextTotalSeats) {
        return current;
      }

      return {
        ...current,
        totalSeats: nextTotalSeats,
      };
    });
  }, [seatCount]);

  useEffect(() => {
    setSeatLayoutState((current) => {
      const currentName = String(current.formValues.name || "").trim();

      if (currentName && !isGeneratedSeatLayoutName(currentName)) {
        return current;
      }

      const nextName = getAutoSeatLayoutName(seatCount || current.staticSeats.length || DEFAULT_STATIC_SEAT_COUNT);

      if (currentName === nextName) {
        return current;
      }

      return {
        ...current,
        formValues: {
          ...current.formValues,
          name: nextName,
        },
      };
    });
  }, [seatCount]);

  useEffect(() => {
    async function loadForm() {
      setIsLoading(true);
      setError(null);

      try {
        if (!isEditMode) {
          initialSeatLayoutSignatureRef.current = "";
          const [busItems, routeItems, scheduleItems] = await Promise.all([
            fetchAllItems(listBuses),
            fetchAllItems(getRoutes),
            fetchAllItems(getSchedules),
          ]);
          setExistingBuses(busItems);
          setExistingRoutes(routeItems);
          setExistingSchedules(scheduleItems);
          setBusValues(defaultBusValues);
          setSeatLayoutState(getDefaultSeatLayoutState());
          setPreviewLayout(null);
          return;
        }

        setExistingBuses([]);
        setExistingRoutes([]);
        setExistingSchedules([]);
        const busResponse = await getBusById(id);
        const nextBus = busFromResponse(busResponse);
        const normalizedBus = normalizeBusFormValues(nextBus);
        let seatLayoutRecord =
          typeof nextBus?.seatLayout === "object"
            ? nextBus.seatLayout
            : typeof nextBus?.seatLayoutId === "object"
              ? nextBus.seatLayoutId
              : null;

        if (!seatLayoutRecord && normalizedBus.seatLayout) {
          try {
            const seatLayoutResponse = await getEntity("seat-layouts", normalizedBus.seatLayout);
            seatLayoutRecord = seatLayoutFromResponse(seatLayoutResponse);
          } catch {
            seatLayoutRecord = null;
          }
        }

        const nextSeatLayoutState = seatLayoutRecord
          ? getSeatLayoutStateFromRecord(seatLayoutRecord)
          : getDefaultSeatLayoutState();

        initialSeatLayoutSignatureRef.current = getSeatLayoutPayloadSignature(nextSeatLayoutState);

        setBusValues({
          busName: normalizedBus.busName,
          busNumber: normalizedBus.busNumber,
          totalSeats: normalizedBus.totalSeats,
          amenities: normalizedBus.amenities,
        });
        setSeatLayoutState(nextSeatLayoutState);
        setPreviewLayout(null);
      } catch (nextError) {
        setError(normalizeBusApiError(nextError));
      } finally {
        setIsLoading(false);
      }
    }

    loadForm();
  }, [id, isEditMode]);

  useEffect(() => {
    if (!selectedRelatedBusId || relatedRouteSuggestions.length === 0) {
      setSelectedRelatedRouteId("");
      return;
    }

    setSelectedRelatedRouteId((current) => {
      const isStillValid = relatedRouteSuggestions.some((route) => String(getEntityId(route)) === String(current));
      return isStillValid ? current : String(getEntityId(relatedRouteSuggestions[0]) || "");
    });
  }, [relatedRouteSuggestions, selectedRelatedBusId]);

  function clearFieldError(fieldName) {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const nextErrors = { ...current };
      delete nextErrors[fieldName];
      return nextErrors;
    });
  }

  function handleBusChange(event) {
    const { name, value } = event.target;

    setBusValues((current) => ({
      ...current,
      [name]: value,
    }));
    if (name === "busNumber" && !isEditMode) {
      setSelectedRelatedBusId("");
      setSelectedRelatedRouteId("");
      setIsBusNumberDropdownOpen(true);
    }
    setError(null);
    clearFieldError(name);
  }

  function handleBusNumberSuggestionSelect(bus) {
    setBusValues((current) => ({
      ...current,
      busNumber: String(bus?.busNumber || "").trim(),
      busName: current.busName || String(bus?.busName || "").trim(),
    }));
    setSelectedRelatedBusId(String(getEntityId(bus) || ""));
    setIsBusNumberDropdownOpen(false);
    setError(null);
    clearFieldError("busNumber");
  }

  function handleSeatLayoutFieldChange(event) {
    const { name, value } = event.target;

    setSeatLayoutState((current) => ({
      ...current,
      ...(name === "leftSeatsPerRow" || name === "rightSeatsPerRow" || name === "totalBoxCount"
        ? { [name]: value }
        : {
            formValues: {
              ...current.formValues,
              [name]: value,
            },
          }),
    }));
    setPreviewLayout(null);
    setError(null);
    clearFieldError(name);
    clearFieldError("layoutStructure");
  }

  function handleApplyBoxCount() {
    const nextBoxCount = normalizeBoxCount(seatLayoutState.totalBoxCount, 0);

    if (nextBoxCount <= 0) {
      setFieldErrors((current) => ({
        ...current,
        totalBoxCount: ["Enter a valid total box count."],
      }));
      return;
    }

    setSeatLayoutState((current) => ({
      ...current,
      totalBoxCount: String(nextBoxCount),
      staticSeats: resizeStaticSeats(current.staticSeats, nextBoxCount),
    }));
    setPreviewLayout(null);
    setError(null);
    clearFieldError("totalBoxCount");
    clearFieldError("layoutStructure");
  }

  function updateStaticSeat(index, updater) {
    setSeatLayoutState((current) => ({
      ...current,
      staticSeats: current.staticSeats.map((seat, seatIndex) =>
        seatIndex === index ? updater(seat) : seat,
      ),
    }));
    setPreviewLayout(null);
    setError(null);
    clearFieldError("layoutStructure");
    clearFieldError("totalSeats");
  }

  function handleWindowToggle(index) {
    updateStaticSeat(index, (seat) => ({
      ...seat,
      isWindow: !seat.isWindow,
    }));
  }

  function handleLuggageModeToggle() {
    setSeatLayoutState((current) => ({
      ...current,
      isLuggageMode: !current.isLuggageMode,
    }));
    setPreviewLayout(null);
  }

  function handleSeatCardClick(index) {
    if (!seatLayoutState.isLuggageMode) {
      return;
    }

    updateStaticSeat(index, (seat) => ({
      ...seat,
      isLuggage: !seat.isLuggage,
    }));
  }

  function handleSeatNumberChange(index, value) {
    updateStaticSeat(index, (seat) => ({
      ...seat,
      seatNumber: value,
    }));
  }

  function handleSideChange(index, side, checked) {
    updateStaticSeat(index, (seat) => ({
      ...seat,
      kind: seat.kind === "back" && checked ? "seat" : seat.kind,
      isLeft: side === "left" ? checked : false,
      isRight: side === "right" ? checked : false,
    }));
  }

  function handleSeatTypeChange(index, kind) {
    updateStaticSeat(index, (seat) => ({
      ...seat,
      kind:
        kind === "luggage"
          ? seat.kind
          : seat.kind === "back"
            ? "seat"
            : "back",
      isLeft: kind === "back" && seat.kind !== "back" ? false : seat.isLeft,
      isRight: kind === "back" && seat.kind !== "back" ? false : seat.isRight,
    }));
  }

  function handlePreviewLayout() {
    const seatValidationErrors = getSeatValidationErrors(
      seatLayoutState.staticSeats,
      seatLayoutState.leftSeatsPerRow,
      seatLayoutState.rightSeatsPerRow,
    );

    if (seatValidationErrors.length > 0) {
      setFieldErrors((current) => ({
        ...current,
        layoutStructure: seatValidationErrors,
      }));
      setError({
        message: "Please fix the seat layout before previewing.",
        errors: seatValidationErrors,
      });
      setPreviewLayout(null);
      return;
    }

    if (layoutData.totalSeats <= 0) {
      const message = "Add at least one valid left, right, or back seat before previewing.";
      setFieldErrors((current) => ({
        ...current,
        layoutStructure: [message],
      }));
      setError({
        message,
        errors: [message],
      });
      setPreviewLayout(null);
      return;
    }

    setFieldErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.layoutStructure;
      return nextErrors;
    });
    setError(null);
    setPreviewLayout(layoutData);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    const busValidationErrors = validateBusForm({
      ...busValues,
      totalSeats: seatCount ? String(seatCount) : "",
    });
    const nextFieldErrors = { ...busValidationErrors };

    if (!String(seatLayoutState.formValues.name || "").trim()) {
      nextFieldErrors.name = ["Layout name is required."];
    }

    const seatValidationErrors = getSeatValidationErrors(
      seatLayoutState.staticSeats,
      seatLayoutState.leftSeatsPerRow,
      seatLayoutState.rightSeatsPerRow,
    );

    if (seatValidationErrors.length > 0) {
      nextFieldErrors.layoutStructure = seatValidationErrors;
    } else if (layoutData.totalSeats <= 0) {
      nextFieldErrors.layoutStructure = ["Add at least one valid seat before saving the bus."];
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      setError({
        message: "Please fix the highlighted fields before submitting.",
        errors: Object.values(nextFieldErrors).flat(),
      });
      return;
    }

    setIsSubmitting(true);
    setFieldErrors({});

    try {
      const seatLayoutPayload = buildStaticSeatLayoutPayload(seatLayoutState);
      const hasSeatLayoutChanges =
        !isEditMode || getSeatLayoutPayloadSignature(seatLayoutState) !== initialSeatLayoutSignatureRef.current;
      const payload = buildBusPayload(
        {
          ...busValues,
          totalSeats: String(seatCount),
        },
        hasSeatLayoutChanges ? seatLayoutPayload : null,
      );
      const response = isEditMode ? await updateBus(id, payload) : await createBus(payload);
      const nextBus = busFromResponse(response);
      const nextId = nextBus?._id || nextBus?.id || id;
      let notice = response.message || `Bus ${isEditMode ? "updated" : "created"} successfully.`;

      if (!isEditMode && nextId) {
        const publishResponse = await publishBus(nextId);
        notice = publishResponse?.message || "Bus created and published successfully.";
      }

      const nextPath =
        !isEditMode && nextId && selectedRelatedRouteId
          ? `/buses/${nextId}/publish-flow?route=${encodeURIComponent(selectedRelatedRouteId)}`
          : nextId
            ? `/buses/${nextId}`
            : "/buses";

      navigate(nextPath, {
        state: {
          notice,
        },
      });
    } catch (nextError) {
      const normalizedError = normalizeBusApiError(nextError);
      setError(normalizedError);
      setFieldErrors(normalizedError.fieldErrors || {});
    } finally {
      setIsSubmitting(false);
    }
  }

  function renderSeatBox(displaySeat, sourceSeat, index) {
    const isPreviewLuggageBlock = displaySeat.type === "luggage";
    const seatBoxVariant = displaySeat.type || sourceSeat.kind;

    return (
      <div
        key={`static-seat-${displaySeat.seatIndex}-${seatBoxVariant}`}
        onClick={() => {
          if (seatLayoutState.isLuggageMode) {
            handleSeatCardClick(index);
          }
        }}
        className={`min-w-0 overflow-hidden rounded-[24px] border p-2.5 shadow-sm transition sm:p-3 ${
          isPreviewLuggageBlock
            ? "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50"
            : "border-slate-200 bg-gradient-to-br from-white via-slate-50 to-indigo-50"
        } ${seatLayoutState.isLuggageMode ? "cursor-pointer hover:shadow-md" : ""}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <span className="shrink-0 rounded-full bg-slate-900 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white sm:text-[10px]">
            Box {displaySeat.seatIndex}
          </span>
          <span
            className={`max-w-full truncate rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] sm:text-[10px] ${
              isPreviewLuggageBlock
                ? "bg-amber-100 text-amber-800"
                : sourceSeat.kind === "back"
                  ? "bg-indigo-100 text-indigo-800"
                  : "bg-indigo-50 text-indigo-700"
            }`}
          >
            {isPreviewLuggageBlock ? "luggage" : sourceSeat.kind}
          </span>
        </div>

        <div
          onClick={(event) => event.stopPropagation()}
          className={`mt-3 flex min-h-[92px] items-center justify-center rounded-[20px] border px-2.5 py-2.5 text-center sm:min-h-[104px] sm:px-3 sm:py-3 ${
            isPreviewLuggageBlock
              ? "border-amber-200 bg-amber-100/80 text-amber-900"
              : sourceSeat.isLuggage
                ? "border-amber-200 bg-amber-50/80 text-slate-900"
                : "border-slate-200 bg-white text-slate-900"
          }`}
        >
          {isPreviewLuggageBlock ? (
            <div className="w-full min-w-0">
              <span className="block truncate text-sm font-black sm:text-base">Luggage</span>
              <p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-700 sm:text-xs">
                Box {displaySeat.seatIndex}
              </p>
            </div>
          ) : (
            <div className="w-full min-w-0 text-left">
              {sourceSeat.isLuggage ? (
                <div className="mb-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-amber-800 sm:text-[11px]">
                  Luggage block 
                </div>
              ) : null}
              <label
                htmlFor={`seat-number-${displaySeat.seatIndex}-${seatBoxVariant}`}
                className="mb-1 block truncate text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 sm:text-[11px]"
              >
                Seat Number
              </label>
              <input
                id={`seat-number-${displaySeat.seatIndex}-${seatBoxVariant}`}
                type="number"
                min="1"
                step="1"
                value={sourceSeat.seatNumber}
                onChange={(event) => handleSeatNumberChange(index, event.target.value)}
                placeholder="Enter number"
                className="w-full min-w-0 rounded-2xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-semibold text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}
        </div>

        {!isPreviewLuggageBlock ? (
          <>
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-[10px] font-bold text-slate-600 sm:gap-2 sm:text-xs">
              <label
                onClick={(event) => event.stopPropagation()}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/80 px-1.5 py-2 text-center shadow-sm sm:px-2"
              >
                <span>W</span>
                <input
                  type="checkbox"
                  checked={sourceSeat.isWindow}
                  onChange={() => handleWindowToggle(index)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              <label
                onClick={(event) => event.stopPropagation()}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/80 px-1.5 py-2 text-center shadow-sm sm:px-2"
              >
                <span>L</span>
                <input
                  type="checkbox"
                  checked={sourceSeat.isLeft}
                  onChange={(event) => handleSideChange(index, "left", event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              <label
                onClick={(event) => event.stopPropagation()}
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/80 px-1.5 py-2 text-center shadow-sm sm:px-2"
              >
                <span>R</span>
                <input
                  type="checkbox"
                  checked={sourceSeat.isRight}
                  onChange={(event) => handleSideChange(index, "right", event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            </div>

            <div onClick={(event) => event.stopPropagation()} className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleSeatTypeChange(index, "seat")}
                className={`rounded-2xl px-2.5 py-2 text-xs font-bold transition sm:text-sm ${
                  sourceSeat.kind === "back"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Back Seat
              </button>

              <button
                type="button"
                onClick={() => handleSeatCardClick(index)}
                disabled={!seatLayoutState.isLuggageMode}
                className="rounded-2xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              >
                {sourceSeat.isLuggage ? "Remove Luggage" : "Luggage Area"}
              </button>
            </div>
          </>
        ) : null}
      </div>
    );
  }

  if (isLoading) {
    return <Loader label={`Loading bus ${isEditMode ? "details" : "form"}...`} />;
  }

  return (
    <div className="page-shell">
      <section className="hero-panel py-5 text-white">
        <div className="absolute -left-10 top-0 h-32 w-32 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute right-0 top-0 h-36 w-36 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-2xl">
            <span className="section-kicker">Fleet builder</span>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">{pageTitle}</h1>
            <p className="mt-2 max-w-xl text-sm text-sky-100/82">
              Create the bus and configure its seat layout in the same workflow.
            </p>
          </div>
          <Link
            to="/buses"
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Link to="/buses" className="secondary-button">
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <div className="rounded-full border border-slate-200 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm">
          Buses
        </div>
      </div>

      {error ? <ErrorMessage message={error.message} errors={error.errors} /> : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="glass-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Bus Details</h2>
              <p className="mt-1 text-sm text-slate-500">
                Fill in the main fleet record before publishing.
              </p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              Single Flow Setup
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label htmlFor="busName" className="mb-2 block text-sm font-semibold text-slate-700">
                Bus Name
              </label>
              <input
                id="busName"
                name="busName"
                type="text"
                value={busValues.busName}
                onChange={handleBusChange}
                placeholder="Volvo Executive"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.busName} />
            </div>

            <div
              ref={busNumberFieldRef}
              className="relative"
              onBlurCapture={(event) => {
                if (!busNumberFieldRef.current?.contains(event.relatedTarget)) {
                  setIsBusNumberDropdownOpen(false);
                }
              }}
            >
              <label htmlFor="busNumber" className="mb-2 block text-sm font-semibold text-slate-700">
                Bus Number
              </label>
              <input
                id="busNumber"
                name="busNumber"
                type="text"
                value={busValues.busNumber}
                onChange={handleBusChange}
                onFocus={() => {
                  if (!isEditMode) {
                    setIsBusNumberDropdownOpen(true);
                  }
                }}
                placeholder="BUS-102"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              {!isEditMode && isBusNumberDropdownOpen && busNumberSuggestions.length > 0 ? (
                <div className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="border-b border-slate-100 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
                    Matching Buses
                  </div>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {busNumberSuggestions.map((bus) => (
                      <button
                        key={getEntityId(bus) || `${bus.busNumber}-${bus.busName}`}
                        type="button"
                        onClick={() => handleBusNumberSuggestionSelect(bus)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-800">
                            {bus?.busNumber || "No bus number"}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {bus?.busName || "Unnamed bus"}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                          Existing
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <FieldError errors={fieldErrors.busNumber} />
            </div>

            {!isEditMode && selectedRelatedBus && relatedRouteSuggestions.length > 0 ? (
              <div>
                <label htmlFor="relatedRouteId" className="mb-2 block text-sm font-semibold text-slate-700">
                  Existing Route Suggestion
                </label>
                <select
                  id="relatedRouteId"
                  name="relatedRouteId"
                  value={selectedRelatedRouteId}
                  onChange={(event) => setSelectedRelatedRouteId(event.target.value)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
                >
                  {relatedRouteSuggestions.map((route) => (
                    <option key={getEntityId(route)} value={getEntityId(route)}>
                      {getRouteOptionLabel(route)}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-slate-400">
                  Routes already used with {selectedRelatedBus.busName || selectedRelatedBus.busNumber}. After saving,
                  we will open bus setup with this route preselected.
                </p>
              </div>
            ) : null}

            <div>
              <label htmlFor="totalSeats" className="mb-2 block text-sm font-semibold text-slate-700">
                Total Seats
              </label>
              <input
                id="totalSeats"
                name="totalSeats"
                type="text"
                value={busValues.totalSeats}
                readOnly
                placeholder="Generated from layout"
                className="w-full rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 outline-none"
              />
              <p className="mt-2 text-xs text-slate-400">
                This value is derived from boxes that have a seat number and are marked as left, right, or back seats.
              </p>
              <FieldError errors={fieldErrors.totalSeats} />
            </div>

            <div>
              <label htmlFor="amenities" className="mb-2 block text-sm font-semibold text-slate-700">
                Amenities
              </label>
              <input
                id="amenities"
                name="amenities"
                type="text"
                value={busValues.amenities}
                onChange={handleBusChange}
                placeholder="AC, Charging Point, Water Bottle"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <p className="mt-2 text-xs text-slate-400">Separate multiple amenities with commas.</p>
              <FieldError errors={fieldErrors.amenities} />
            </div>
          </div>
        </section>

        <section className="glass-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
              <Settings2 className="h-3.5 w-3.5" />
              Seat Layout Setup
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
              {seatLayoutState.staticSeats.length} Static Boxes
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div>
              <label htmlFor="name" className="mb-2 block text-sm font-semibold text-slate-700">
                Layout Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                value={seatLayoutState.formValues.name}
                onChange={handleSeatLayoutFieldChange}
                placeholder="25 Seat Layout"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <p className="mt-2 text-xs text-slate-400">
                Use `L` and `R` to place seats on the two sides with an aisle between them. Set seats per row for both sides, use `Back Seat` for rear seats, and use luggage mode for client-side luggage areas.
              </p>
              <FieldError errors={fieldErrors.name} />
            </div>

            <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Seats {seatCount}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Luggage {luggageCount}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Window {windowCount}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Left {leftCount}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Right {rightCount}
                </span>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
                  Back {backCount}
                </span>
              </div>
              <FieldError errors={fieldErrors.layoutStructure} />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div>
              <label htmlFor="totalBoxCount" className="mb-2 block text-sm font-semibold text-slate-700">
                Total Boxes
              </label>
              <input
                id="totalBoxCount"
                name="totalBoxCount"
                type="number"
                min="1"
                value={seatLayoutState.totalBoxCount}
                onChange={handleSeatLayoutFieldChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />

              <FieldError errors={fieldErrors.totalBoxCount} />
            </div>

            <button
              type="button"
              onClick={handleApplyBoxCount}
              className="inline-flex items-center justify-center self-end rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Update Boxes
            </button>

            <div>
              <label htmlFor="leftSeatsPerRow" className="mb-2 block text-sm font-semibold text-slate-700">
                Left Side Seats Per Row
              </label>
              <input
                id="leftSeatsPerRow"
                name="leftSeatsPerRow"
                type="number"
                min="1"
                value={seatLayoutState.leftSeatsPerRow}
                onChange={handleSeatLayoutFieldChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.leftSeatsPerRow} />
            </div>

            <div>
              <label htmlFor="rightSeatsPerRow" className="mb-2 block text-sm font-semibold text-slate-700">
                Right Side Seats Per Row
              </label>
              <input
                id="rightSeatsPerRow"
                name="rightSeatsPerRow"
                type="number"
                min="1"
                value={seatLayoutState.rightSeatsPerRow}
                onChange={handleSeatLayoutFieldChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-indigo-300 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
              <FieldError errors={fieldErrors.rightSeatsPerRow} />
            </div>

            <button
              type="button"
              onClick={handleLuggageModeToggle}
              className={`inline-flex items-center justify-center self-end rounded-2xl px-5 py-3 text-sm font-bold transition xl:min-w-[180px] ${
                seatLayoutState.isLuggageMode
                  ? "bg-amber-500 text-white shadow-md shadow-amber-200"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {seatLayoutState.isLuggageMode ? "Luggage Mode On" : "Luggage Mode Off"}
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {editorBoxRows.map((row) => (
              <div key={`editor-row-${row.rowNumber}`} className="rounded-[26px] bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                    Row {row.rowNumber}
                  </span>
                </div>

                <div className="-mx-1 overflow-x-auto px-1 pb-2">
                  <div
                    className="grid items-start gap-3"
                    style={{
                      gridTemplateColumns: "minmax(0,1fr) 82px minmax(0,1fr)",
                      minWidth: `${getRowMinWidth(layoutData.leftSeatsPerRow, layoutData.rightSeatsPerRow)}px`,
                    }}
                  >
                    <div
                      className="grid gap-3"
                      style={{
                        gridTemplateColumns: `repeat(${Math.max(layoutData.leftSeatsPerRow, 1)}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: layoutData.leftSeatsPerRow }, (_, columnIndex) => {
                        const seat = row.leftSeats[columnIndex];

                        if (!seat) {
                          return (
                            <div
                              key={`editor-left-empty-${row.rowNumber}-${columnIndex}`}
                              className="min-h-[92px] rounded-[24px] border border-dashed border-slate-200 bg-white/60 sm:min-h-[104px]"
                            />
                          );
                        }

                        const seatIndex = seat.seatIndex - 1;
                        return renderSeatBox(seat, seat, seatIndex);
                      })}
                    </div>

                    <div className="flex min-h-[92px] items-center justify-center rounded-[20px] bg-white px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 shadow-inner sm:min-h-[104px] sm:text-[11px]">
                      Aisle
                    </div>

                    <div
                      className="grid gap-3"
                      style={{
                        gridTemplateColumns: `repeat(${Math.max(layoutData.rightSeatsPerRow, 1)}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: layoutData.rightSeatsPerRow }, (_, columnIndex) => {
                        const seat = row.rightSeats[columnIndex];

                        if (!seat) {
                          return (
                            <div
                              key={`editor-right-empty-${row.rowNumber}-${columnIndex}`}
                              className="min-h-[92px] rounded-[24px] border border-dashed border-slate-200 bg-white/60 sm:min-h-[104px]"
                            />
                          );
                        }

                        const seatIndex = seat.seatIndex - 1;
                        return renderSeatBox(seat, seat, seatIndex);
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handlePreviewLayout}
              className="inline-flex items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 px-5 py-3 text-sm font-bold text-indigo-700 transition hover:bg-indigo-100"
            >
              Preview Layout
            </button>
          </div>
        </section>

        {previewLayout ? (
          <section className="glass-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Seat Layout Preview</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Left and right seats are grouped using the seats-per-row values you selected, with an aisle between them and back seats below.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Total {previewLayout.totalSeats}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Window {previewLayout.windowSeatsCount}
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  Luggage {previewLayout.luggageCount}
                </span>
              </div>
            </div>

            <div className="mt-6 rounded-[28px] bg-gradient-to-b from-slate-50 via-white to-slate-50 p-4 shadow-inner">
              <div className="space-y-4">
                {previewLayout.previewSideRows.map((row) => (
                  <div key={`preview-row-${row.rowNumber}`} className="rounded-[24px] bg-white p-4 shadow-sm">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                        Row {row.rowNumber}
                      </span>
                    </div>

                    <div
                      className="grid items-start gap-4"
                      style={{ gridTemplateColumns: "minmax(0,1fr) 88px minmax(0,1fr)" }}
                    >
                      <div className="flex min-h-16 flex-wrap gap-2">
                        {row.leftSeats.length > 0 ? (
                          row.leftSeats.map((seat) => (
                            <div
                              key={`preview-left-${row.rowNumber}-${seat.seatIndex}`}
                              className={`rounded-2xl px-3 py-2 text-sm font-bold ${
                                seat.type === "luggage"
                                  ? "border border-amber-200 bg-amber-50 text-amber-800"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {seat.type === "luggage" ? "Luggage" : getPreviewSeatLabel(seat)}
                            </div>
                          ))
                        ) : (
                          <div className="rounded-2xl border border-dashed border-slate-200 px-3 py-2 text-sm text-slate-400">
                            No left seats
                          </div>
                        )}
                      </div>

                      <div className="flex min-h-16 items-center justify-center rounded-[22px] bg-slate-100 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
                        Aisle
                      </div>

                      <div className="flex min-h-16 flex-wrap justify-start gap-2">
                        {row.rightSeats.length > 0 ? (
                          row.rightSeats.map((seat) => (
                            <div
                              key={`preview-right-${row.rowNumber}-${seat.seatIndex}`}
                              className={`rounded-2xl px-3 py-2 text-sm font-bold ${
                                seat.type === "luggage"
                                  ? "border border-amber-200 bg-amber-50 text-amber-800"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {seat.type === "luggage" ? "Luggage" : getPreviewSeatLabel(seat)}
                            </div>
                          ))
                        ) : (
                          <div className="rounded-2xl border border-dashed border-slate-200 px-3 py-2 text-sm text-slate-400">
                            No right seats
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {previewLayout.previewBackRows.length > 0 ? (
                  <div className="rounded-[24px] bg-white p-4 shadow-sm">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                        Back Seats
                      </span>
                    </div>

                    <div className="space-y-3">
                      {previewLayout.previewBackRows.map((row) => (
                        <div key={`preview-back-row-${row.rowNumber}`} className="flex flex-wrap gap-2">
                          {row.seats.map((seat) => (
                            <div
                              key={`preview-back-${row.rowNumber}-${seat.seatIndex}`}
                              className={`rounded-2xl px-3 py-2 text-sm font-bold ${
                                seat.type === "luggage"
                                  ? "border border-amber-200 bg-amber-50 text-amber-800"
                                  : "border border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              {seat.type === "luggage" ? "Luggage" : getPreviewSeatLabel(seat)}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {previewLayout.previewLuggageRows.length > 0 ? (
                  <div className="rounded-[24px] bg-white p-4 shadow-sm">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="rounded-full bg-amber-500 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white">
                        Luggage Areas
                      </span>
                    </div>

                    <div className="space-y-3">
                      {previewLayout.previewLuggageRows.map((row) => (
                        <div key={`preview-luggage-row-${row.rowNumber}`} className="flex flex-wrap gap-2">
                          {row.seats.map((seat) => (
                            <div
                              key={`preview-luggage-${row.rowNumber}-${seat.seatIndex}`}
                              className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800"
                            >
                              {seat.section === "back"
                                ? "Back luggage area"
                                : `${seat.section === "left" ? "Left" : "Right"} luggage area`}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        ) : null}

        <section className="glass-panel p-6">
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link to="/buses" className="secondary-button">
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="primary-button disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {isSubmitting ? "Saving..." : isEditMode ? "Update Bus" : "Create Bus"}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}

export default BusForm;
