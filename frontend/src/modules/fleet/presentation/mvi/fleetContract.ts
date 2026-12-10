import {
  BrokerDto,
  DriverDto,
  NewBrokerInput,
  NewDriverInput,
  UpdateBrokerInput,
  UpdateDriverInput,
} from "@/modules/fleet/domain/fleetModels";

export interface FleetModel {
  loading: boolean;
  submitting: boolean;
  drivers: DriverDto[];
  brokers: BrokerDto[];
  usingSample: boolean;
  errorMsg: string | null;
}

export type FleetIntent =
  | { type: "LOAD_FLEET" }
  | { type: "ADD_DRIVER"; input: NewDriverInput; onDone: (name: string) => void }
  | {
      type: "UPDATE_DRIVER";
      id: string;
      input: UpdateDriverInput;
      onDone: (name: string) => void;
    }
  | { type: "DELETE_DRIVER"; driver: DriverDto; onDone: (name: string) => void }
  | { type: "ADD_BROKER"; input: NewBrokerInput; onDone: (name: string) => void }
  | {
      type: "UPDATE_BROKER";
      id: string;
      input: UpdateBrokerInput;
      onDone: (name: string) => void;
    }
  | { type: "DELETE_BROKER"; broker: BrokerDto; onDone: (name: string) => void };
