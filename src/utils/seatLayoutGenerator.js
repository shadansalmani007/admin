export const SEAT_LAYOUT_OPTIONS = [
  {
    value: "2x2_seater",
    label: "2x2 Seater",
    description: "2 seats left + 2 seats right",
  },
  {
    value: "2x1_seater",
    label: "2x1 Seater",
    description: "2 seats left + 1 seat right",
  },
  {
    value: "2x2_sleeper",
    label: "2x2 Sleeper",
    description: "2 sleepers left + 2 sleepers right",
  },
  {
    value: "1x2_sleeper",
    label: "1x2 Sleeper",
    description: "1 sleeper left + 2 sleepers right",
  },
  {
    value: "1x1_luxury",
    label: "1x1 Luxury",
    description: "1 seat left + 1 seat right",
  },
];

const SLEEPER_LAYOUTS = new Set(["2x2_sleeper", "1x2_sleeper"]);

const LAYOUT_CONFIGS = {
  "2x2_seater": {
    seatsPerRow: 4,
    columns: 5,
    walkwayColumn: 3,
    leftSeats: 2,
    rightSeats: 2,
    isSleeper: false,
    codeKey: "2X2",
  },
  "2x1_seater": {
    seatsPerRow: 3,
    columns: 4,
    walkwayColumn: 3,
    leftSeats: 2,
    rightSeats: 1,
    isSleeper: false,
    codeKey: "2X1",
  },
  "2x2_sleeper": {
    seatsPerRow: 4,
    columns: 5,
    walkwayColumn: 3,
    leftSeats: 2,
    rightSeats: 2,
    isSleeper: true,
    codeKey: "2X2",
  },
  "1x2_sleeper": {
    seatsPerRow: 3,
    columns: 4,
    walkwayColumn: 2,
    leftSeats: 1,
    rightSeats: 2,
    isSleeper: true,
    codeKey: "1X2",
  },
  "1x1_luxury": {
    seatsPerRow: 2,
    columns: 3,
    walkwayColumn: 2,
    leftSeats: 1,
    rightSeats: 1,
    isSleeper: false,
    codeKey: "1X1",
  },
};

const LAYOUT_NAME_LABELS = {
  "2x2_seater": "2x2 Seater",
  "2x1_seater": "2x1 Seater",
  "2x2_sleeper": "2x2 Sleeper",
  "1x2_sleeper": "1x2 Sleeper",
  "1x1_luxury": "1x1 Luxury",
};

function normalizePositiveInteger(value) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return 0;
  }

  return Math.floor(numericValue);
}

function getColumnIndexes(config) {
  const leftIndexes = Array.from({ length: config.leftSeats }, (_, index) => index + 1);
  const rightIndexes = Array.from(
    { length: config.rightSeats },
    (_, index) => config.walkwayColumn + index + 1,
  );

  return [...leftIndexes, ...rightIndexes];
}

function getRowLabel(rowNumber) {
  let value = rowNumber;
  let label = "";

  while (value > 0) {
    const index = (value - 1) % 26;
    label = String.fromCharCode(65 + index) + label;
    value = Math.floor((value - 1) / 26);
  }

  return label;
}

function getSeatType(column, columns, walkwayColumn) {
  if (column === 1 || column === columns) {
    return "window";
  }

  if (column === walkwayColumn - 1 || column === walkwayColumn + 1) {
    return "aisle";
  }

  return "middle";
}

export function isSleeperLayoutType(layoutType) {
  return SLEEPER_LAYOUTS.has(layoutType);
}

export function normalizeDeckType(layoutType, deckType = "single") {
  if (!isSleeperLayoutType(layoutType)) {
    return "single";
  }

  return deckType === "double" ? "double" : "single";
}

export function getLayoutConfig(layoutType, deckType = "single") {
  const baseConfig = LAYOUT_CONFIGS[layoutType];

  if (!baseConfig) {
    return null;
  }

  return {
    ...baseConfig,
    deckType: normalizeDeckType(layoutType, deckType),
  };
}

