import {
  extractEntity,
  flattenErrors,
  getFriendlyErrorMessage,
  sanitizeErrorText,
} from "../../utils/helpers";

export interface SeatSettingOption {
  id: number;
  title: string;
  total_seat: number;
  isCustom?: boolean;
}

export interface SeatLayoutFormValues {
  name: string;
  status: string;
}

export interface SeatLayoutEditorState {
  formValues: SeatLayoutFormValues;
  seatSettings: SeatSettingOption[];
  selectedSettingTypeId: number | null;
  manualTotalSeat: string;
  leftTotalSeats: string;
  rightTotalSeats: string;
  leftRows: string;
  rightRows: string;
  leftSeatsPerRow: string;
  rightSeatsPerRow: string;
  backSeatsCount: string;
  luggageSpaces: string[];
}

export type FieldErrors = Record<string, string[]>;

export type SeatSection = "left" | "right" | "back";
type SeatCellKind = "seat" | "luggage";
type LayoutItemType = "seat" | "luggage" | "walkway";

interface LayoutApiErrorEntry {
  path?: string;
  param?: string;
  field?: string;
  msg?: string;
  message?: string;
}

interface LayoutApiErrorResponse {
  errors?: Array<LayoutApiErrorEntry | string>;
  message?: string;
}

interface LayoutApiErrorShape {
  response?: {
    data?: LayoutApiErrorResponse;
  };
  message?: string;
}

interface SeatLayoutRecord {
  _id?: string;
  id?: string | number;
  name?: string;
  title?: string;
  code?: string;
  status?: string;
  totalSeats?: number;
  total_seat?: number;
  capacity?: number;
  setting_type_id?: number;
  left_total_seats?: number;
  right_total_seats?: number;
  left_rows?: number;
  right_rows?: number;
  left_seats_per_row?: number;
  right_seats_per_row?: number;
  back_seats_count?: number;
  luggage_spaces?: Array<string | LuggageSpacePayload>;
  layoutStructure?: LayoutStructureItem[];
  seat_layout?: LayoutStructureItem[];
  rows?: number;
  columns?: number;
}

export interface LuggageSpacePayload {
  position_id: string;
  section: SeatSection;
  order: number;
}

interface BaseSectionPosition {
  id: string;
  section: SeatSection;
  order: number;
  row: number;
  column: number;
  isOverflow: boolean;
}

export interface LayoutSeatCell extends BaseSectionPosition {
  kind: SeatCellKind;
  seatNumber: number | null;
}

export interface SideLayoutRow {
  rowNumber: number;
  leftCells: Array<LayoutSeatCell | null>;
  rightCells: Array<LayoutSeatCell | null>;
}

export interface BackLayoutRow {
  rowNumber: number;
  cells: Array<LayoutSeatCell | null>;
}

export interface LayoutStructureItem {
  positionId: string;
  seatNumber: string;
  row: number;
  column: number;
  type: LayoutItemType;
  deck: "lower";
  section: SeatSection | "aisle";
  isWindow: boolean;
  order?: number;
  isOverflow?: boolean;
}

export interface GeneratedLayout {
  title: string;
  code: string;
  totalSeat: number;
  leftTotalSeats: number;
  rightTotalSeats: number;
  leftRows: number;
  rightRows: number;
  leftSeatsPerRow: number;
  rightSeatsPerRow: number;
  backSeatsCount: number;
  rows: number;
  columns: number;
  sideRows: SideLayoutRow[];
  backRows: BackLayoutRow[];
  seatCells: LayoutSeatCell[];
  luggageSpaces: string[];
  layoutStructure: LayoutStructureItem[];
}

interface NormalizedLayoutConfig {
  selectedSetting: SeatSettingOption;
  leftTotalSeats: number;
  rightTotalSeats: number;
  leftRows: number;
  rightRows: number;
  leftSeatsPerRow: number;
  rightSeatsPerRow: number;
  backSeatsCount: number;
}

interface InferredLayoutInputs {
  leftTotalSeats: number;
  rightTotalSeats: number;
  leftRows: number;
  rightRows: number;
  leftSeatsPerRow: number;
  rightSeatsPerRow: number;
  backSeatsCount: number;
  luggageSpaces: string[];
}

export interface ResolvedSeatStructureDraft {
  leftTotalSeats: number;
  rightTotalSeats: number;
  leftRows: number;
  rightRows: number;
  distributedSeatTotal: number;
}

export const STATIC_SEAT_SETTINGS: SeatSettingOption[] = [
  { id: 1, title: "40 Seated", total_seat: 40 },
  { id: 2, title: "42 Seated", total_seat: 42 },
  { id: 3, title: "52 Seated", total_seat: 52 },
  { id: 4, title: "60 Seated", total_seat: 60 },
];

export const STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

