export type DocState = "ok" | "miss" | "pend";

export interface UiDocBadge {
  k: "RC" | "BOL" | "POD";
  state: DocState;
  title: string;
}

export type LoadTone = "warn" | "info" | "neutral" | "bad" | "ok";

export type FilterTab =
  | "All"
  | "Needs attention"
  | "In transit"
  | "Delivered"
  | "Invoiced"
  | "Paid";

export const FILTER_TABS: readonly FilterTab[] = [
  "All",
  "Needs attention",
  "In transit",
  "Delivered",
  "Invoiced",
  "Paid",
] as const;

export interface UiLoadRow {
  id: string;
  rawId?: string;
  from: string;
  to: string;
  pickup: string;
  dateTime: string;
  sortTimestamp: number;
  broker: string;
  rateNum: number;
  rate: string;
  docs: UiDocBadge[];
  stTone: LoadTone;
  stGlyph: string;
  status: string;
  next: string;
  tabCategory: Exclude<FilterTab, "All">;
}

export interface KpiCard {
  label: string;
  value: string;
  note: string;
  color: string;
}

export interface TodoAlert {
  tag: string;
  tone: LoadTone;
  glyph: string;
  load: string;
  text: string;
  action: string;
}

export interface ApiLoadDto {
  id: string;
  reference_number: string;
  broker_name: string | null;
  driver_name: string | null;
  status: string;
  board_position: number;
  origin_city: string;
  origin_state: string;
  destination_city: string;
  destination_state: string;
  total_revenue: string;
  pickup_at?: string | null;
  has_rate_con?: boolean;
  has_bol?: boolean;
  has_pod?: boolean;
}

function formatDateTimeLabel(isoOrLabel: string): { label: string; ts: number } {
  const parsed = Date.parse(isoOrLabel);
  if (!Number.isNaN(parsed)) {
    const dt = new Date(parsed);
    const label = dt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    return { label, ts: parsed };
  }
  const withYear = Date.parse(`${isoOrLabel} 2026 08:00`);
  if (!Number.isNaN(withYear)) {
    const dt = new Date(withYear);
    const label = dt.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    return { label, ts: withYear };
  }
  return { label: isoOrLabel, ts: 0 };
}

export const SAMPLE_LOAD_ROWS: UiLoadRow[] = [
  {
    id: "BW-20917",
    from: "Houston, TX",
    to: "Atlanta, GA",
    pickup: "Dec 2",
    dateTime: "Dec 2, 08:30",
    sortTimestamp: Date.parse("2026-12-02T08:30:00Z"),
    broker: "Brightway Freight",
    rateNum: 2150,
    rate: "$2,150",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "miss", title: "POD missing" },
    ],
    stTone: "warn",
    stGlyph: "!",
    status: "Needs POD",
    next: "Request POD",
    tabCategory: "Needs attention",
  },
  {
    id: "SB-77302",
    from: "Chicago, IL",
    to: "Columbus, OH",
    pickup: "Dec 3",
    dateTime: "Dec 3, 10:15",
    sortTimestamp: Date.parse("2026-12-03T10:15:00Z"),
    broker: "Summit Brokerage",
    rateNum: 980,
    rate: "$980",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "ok", title: "POD received" },
    ],
    stTone: "info",
    stGlyph: "●",
    status: "Ready to invoice",
    next: "Create invoice",
    tabCategory: "Needs attention",
  },
  {
    id: "BW-20844",
    from: "Dallas, TX",
    to: "Denver, CO",
    pickup: "Dec 5",
    dateTime: "Dec 5, 07:00",
    sortTimestamp: Date.parse("2026-12-05T07:00:00Z"),
    broker: "Brightway Freight",
    rateNum: 1860,
    rate: "$1,860",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "pend", title: "POD not due yet" },
    ],
    stTone: "neutral",
    stGlyph: "●",
    status: "In transit",
    next: "View load",
    tabCategory: "In transit",
  },
  {
    id: "NL-47990",
    from: "Nashville, TN",
    to: "Charlotte, NC",
    pickup: "Dec 4",
    dateTime: "Dec 4, 13:45",
    sortTimestamp: Date.parse("2026-12-04T13:45:00Z"),
    broker: "Northline Logistics",
    rateNum: 1240,
    rate: "$1,240",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "ok", title: "POD received" },
    ],
    stTone: "neutral",
    stGlyph: "●",
    status: "Invoiced",
    next: "View invoice",
    tabCategory: "Invoiced",
  },
  {
    id: "BW-20790",
    from: "Laredo, TX",
    to: "San Antonio, TX",
    pickup: "Nov 25",
    dateTime: "Nov 25, 09:20",
    sortTimestamp: Date.parse("2026-11-25T09:20:00Z"),
    broker: "Brightway Freight",
    rateNum: 540,
    rate: "$540",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "ok", title: "POD received" },
    ],
    stTone: "bad",
    stGlyph: "!",
    status: "Payment late",
    next: "Send reminder",
    tabCategory: "Needs attention",
  },
  {
    id: "SB-77211",
    from: "Memphis, TN",
    to: "Kansas City, MO",
    pickup: "Nov 28",
    dateTime: "Nov 28, 14:10",
    sortTimestamp: Date.parse("2026-11-28T14:10:00Z"),
    broker: "Summit Brokerage",
    rateNum: 1410,
    rate: "$1,410",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "ok", title: "POD received" },
    ],
    stTone: "ok",
    stGlyph: "✓",
    status: "Paid",
    next: "View load",
    tabCategory: "Paid",
  },
  {
    id: "NL-47802",
    from: "Atlanta, GA",
    to: "Jacksonville, FL",
    pickup: "Nov 26",
    dateTime: "Nov 26, 11:00",
    sortTimestamp: Date.parse("2026-11-26T11:00:00Z"),
    broker: "Northline Logistics",
    rateNum: 760,
    rate: "$760",
    docs: [
      { k: "RC", state: "ok", title: "RC received" },
      { k: "BOL", state: "ok", title: "BOL received" },
      { k: "POD", state: "ok", title: "POD received" },
    ],
    stTone: "ok",
    stGlyph: "✓",
    status: "Paid",
    next: "View load",
    tabCategory: "Paid",
  },
];

