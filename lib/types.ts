export type Trip = {
  id: string;
  user_id: string;
  title: string;
  destination: string;
  start_date: string | null;
  end_date: string | null;
  note: string;
  created_at: string;
};

export type TripItem = {
  id: string;
  trip_id: string;
  user_id: string;
  kind: "checklist" | "place" | "itinerary";
  title: string;
  detail: string;
  address: string | null;
  done: boolean;
  item_date: string | null;
};

export type TripItemSummary = Omit<TripItem, "detail"> & {
  list_metadata: {
    startTime?: string;
    endTime?: string;
    preparationStatus?: "in_progress";
    placeCategory?: "food" | "sightseeing";
    hasAttachment?: boolean;
  };
};