export const defaultSeatLayoutFormValues: SeatLayoutFormValues = {
  name: "",
  status: "active",
};

const CUSTOM_SETTING_ID_START = 1000;

function normalizePositiveInteger(value: unknown): number {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return 0;
  }

  return Math.floor(numericValue);
}

function normalizeNonNegativeInteger(value: unknown): number {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return 0;
  }

  return Math.floor(numericValue);
}

function buildSettingTitle(totalSeat: number): string {
  return `${totalSeat} Seated`;
}

export function seatLayoutFromResponse(response: unknown): SeatLayoutRecord | null {
  return extractEntity(response) as SeatLayoutRecord | null;
}

function parsePositionId(positionId: string): LuggageSpacePayload | null {
  const [section, order] = String(positionId || "").split("-");

  if ((section !== "left" && section !== "right" && section !== "back") || !order) {
    return null;
  }

  const normalizedOrder = normalizePositiveInteger(order);

  if (!normalizedOrder) {
    return null;
  }

  return {
    position_id: `${section}-${normalizedOrder}`,
    section,
    order: normalizedOrder,
  };
}

function sortPositionIds(positionIds: string[]): string[] {
  return [...positionIds].sort((leftId, rightId) => {
    const left = parsePositionId(leftId);
    const right = parsePositionId(rightId);

    if (!left || !right) {
      return leftId.localeCompare(rightId);
    }

    const sectionOrder = ["left", "right", "back"];
    const sectionDifference = sectionOrder.indexOf(left.section) - sectionOrder.indexOf(right.section);

    if (sectionDifference !== 0) {
      return sectionDifference;
    }

    return left.order - right.order;
  });
}

function getNextSeatSettingId(seatSettings: SeatSettingOption[]): number {
  const highestId = seatSettings.reduce(
    (maximumId, option) => Math.max(maximumId, normalizePositiveInteger(option.id)),
    CUSTOM_SETTING_ID_START,
  );

  return highestId + 1;
}

function ensureSeatSetting(
  seatSettings: SeatSettingOption[],
  totalSeat: number,
  preferredId?: number,
): { seatSettings: SeatSettingOption[]; option: SeatSettingOption | null } {
  if (totalSeat <= 0) {
    return {
      seatSettings: [...seatSettings],
      option: null,
    };
  }

  const existingOption =
    seatSettings.find((option) => option.total_seat === totalSeat) ||
    (preferredId
      ? seatSettings.find((option) => option.id === preferredId && option.total_seat === totalSeat)
      : undefined);

  if (existingOption) {
    return {
      seatSettings: [...seatSettings],
      option: existingOption,
    };
  }

  const nextOption: SeatSettingOption = {
    id: preferredId && preferredId > 0 ? preferredId : getNextSeatSettingId(seatSettings),
    title: buildSettingTitle(totalSeat),
    total_seat: totalSeat,
    isCustom: true,
  };

  return {
    seatSettings: [...seatSettings, nextOption],
    option: nextOption,
  };
}

export function createCustomSeatSetting(
  totalSeat: number,
  seatSettings: SeatSettingOption[],
): SeatSettingOption {
  return {
    id: getNextSeatSettingId(seatSettings),
    title: buildSettingTitle(totalSeat),
    total_seat: totalSeat,
    isCustom: true,
  };
}

export function getManualSeatSettingError(
  manualTotalSeat: string,
  seatSettings: SeatSettingOption[],
): string | null {
  const normalizedSeatCount = normalizePositiveInteger(manualTotalSeat);

  if (!normalizedSeatCount) {
    return "Total seat should be a positive number.";
  }

  if (seatSettings.some((option) => option.total_seat === normalizedSeatCount)) {
    return `A ${normalizedSeatCount} seated option already exists.`;
  }

  return null;
}