export function calculateSeatLayoutMeta({ layoutType, deckType = "single", totalSeats }) {
  const config = getLayoutConfig(layoutType, deckType);
  const normalizedTotalSeats = normalizePositiveInteger(totalSeats);

  if (!config || normalizedTotalSeats <= 0) {
    return {
      rows: 0,
      columns: config?.columns || 0,
      totalSeats: normalizedTotalSeats,
      seatsPerRow: config?.seatsPerRow || 0,
      deckType: normalizeDeckType(layoutType, deckType),
      lowerDeckSeats: 0,
      upperDeckSeats: 0,
      lowerRows: 0,
      upperRows: 0,
    };
  }

  if (config.isSleeper && config.deckType === "double") {
    const lowerDeckSeats = Math.ceil(normalizedTotalSeats / 2);
    const upperDeckSeats = normalizedTotalSeats - lowerDeckSeats;
    const lowerRows = Math.ceil(lowerDeckSeats / config.seatsPerRow);
    const upperRows = Math.ceil(upperDeckSeats / config.seatsPerRow);

    return {
      rows: Math.max(lowerRows, upperRows),
      columns: config.columns,
      totalSeats: normalizedTotalSeats,
      seatsPerRow: config.seatsPerRow,
      deckType: config.deckType,
      lowerDeckSeats,
      upperDeckSeats,
      lowerRows,
      upperRows,
    };
  }

  const rows = Math.ceil(normalizedTotalSeats / config.seatsPerRow);

  return {
    rows,
    columns: config.columns,
    totalSeats: normalizedTotalSeats,
    seatsPerRow: config.seatsPerRow,
    deckType: config.deckType,
    lowerDeckSeats: normalizedTotalSeats,
    upperDeckSeats: 0,
    lowerRows: rows,
    upperRows: 0,
  };
}

export function generateLayoutStructure({ layoutType, deckType = "single", totalSeats }) {
  const config = getLayoutConfig(layoutType, deckType);
  const meta = calculateSeatLayoutMeta({ layoutType, deckType, totalSeats });

  if (!config || meta.totalSeats <= 0 || meta.rows <= 0) {
    return [];
  }

  const decks =
    config.isSleeper && meta.deckType === "double"
      ? [
          { deck: "lower", seatLimit: meta.lowerDeckSeats, rowCount: meta.lowerRows },
          { deck: "upper", seatLimit: meta.upperDeckSeats, rowCount: meta.upperRows },
        ]
      : [{ deck: "lower", seatLimit: meta.lowerDeckSeats, rowCount: meta.lowerRows }];

  const columnIndexes = getColumnIndexes(config);
  const structure = [];

  decks.forEach(({ deck, seatLimit, rowCount }) => {
    let deckSeatNumber = 0;

    for (let row = 1; row <= rowCount; row += 1) {
      let rowSeatIndex = 0;

      for (let column = 1; column <= config.columns; column += 1) {
        if (column === config.walkwayColumn) {
          structure.push({
            row,
            column,
            type: "walkway",
            deck,
            isActive: false,
          });
          continue;
        }

        if (!columnIndexes.includes(column) || deckSeatNumber >= seatLimit) {
          continue;
        }

        rowSeatIndex += 1;
        deckSeatNumber += 1;

        const seatType = getSeatType(column, config.columns, config.walkwayColumn);
        const seatNumber = config.isSleeper
          ? `${deck === "upper" ? "U" : "L"}${deckSeatNumber}`
          : `${getRowLabel(row)}${rowSeatIndex}`;

        structure.push({
          seatNumber,
          row,
          column,
          type: "seat",
          seatType,
          deck,
          isWindow: seatType === "window",
          isActive: true,
        });
      }
    }
  });

  return structure;
}

export function generateLayoutCode({ layoutType, deckType = "single", totalSeats }) {
  const config = getLayoutConfig(layoutType, deckType);
  const normalizedTotalSeats = normalizePositiveInteger(totalSeats);

  if (!config || normalizedTotalSeats <= 0) {
    return "";
  }

  if (layoutType === "1x1_luxury") {
    return `LUXURY_${config.codeKey}_${normalizedTotalSeats}`;
  }

  if (config.isSleeper) {
    return `SLEEPER_${config.codeKey}_${config.deckType.toUpperCase()}_${normalizedTotalSeats}`;
  }

  return `SEATER_${config.codeKey}_${normalizedTotalSeats}`;
}

export function generateDefaultLayoutName({ layoutType, deckType = "single", totalSeats }) {
  const config = getLayoutConfig(layoutType, deckType);
  const normalizedTotalSeats = normalizePositiveInteger(totalSeats);

  if (!config || normalizedTotalSeats <= 0) {
    return "";
  }

  if (layoutType === "1x1_luxury") {
    return `${normalizedTotalSeats} Seat 1x1 Luxury`;
  }

  if (config.isSleeper) {
    const deckLabel = config.deckType === "double" ? "Double Deck" : "Single Deck";
    return `${normalizedTotalSeats} Berth ${deckLabel} ${LAYOUT_NAME_LABELS[layoutType]}`;
  }

  return `${normalizedTotalSeats} Seat ${LAYOUT_NAME_LABELS[layoutType]}`;
}
