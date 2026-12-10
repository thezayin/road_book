export interface DriverDto {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  license_number: string | null;
  truck_number: string | null;
  trailer_number: string | null;
  equipment_type: string;
  status: string;
}

export interface BrokerDto {
  id: string;
  name: string;
  mc_number: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  payment_terms_days: number;
}

export interface NewDriverInput {
  full_name: string;
  phone: string;
  truck_number: string;
  trailer_number: string;
  equipment_type: string;
}

export interface UpdateDriverInput {
  full_name: string;
  phone: string;
  truck_number: string;
  trailer_number: string;
  equipment_type: string;
  status: string;
}

export interface NewBrokerInput {
  name: string;
  mc_number: string;
  contact_email: string;
  payment_terms_days: number;
}

export interface UpdateBrokerInput {
  name: string;
  mc_number: string;
  contact_email: string;
  payment_terms_days: number;
}

export const SAMPLE_DRIVERS: DriverDto[] = [
  {
    id: "drv-1",
    full_name: "Marcus Vance",
    phone: "(512) 555-0148",
    email: "marcus@northsidefleet.com",
    license_number: "TX-CDL-88412",
    truck_number: "TRK-104",
    trailer_number: "VAN-502",
    equipment_type: "dry_van",
    status: "available",
  },
  {
    id: "drv-2",
    full_name: "Elena Rostova",
    phone: "(312) 555-0192",
    email: "elena@northsidefleet.com",
    license_number: "IL-CDL-33901",
    truck_number: "TRK-109",
    trailer_number: "RFR-218",
    equipment_type: "reefer",
    status: "on_load",
  },
];

export const SAMPLE_BROKERS: BrokerDto[] = [
  {
    id: "brk-1",
    name: "Brightway Freight",
    mc_number: "MC-948210",
    contact_name: "Jordan Lee",
    contact_email: "dispatch@brightwayfreight.com",
    contact_phone: "(713) 555-0120",
    payment_terms_days: 30,
  },
  {
    id: "brk-2",
    name: "Summit Brokerage",
    mc_number: "MC-712045",
    contact_name: "Devon Brooks",
    contact_email: "billing@summitbrokerage.com",
    contact_phone: "(312) 555-0177",
    payment_terms_days: 15,
  },
];