function getLayoutItems(layout: SeatLayoutRecord | null): LayoutStructureItem[] {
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

function getLuggageSpaceIds(layout: SeatLayoutRecord | null): string[] {
  if (!layout) {
    return [];
  }

  if (Array.isArray(layout.luggage_spaces) && layout.luggage_spaces.length > 0) {
    return sortPositionIds(
      layout.luggage_spaces
        .map((entry) =>
          typeof entry === "string" ? entry : entry?.position_id,
        )
        .filter((entry): entry is string => Boolean(parsePositionId(String(entry || "")))),
    );
  }

  return sortPositionIds(
    getLayoutItems(layout)
      .filter((item) => item.type === "luggage")
      .map((item) => item.positionId)
      .filter((entry): entry is string => Boolean(parsePositionId(String(entry || "")))),
  );
}

function inferLayoutInputs(layout: SeatLayoutRecord | null, totalSeat: number): InferredLayoutInputs {
  const leftTotalSeats = normalizePositiveInteger(layout?.left_total_seats);
  const rightTotalSeats = normalizePositiveInteger(layout?.right_total_seats);
  const leftRows = normalizePositiveInteger(layout?.left_rows);
  const rightRows = normalizePositiveInteger(layout?.right_rows);
  const leftSeatsPerRow = normalizePositiveInteger(layout?.left_seats_per_row);
  const rightSeatsPerRow = normalizePositiveInteger(layout?.right_seats_per_row);
  const backSeatsCount = normalizeNonNegativeInteger(layout?.back_seats_count);
  const luggageSpaces = getLuggageSpaceIds(layout);

  if (
    leftTotalSeats > 0 &&
    rightTotalSeats > 0 &&
    leftSeatsPerRow > 0 &&
    rightSeatsPerRow > 0
  ) {
    return {
      leftTotalSeats,
      rightTotalSeats,
      leftRows: leftRows || Math.ceil(leftTotalSeats / leftSeatsPerRow),
      rightRows: rightRows || Math.ceil(rightTotalSeats / rightSeatsPerRow),
      leftSeatsPerRow,
      rightSeatsPerRow,
      backSeatsCount,
      luggageSpaces,
    };
  }

  const layoutItems = getLayoutItems(layout);
  const seatItems = layoutItems.filter((item) => item.type === "seat");

  if (seatItems.length === 0) {
    const fallbackLeftSeats = totalSeat > 0 ? Math.ceil(totalSeat / 2) : 0;
    const fallbackRightSeats = totalSeat > 0 ? totalSeat - fallbackLeftSeats : 0;

    return {
      leftTotalSeats: fallbackLeftSeats,
      rightTotalSeats: fallbackRightSeats,
      leftRows: fallbackLeftSeats > 0 ? Math.ceil(fallbackLeftSeats / Math.min(fallbackLeftSeats, 2)) : 0,
      rightRows: fallbackRightSeats > 0 ? Math.ceil(fallbackRightSeats / Math.min(fallbackRightSeats, 2)) : 0,
      leftSeatsPerRow: fallbackLeftSeats > 0 ? Math.min(fallbackLeftSeats, 2) : 1,
      rightSeatsPerRow: fallbackRightSeats > 0 ? Math.min(fallbackRightSeats, 2) : 1,
      backSeatsCount: 0,
      luggageSpaces,
    };
  }

  const backItems = seatItems.filter((item) => item.section === "back");

  if (backItems.length > 0) {
    const leftItems = seatItems.filter((item) => item.section === "left");
    const rightItems = seatItems.filter((item) => item.section === "right");

    return {
      leftTotalSeats: leftItems.length,
      rightTotalSeats: rightItems.length,
      leftRows: leftItems.length > 0 ? Math.ceil(leftItems.length / ((leftItems.reduce((maxCount, item) => Math.max(maxCount, normalizePositiveInteger(item.column)), 1) || 1))) : 0,
      rightRows: rightItems.length > 0 ? Math.ceil(rightItems.length / ((rightItems.reduce((maxCount, item) => Math.max(maxCount, normalizePositiveInteger(item.column)), 1) || 1))) : 0,
      leftSeatsPerRow:
        leftItems.reduce((maxCount, item) => Math.max(maxCount, normalizePositiveInteger(item.column)), 1) || 1,
      rightSeatsPerRow:
        rightItems.reduce((maxCount, item) => Math.max(maxCount, normalizePositiveInteger(item.column)), 1) || 1,
      backSeatsCount: backItems.length,
      luggageSpaces,
    };
  }

  const walkwayColumn =
    layoutItems
      .filter((item) => item.type === "walkway")
      .reduce((smallest, item) => {
        const nextColumn = normalizePositiveInteger(item.column);

        if (!nextColumn) {
          return smallest;
        }

        return smallest === 0 ? nextColumn : Math.min(smallest, nextColumn);
      }, 0) || Math.ceil((normalizePositiveInteger(layout?.columns) || 3) / 2);

  const leftItems = seatItems.filter((item) => normalizePositiveInteger(item.column) < walkwayColumn);
  const rightItems = seatItems.filter((item) => normalizePositiveInteger(item.column) > walkwayColumn);

  const leftCountsByRow = new Map<number, number>();
  const rightCountsByRow = new Map<number, number>();

  leftItems.forEach((item) => {
    const key = normalizePositiveInteger(item.row);
    leftCountsByRow.set(key, (leftCountsByRow.get(key) || 0) + 1);
  });

  rightItems.forEach((item) => {
    const key = normalizePositiveInteger(item.row);
    rightCountsByRow.set(key, (rightCountsByRow.get(key) || 0) + 1);
  });

  return {
    leftTotalSeats: leftItems.length,
    rightTotalSeats: rightItems.length,
    leftRows: leftCountsByRow.size,
    rightRows: rightCountsByRow.size,
    leftSeatsPerRow: Math.max(...leftCountsByRow.values(), 1),
    rightSeatsPerRow: Math.max(...rightCountsByRow.values(), 1),
    backSeatsCount: 0,
    luggageSpaces,
  };
}

export function getSuggestedLayoutName(
  selectedSettingTitle: string,
  leftSeatsPerRow: string | number,
  rightSeatsPerRow: string | number,
  backSeatsCount: string | number,
): string {
  if (!selectedSettingTitle) {
    return "";
  }

  const leftPerRow = normalizePositiveInteger(leftSeatsPerRow);
  const rightPerRow = normalizePositiveInteger(rightSeatsPerRow);
  const backCount = normalizeNonNegativeInteger(backSeatsCount);
  const distribution =
    leftPerRow > 0 && rightPerRow > 0 ? `${leftPerRow}+${rightPerRow}` : "Custom";
  const backLabel = backCount > 0 ? ` Back ${backCount}` : "";

  return `${selectedSettingTitle} Layout (${distribution}${backLabel})`;
}

export function normalizeSeatLayoutEditorState(layout: SeatLayoutRecord | null): SeatLayoutEditorState {
  const totalSeat = normalizePositiveInteger(
    layout?.total_seat ?? layout?.totalSeats ?? layout?.capacity,
  );
  const normalizedSettings = ensureSeatSetting(
    STATIC_SEAT_SETTINGS,
    totalSeat,
    normalizePositiveInteger(layout?.setting_type_id),
  );
  const inferredInputs = inferLayoutInputs(layout, totalSeat);
  const selectedSettingTitle = normalizedSettings.option?.title || buildSettingTitle(totalSeat);
  const suggestedName = getSuggestedLayoutName(
    selectedSettingTitle,
    inferredInputs.leftSeatsPerRow,
    inferredInputs.rightSeatsPerRow,
    inferredInputs.backSeatsCount,
  );

  return {
    formValues: {
      name: String(layout?.name || layout?.title || suggestedName || "").trim(),
      status: String(layout?.status || "active").trim() || "active",
    },
    seatSettings: normalizedSettings.seatSettings,
    selectedSettingTypeId: normalizedSettings.option?.id || null,
    manualTotalSeat: "",
    leftTotalSeats: inferredInputs.leftTotalSeats ? String(inferredInputs.leftTotalSeats) : "",
    rightTotalSeats: inferredInputs.rightTotalSeats ? String(inferredInputs.rightTotalSeats) : "",
    leftRows: inferredInputs.leftRows ? String(inferredInputs.leftRows) : "",
    rightRows: inferredInputs.rightRows ? String(inferredInputs.rightRows) : "",
    leftSeatsPerRow: inferredInputs.leftSeatsPerRow ? String(inferredInputs.leftSeatsPerRow) : "",
    rightSeatsPerRow: inferredInputs.rightSeatsPerRow ? String(inferredInputs.rightSeatsPerRow) : "",
    backSeatsCount: String(inferredInputs.backSeatsCount || 0),
    luggageSpaces: inferredInputs.luggageSpaces,
  };
}

export function resolveSeatStructureDraft(values: {
  leftTotalSeats: string;
  rightTotalSeats: string;
  leftRows: string;
  rightRows: string;
  leftSeatsPerRow: string;
  rightSeatsPerRow: string;
  backSeatsCount: string;
}): ResolvedSeatStructureDraft {
  const leftTotalExplicit = normalizePositiveInteger(values.leftTotalSeats);
  const rightTotalExplicit = normalizePositiveInteger(values.rightTotalSeats);
  const leftRowsExplicit = normalizePositiveInteger(values.leftRows);
  const rightRowsExplicit = normalizePositiveInteger(values.rightRows);
  const leftSeatsPerRow = normalizePositiveInteger(values.leftSeatsPerRow);
  const rightSeatsPerRow = normalizePositiveInteger(values.rightSeatsPerRow);
  const backSeatsCount = normalizeNonNegativeInteger(values.backSeatsCount);
  const leftTotalSeats =
    leftTotalExplicit > 0
      ? leftTotalExplicit
      : leftRowsExplicit > 0 && leftSeatsPerRow > 0
        ? leftRowsExplicit * leftSeatsPerRow
        : 0;
  const rightTotalSeats =
    rightTotalExplicit > 0
      ? rightTotalExplicit
      : rightRowsExplicit > 0 && rightSeatsPerRow > 0
        ? rightRowsExplicit * rightSeatsPerRow
        : 0;
  const leftRows =
    leftRowsExplicit > 0
      ? leftRowsExplicit
      : leftTotalSeats > 0 && leftSeatsPerRow > 0
        ? Math.ceil(leftTotalSeats / leftSeatsPerRow)
        : 0;
  const rightRows =
    rightRowsExplicit > 0
      ? rightRowsExplicit
      : rightTotalSeats > 0 && rightSeatsPerRow > 0
        ? Math.ceil(rightTotalSeats / rightSeatsPerRow)
        : 0;

  return {
    leftTotalSeats,
    rightTotalSeats,
    leftRows,
    rightRows,
    distributedSeatTotal: leftTotalSeats + rightTotalSeats + backSeatsCount,
  };
}

export function validateSeatLayoutConfig(
  selectedSetting: SeatSettingOption | null,
  values: {
    leftTotalSeats: string;
    rightTotalSeats: string;
    leftRows: string;
    rightRows: string;
    leftSeatsPerRow: string;
    rightSeatsPerRow: string;
    backSeatsCount: string;
    name: string;
    status: string;
  },
): { fieldErrors: FieldErrors; normalizedConfig: NormalizedLayoutConfig | null } {
  const fieldErrors: FieldErrors = {};
  const leftTotalExplicit = normalizeNonNegativeInteger(values.leftTotalSeats);
  const rightTotalExplicit = normalizeNonNegativeInteger(values.rightTotalSeats);
  const leftRowsExplicit = normalizeNonNegativeInteger(values.leftRows);
  const rightRowsExplicit = normalizeNonNegativeInteger(values.rightRows);
  const leftSeatsPerRow = normalizePositiveInteger(values.leftSeatsPerRow);
  const rightSeatsPerRow = normalizePositiveInteger(values.rightSeatsPerRow);
  const backSeatsCount = normalizeNonNegativeInteger(values.backSeatsCount);
  const resolvedDraft = resolveSeatStructureDraft(values);

  if (!String(values.name || "").trim()) {
    fieldErrors.name = ["Layout name is required."];
  }

  if (!String(values.status || "").trim()) {
    fieldErrors.status = ["Status is required."];
  }

  if (!selectedSetting) {
    fieldErrors.selectedSettingTypeId = ["Please select a seat setting type."];
  }

  if (leftTotalExplicit <= 0 && leftRowsExplicit <= 0) {
    fieldErrors.leftTotalSeats = ["Enter left side total seats or left side rows."];
  }

  if (rightTotalExplicit <= 0 && rightRowsExplicit <= 0) {
    fieldErrors.rightTotalSeats = ["Enter right side total seats or right side rows."];
  }

  if (leftSeatsPerRow <= 0) {
    fieldErrors.leftSeatsPerRow = ["Left side seats per row must be greater than 0."];
  }

  if (rightSeatsPerRow <= 0) {
    fieldErrors.rightSeatsPerRow = ["Right side seats per row must be greater than 0."];
  }

  if (Number(values.backSeatsCount) < 0) {
    fieldErrors.backSeatsCount = ["Back seats count cannot be negative."];
  }

  if (
    leftTotalExplicit > 0 &&
    leftRowsExplicit > 0 &&
    leftSeatsPerRow > 0 &&
    leftTotalExplicit !== leftRowsExplicit * leftSeatsPerRow
  ) {
    fieldErrors.leftRows = [
      "Left rows and left seats per row do not match the left total seats. Leave one blank or make them consistent.",
    ];
  }

  if (
    rightTotalExplicit > 0 &&
    rightRowsExplicit > 0 &&
    rightSeatsPerRow > 0 &&
    rightTotalExplicit !== rightRowsExplicit * rightSeatsPerRow
  ) {
    fieldErrors.rightRows = [
      "Right rows and right seats per row do not match the right total seats. Leave one blank or make them consistent.",
    ];
  }

  if (selectedSetting && resolvedDraft.distributedSeatTotal > selectedSetting.total_seat) {
    fieldErrors.layoutStructure = [
      "Left side seats, right side seats, and back seats cannot exceed the selected total seats.",
    ];
  } else if (selectedSetting && resolvedDraft.distributedSeatTotal !== selectedSetting.total_seat) {
    fieldErrors.layoutStructure = [
      `Assigned seats must equal the selected total seats (${selectedSetting.total_seat}) before generating the layout.`,
    ];
  }

  if (Object.keys(fieldErrors).length > 0 || !selectedSetting) {
    return {
      fieldErrors,
      normalizedConfig: null,
    };
  }

  return {
    fieldErrors: {},
    normalizedConfig: {
      selectedSetting,
      leftTotalSeats: resolvedDraft.leftTotalSeats,
      rightTotalSeats: resolvedDraft.rightTotalSeats,
      leftRows: resolvedDraft.leftRows,
      rightRows: resolvedDraft.rightRows,
      leftSeatsPerRow,
      rightSeatsPerRow,
      backSeatsCount,
    },
  };
}

function buildSectionPositions(
  section: SeatSection,
  baseCount: number,
  seatsPerRow: number,
  luggageCount: number,
  targetRowCount?: number,
): BaseSectionPosition[] {
  const totalPositions = baseCount + luggageCount;
  const minimumRowCount =
    totalPositions > 0 && seatsPerRow > 0 ? Math.ceil(totalPositions / seatsPerRow) : 0;
  const resolvedRowCount = Math.max(targetRowCount || 0, minimumRowCount);

  if (!resolvedRowCount || seatsPerRow <= 0 || totalPositions <= 0) {
    return [];
  }

  // Spread seats across the shared side-row span so both sides render with balanced height.
  const rowSeatCounts =
    resolvedRowCount === minimumRowCount
      ? Array.from({ length: resolvedRowCount }, (_, index) =>
          index === resolvedRowCount - 1 && totalPositions % seatsPerRow !== 0
            ? totalPositions % seatsPerRow
            : seatsPerRow,
        )
      : Array.from({ length: resolvedRowCount }, () => 0);

  if (resolvedRowCount > minimumRowCount) {
    const baseRowLoad = Math.floor(totalPositions / resolvedRowCount);
    const remainder = totalPositions % resolvedRowCount;

    for (let rowIndex = 0; rowIndex < resolvedRowCount; rowIndex += 1) {
      rowSeatCounts[rowIndex] = baseRowLoad + (rowIndex < remainder ? 1 : 0);
    }
  }

  const positions: BaseSectionPosition[] = [];
  let order = 1;

  rowSeatCounts.forEach((seatCount, rowIndex) => {
    for (let column = 1; column <= seatCount; column += 1) {
      positions.push({
        id: `${section}-${order}`,
        section,
        order,
        row: rowIndex + 1,
        column,
        isOverflow: order > baseCount,
      });
      order += 1;
    }
  });

  return positions;
}

function buildBackPositions(baseCount: number, luggageCount: number, seatsPerRow: number): BaseSectionPosition[] {
  return buildSectionPositions("back", baseCount, seatsPerRow, luggageCount);
}

function createLayoutCode(config: NormalizedLayoutConfig): string {
  return `SETTING_${config.selectedSetting.total_seat}_L${config.leftSeatsPerRow}R${config.rightSeatsPerRow}_B${config.backSeatsCount}`;
}

function getSeatWindowState(cell: BaseSectionPosition, rightSeatsPerRow: number, backRowCapacity: number): boolean {
  if (cell.section === "left") {
    return cell.column === 1;
  }

  if (cell.section === "right") {
    return cell.column === rightSeatsPerRow;
  }

  return cell.column === 1 || cell.column === backRowCapacity;
}

function mapCellsByGrid(cells: LayoutSeatCell[]): Map<string, LayoutSeatCell> {
  return new Map(cells.map((cell) => [`${cell.section}-${cell.row}-${cell.column}`, cell]));
}

function buildRowCells(
  section: SeatSection,
  rowNumber: number,
  seatsPerRow: number,
  cellMap: Map<string, LayoutSeatCell>,
): Array<LayoutSeatCell | null> {
  return Array.from({ length: seatsPerRow }, (_, index) => {
    const column = index + 1;
    return cellMap.get(`${section}-${rowNumber}-${column}`) || null;
  });
}

export function buildGeneratedLayout(
  config: NormalizedLayoutConfig,
  luggageSpaces: string[],
): GeneratedLayout {
  const normalizedLuggageSpaces = sortPositionIds(
    luggageSpaces.filter((positionId) => Boolean(parsePositionId(positionId))),
  );
  const luggageBySection = normalizedLuggageSpaces.reduce(
    (accumulator, positionId) => {
      const parsed = parsePositionId(positionId);

      if (parsed) {
        accumulator[parsed.section] += 1;
      }

      return accumulator;
    },
    { left: 0, right: 0, back: 0 },
  );

  const sideSeatCapacityPerRow = config.leftSeatsPerRow + config.rightSeatsPerRow;
  const availableSideSeats = Math.max(config.selectedSetting.total_seat - config.backSeatsCount, 0);
  const sideRowCount =
    sideSeatCapacityPerRow > 0 ? Math.ceil(availableSideSeats / sideSeatCapacityPerRow) : 0;
  let derivedLeftTotalSeats = 0;
  let derivedRightTotalSeats = 0;
  let remainingSideSeats = availableSideSeats;

  for (let rowNumber = 1; rowNumber <= sideRowCount; rowNumber += 1) {
    const leftSeatsThisRow = Math.min(config.leftSeatsPerRow, remainingSideSeats);
    derivedLeftTotalSeats += leftSeatsThisRow;
    remainingSideSeats -= leftSeatsThisRow;

    const rightSeatsThisRow = Math.min(config.rightSeatsPerRow, remainingSideSeats);
    derivedRightTotalSeats += rightSeatsThisRow;
    remainingSideSeats -= rightSeatsThisRow;
  }

  const leftPositions = buildSectionPositions(
    "left",
    derivedLeftTotalSeats,
    config.leftSeatsPerRow,
    luggageBySection.left,
    sideRowCount,
  );
  const rightPositions = buildSectionPositions(
    "right",
    derivedRightTotalSeats,
    config.rightSeatsPerRow,
    luggageBySection.right,
    sideRowCount,
  );
  const leftDisplayRowCount = leftPositions[leftPositions.length - 1]?.row || 0;
  const rightDisplayRowCount = rightPositions[rightPositions.length - 1]?.row || 0;
  const actualSideRowCount = Math.max(sideRowCount, leftDisplayRowCount, rightDisplayRowCount);
  const totalBackPositions = config.backSeatsCount + luggageBySection.back;
  const backRowCapacity = Math.max(1, Math.min(5, totalBackPositions || 1));
  const backPositions = buildBackPositions(
    config.backSeatsCount,
    luggageBySection.back,
    backRowCapacity,
  );
  const orderedPositions: BaseSectionPosition[] = [];

  for (let rowNumber = 1; rowNumber <= actualSideRowCount; rowNumber += 1) {
    orderedPositions.push(...leftPositions.filter((position) => position.row === rowNumber));
    orderedPositions.push(...rightPositions.filter((position) => position.row === rowNumber));
  }

  const backRowCount = backPositions[backPositions.length - 1]?.row || 0;

  for (let rowNumber = 1; rowNumber <= backRowCount; rowNumber += 1) {
    orderedPositions.push(...backPositions.filter((position) => position.row === rowNumber));
  }

  const luggageSet = new Set(normalizedLuggageSpaces);
  let nextSeatNumber = 1;

  const seatCells = orderedPositions.map<LayoutSeatCell>((position) => {
    const isLuggage = luggageSet.has(position.id);

    if (isLuggage) {
      return {
        ...position,
        kind: "luggage",
        seatNumber: null,
      };
    }

    const seatCell: LayoutSeatCell = {
      ...position,
      kind: "seat",
      seatNumber: nextSeatNumber,
    };
    nextSeatNumber += 1;
    return seatCell;
  });
  const cellMap = mapCellsByGrid(seatCells);
  const sideRows: SideLayoutRow[] = Array.from({ length: actualSideRowCount }, (_, index) => {
    const rowNumber = index + 1;

    return {
      rowNumber,
      leftCells: buildRowCells("left", rowNumber, config.leftSeatsPerRow, cellMap),
      rightCells: buildRowCells("right", rowNumber, config.rightSeatsPerRow, cellMap),
    };
  });

  const backRows: BackLayoutRow[] = Array.from({ length: backRowCount }, (_, index) => {
    const rowNumber = index + 1;

    return {
      rowNumber,
      cells: buildRowCells("back", rowNumber, backRowCapacity, cellMap),
    };
  });

  const columns = Math.max(
    config.leftSeatsPerRow + config.rightSeatsPerRow + 1,
    backRowCapacity,
  );
  const backColumnOffset = Math.floor((columns - backRowCapacity) / 2) + 1;
  const layoutStructure: LayoutStructureItem[] = [];

  sideRows.forEach((row) => {
    row.leftCells.forEach((cell) => {
      if (!cell) {
        return;
      }

      layoutStructure.push({
        positionId: cell.id,
        seatNumber: cell.kind === "seat" ? String(cell.seatNumber) : "",
        row: row.rowNumber,
        column: cell.column,
        type: cell.kind,
        deck: "lower",
        section: "left",
        isWindow: getSeatWindowState(cell, config.rightSeatsPerRow, backRowCapacity),
        order: cell.order,
        isOverflow: cell.isOverflow,
      });
    });

    layoutStructure.push({
      positionId: `aisle-${row.rowNumber}`,
      seatNumber: `AISLE_${row.rowNumber}`,
      row: row.rowNumber,
      column: config.leftSeatsPerRow + 1,
      type: "walkway",
      deck: "lower",
      section: "aisle",
      isWindow: false,
    });

    row.rightCells.forEach((cell) => {
      if (!cell) {
        return;
      }

      layoutStructure.push({
        positionId: cell.id,
        seatNumber: cell.kind === "seat" ? String(cell.seatNumber) : "",
        row: row.rowNumber,
        column: config.leftSeatsPerRow + 1 + cell.column,
        type: cell.kind,
        deck: "lower",
        section: "right",
        isWindow: getSeatWindowState(cell, config.rightSeatsPerRow, backRowCapacity),
        order: cell.order,
        isOverflow: cell.isOverflow,
      });
    });
  });

  backRows.forEach((row) => {
    row.cells.forEach((cell) => {
      if (!cell) {
        return;
      }

      layoutStructure.push({
        positionId: cell.id,
        seatNumber: cell.kind === "seat" ? String(cell.seatNumber) : "",
        row: actualSideRowCount + row.rowNumber,
        column: backColumnOffset + cell.column - 1,
        type: cell.kind,
        deck: "lower",
        section: "back",
        isWindow: getSeatWindowState(cell, config.rightSeatsPerRow, backRowCapacity),
        order: cell.order,
        isOverflow: cell.isOverflow,
      });
    });
  });

  return {
    title: `${config.selectedSetting.total_seat} Seated`,
    code: createLayoutCode(config),
    totalSeat: config.selectedSetting.total_seat,
    leftTotalSeats: config.leftTotalSeats,
    rightTotalSeats: config.rightTotalSeats,
    leftRows: config.leftRows,
    rightRows: config.rightRows,
    leftSeatsPerRow: config.leftSeatsPerRow,
    rightSeatsPerRow: config.rightSeatsPerRow,
    backSeatsCount: config.backSeatsCount,
    rows: actualSideRowCount + backRowCount,
    columns,
    sideRows,
    backRows,
    seatCells,
    luggageSpaces: normalizedLuggageSpaces,
    layoutStructure,
  };
}

export function buildSeatLayoutPayload(
  formValues: SeatLayoutFormValues,
  generatedLayout: GeneratedLayout,
  selectedSetting: SeatSettingOption,
  normalizedConfig?: NormalizedLayoutConfig | null,
): Record<string, unknown> {
  const luggageSpaces = generatedLayout.luggageSpaces
    .map((positionId) => parsePositionId(positionId))
    .filter((entry): entry is LuggageSpacePayload => Boolean(entry));
  const baseLayout =
    normalizedConfig ? buildGeneratedLayout(normalizedConfig, []) : generatedLayout;
  const bookableSeatLayout = baseLayout.layoutStructure;

  return {
    name: String(formValues.name || "").trim(),
    title: `${generatedLayout.totalSeat} Seated`,
    code: generatedLayout.code,
    layoutType: "custom_layout",
    deckType: "single",
    totalSeats: generatedLayout.totalSeat,
    total_seat: generatedLayout.totalSeat,
    rows: generatedLayout.rows,
    columns: generatedLayout.columns,
    setting_type_id: selectedSetting.id,
    left_total_seats: generatedLayout.leftTotalSeats,
    right_total_seats: generatedLayout.rightTotalSeats,
    left_rows: generatedLayout.leftRows,
    right_rows: generatedLayout.rightRows,
    left_seats_per_row: generatedLayout.leftSeatsPerRow,
    right_seats_per_row: generatedLayout.rightSeatsPerRow,
    back_seats_count: generatedLayout.backSeatsCount,
    luggage_spaces: luggageSpaces,
    luggageSpaces,
    seat_layout: bookableSeatLayout,
    layoutStructure: generatedLayout.layoutStructure,
    status: String(formValues.status || "active").trim() || "active",
  };
}

export function normalizeSeatLayoutError(error: unknown): {
  message: string;
  errors: string[];
  fieldErrors: FieldErrors;
} {
  const normalizedError = (error || {}) as LayoutApiErrorShape;
  const response = normalizedError.response?.data;
  const rawErrors = Array.isArray(response?.errors) ? response.errors : [];
  const fieldErrors: FieldErrors = {};
  const errors = flattenErrors(response?.errors);
  const fieldMap: Record<string, string> = {
    totalSeats: "selectedSettingTypeId",
    total_seat: "selectedSettingTypeId",
    setting_type_id: "selectedSettingTypeId",
    left_total_seats: "leftTotalSeats",
    right_total_seats: "rightTotalSeats",
    left_rows: "leftRows",
    right_rows: "rightRows",
    left_seats_per_row: "leftSeatsPerRow",
    right_seats_per_row: "rightSeatsPerRow",
    back_seats_count: "backSeatsCount",
    seat_layout: "layoutStructure",
    layoutStructure: "layoutStructure",
  };

  rawErrors.forEach((entry) => {
    if (typeof entry === "string") {
      return;
    }

    const rawPath = entry?.path || entry?.param || entry?.field || "";
    const fieldKey = rawPath.replace(/^body\./, "");
    const mappedField = fieldMap[fieldKey] || fieldKey;
    const message = sanitizeErrorText(entry?.msg || entry?.message || "Invalid value.");

    if (mappedField) {
      fieldErrors[mappedField] = [...(fieldErrors[mappedField] || []), message];
    }
  });

  return {
    message: getFriendlyErrorMessage(response, normalizedError, errors),
    errors,
    fieldErrors,
  };
}
