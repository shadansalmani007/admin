import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

function getLayoutId(layout) {
  return layout?._id || layout?.id;
}

function normalizeSeatLayout(layout) {
  if (!layout) {
    return null;
  }

  return {
    _id: layout._id || layout.id,
    id: layout.id || layout._id,
    name: layout.name || "",
    code: layout.code || "",
    layoutType: layout.layoutType || "",
    deckType: layout.deckType || "single",
    totalSeats: layout.totalSeats ?? layout.capacity ?? "",
    rows: layout.rows ?? "",
    columns: layout.columns ?? "",
    seats: Array.isArray(layout.seats) ? layout.seats : Array.isArray(layout.layoutStructure) ? layout.layoutStructure : [],
    status: layout.status || "active",
    notes: layout.notes || "",
    createdAt: layout.createdAt,
    updatedAt: layout.updatedAt,
  };
}

export const useSeatLayoutStore = create(
  persist(
    (set) => ({
      seatLayouts: [],
      setSeatLayouts(layouts) {
        set({
          seatLayouts: layouts
            .map(normalizeSeatLayout)
            .filter(Boolean),
        });
      },
      upsertSeatLayout(layout) {
        const normalized = normalizeSeatLayout(layout);

        if (!normalized) {
          return;
        }

        set((state) => {
          const targetId = getLayoutId(normalized);
          const nextLayouts = [...state.seatLayouts];
          const existingIndex = nextLayouts.findIndex(
            (item) => getLayoutId(item) === targetId,
          );

          if (existingIndex >= 0) {
            nextLayouts[existingIndex] = {
              ...nextLayouts[existingIndex],
              ...normalized,
            };
          } else {
            nextLayouts.push(normalized);
          }

          return { seatLayouts: nextLayouts };
        });
      },
      removeSeatLayout(id) {
        set((state) => ({
          seatLayouts: state.seatLayouts.filter(
            (layout) => getLayoutId(layout) !== id,
          ),
        }));
      },
      clearSeatLayouts() {
        set({ seatLayouts: [] });
      },
    }),
    {
      name: "admin-seat-layouts",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