export const SAMPLE_TODO_ALERTS: TodoAlert[] = [
  {
    tag: "Missing POD",
    tone: "warn",
    glyph: "!",
    load: "BW-20917",
    text: "Delivered Dec 3. Proof of delivery is missing.",
    action: "Request POD",
  },
  {
    tag: "Late payment",
    tone: "bad",
    glyph: "!",
    load: "BW-20790",
    text: "Invoice is 6 days past due.",
    action: "Send reminder",
  },
  {
    tag: "Ready",
    tone: "info",
    glyph: "●",
    load: "SB-77302",
    text: "All paperwork is in.",
    action: "Create invoice",
  },
];

function buildDocsChecklist(item: ApiLoadDto, st: string): UiDocBadge[] {
  const hasRc = item.has_rate_con ?? true;
  const hasBol = item.has_bol ?? false;
  const hasPod = item.has_pod ?? false;
  const postDelivery = st === "delivered" || st === "invoiced" || st === "paid";

  return [
    {
      k: "RC",
      state: hasRc ? "ok" : "miss",
      title: hasRc ? "RC received" : "RC missing",
    },
    {
      k: "BOL",
      state: hasBol ? "ok" : postDelivery || st === "in_transit" ? "miss" : "pend",
      title: hasBol ? "BOL received" : "BOL pending",
    },
    {
      k: "POD",
      state: hasPod ? "ok" : postDelivery ? "miss" : "pend",
      title: hasPod ? "POD received" : postDelivery ? "POD missing" : "POD not due yet",
    },
  ];
}

