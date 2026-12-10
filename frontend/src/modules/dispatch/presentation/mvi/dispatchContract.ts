import {
  FilterTab,
  KpiCard,
  TodoAlert,
  UiLoadRow,
} from "@/modules/dispatch/domain/loadModels";

export interface DispatchModel {
  loading: boolean;
  creating: boolean;
  updatingLoad: boolean;
  usingSampleData: boolean;
  liveCount: number;
  activeNav: string;
  activeTab: FilterTab;
  searchQuery: string;
  allRows: UiLoadRow[];
  filteredRows: UiLoadRow[];
  kpis: KpiCard[];
  todos: TodoAlert[];
  selectedRow: UiLoadRow | null;
  toastMsg: string | null;
}

export type DispatchIntent =
  | { type: "REFRESH_LOADS" }
  | { type: "SELECT_NAV"; nav: string }
  | { type: "SELECT_TAB"; tab: FilterTab }
  | { type: "SEARCH_CHANGED"; query: string }
  | { type: "CREATE_SAMPLE_LOAD" }
  | { type: "OPEN_ROW_DRAWER"; row: UiLoadRow; actionLabel?: string }
  | { type: "CLOSE_ROW_DRAWER" }
  | { type: "SAVE_LOAD_STATUS"; loadId: string; status: string; nextActionLabel: string }
  | { type: "TOGGLE_LOAD_DOC"; loadId: string; docKey: "RC" | "BOL" | "POD"; nextValue: boolean }
  | { type: "TRIGGER_ROW_ACTION"; label: string }
  | { type: "OPEN_UPLOAD_RATE_CON" }
  | { type: "DISMISS_TOAST" }
  | { type: "SIGN_OUT" };