export function mapApiLoadToDomain(item: ApiLoadDto): UiLoadRow {
  const num = Number.parseFloat(item.total_revenue || "0") || 0;
  const formattedRate = `$${num.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
  const st = (item.status || "new").toLowerCase();
  const docs = buildDocsChecklist(item, st);
  const hasPod = item.has_pod ?? false;
  const dtInfo = item.pickup_at
    ? formatDateTimeLabel(item.pickup_at)
    : {
        label: new Date().toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        ts: Date.now(),
      };

  if (st === "delivered") {
    return {
      id: item.reference_number,
      rawId: item.id,
      from: `${item.origin_city}, ${item.origin_state}`,
      to: `${item.destination_city}, ${item.destination_state}`,
      pickup: dtInfo.label,
      dateTime: dtInfo.label,
      sortTimestamp: dtInfo.ts,
      broker: item.broker_name || "Direct Shipper",
      rateNum: num,
      rate: formattedRate,
      docs,
      stTone: hasPod ? "info" : "warn",
      stGlyph: hasPod ? "●" : "!",
      status: hasPod ? "Ready to invoice" : "Needs POD",
      next: hasPod ? "Create invoice" : "Request POD",
      tabCategory: hasPod ? "Delivered" : "Needs attention",
    };
  }

  if (st === "invoiced") {
    return {
      id: item.reference_number,
      rawId: item.id,
      from: `${item.origin_city}, ${item.origin_state}`,
      to: `${item.destination_city}, ${item.destination_state}`,
      pickup: dtInfo.label,
      dateTime: dtInfo.label,
      sortTimestamp: dtInfo.ts,
      broker: item.broker_name || "Direct Shipper",
      rateNum: num,
      rate: formattedRate,
      docs,
      stTone: "neutral",
      stGlyph: "●",
      status: "Invoiced",
      next: "View invoice",
      tabCategory: "Invoiced",
    };
  }

  if (st === "paid") {
    return {
      id: item.reference_number,
      rawId: item.id,
      from: `${item.origin_city}, ${item.origin_state}`,
      to: `${item.destination_city}, ${item.destination_state}`,
      pickup: dtInfo.label,
      dateTime: dtInfo.label,
      sortTimestamp: dtInfo.ts,
      broker: item.broker_name || "Direct Shipper",
      rateNum: num,
      rate: formattedRate,
      docs,
      stTone: "ok",
      stGlyph: "✓",
      status: "Paid",
      next: "View load",
      tabCategory: "Paid",
    };
  }

  return {
    id: item.reference_number,
    rawId: item.id,
    from: `${item.origin_city}, ${item.origin_state}`,
    to: `${item.destination_city}, ${item.destination_state}`,
    pickup: dtInfo.label,
    dateTime: dtInfo.label,
    sortTimestamp: dtInfo.ts,
    broker: item.broker_name || "Direct Shipper",
    rateNum: num,
    rate: formattedRate,
    docs,
    stTone: "neutral",
    stGlyph: "●",
    status: st === "in_transit" ? "In transit" : "Booked",
    next: "View load",
    tabCategory: "In transit",
  };
}

export function computeKpis(rows: UiLoadRow[], isSample: boolean): KpiCard[] {
  if (isSample) {
    return [
      { label: "Ready to invoice", value: "$980", note: "1 load", color: "#B26A00" },
      { label: "Waiting to be paid", value: "$1,780", note: "2 invoices", color: "#14305A" },
      { label: "Paid this month", value: "$2,170", note: "2 loads", color: "#14633A" },
    ];
  }

  const ready = rows.filter((r) => r.status === "Ready to invoice");
  const invoiced = rows.filter(
    (r) => r.status === "Invoiced" || r.status === "Payment late"
  );
  const paid = rows.filter((r) => r.status === "Paid");
  const sum = (list: UiLoadRow[]) =>
    `$${list.reduce((acc, x) => acc + x.rateNum, 0).toLocaleString("en-US")}`;

  return [
    {
      label: "Ready to invoice",
      value: sum(ready),
      note: `${ready.length} ${ready.length === 1 ? "load" : "loads"}`,
      color: "#B26A00",
    },
    {
      label: "Waiting to be paid",
      value: sum(invoiced),
      note: `${invoiced.length} ${invoiced.length === 1 ? "invoice" : "invoices"}`,
      color: "#14305A",
    },
    {
      label: "Paid this month",
      value: sum(paid),
      note: `${paid.length} ${paid.length === 1 ? "load" : "loads"}`,
      color: "#14633A",
    },
  ];
}

export function computeTodoAlerts(
  rows: UiLoadRow[],
  isSample: boolean
): TodoAlert[] {
  if (isSample) {
    return SAMPLE_TODO_ALERTS;
  }

  const alerts: TodoAlert[] = [];
  for (const r of rows) {
    const missingPod = r.docs.some((d) => d.k === "POD" && d.state === "miss");
    if (missingPod || r.status === "Needs POD") {
      alerts.push({
        tag: "Missing POD",
        tone: "warn",
        glyph: "!",
        load: r.id,
        text: `${r.from} → ${r.to} · Proof of delivery is missing.`,
        action: "Request POD",
      });
    } else if (r.status === "Payment late") {
      alerts.push({
        tag: "Late payment",
        tone: "bad",
        glyph: "!",
        load: r.id,
        text: `${r.broker} · Invoice is past due.`,
        action: "Send reminder",
      });
    } else if (r.status === "Ready to invoice") {
      alerts.push({
        tag: "Ready",
        tone: "info",
        glyph: "●",
        load: r.id,
        text: `${r.from} → ${r.to} (${r.rate}) · All paperwork is in.`,
        action: "Create invoice",
      });
    }
  }
  return alerts;
}
