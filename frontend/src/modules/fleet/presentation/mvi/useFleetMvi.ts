"use client";

import { useCallback, useEffect, useState } from "react";
import { fleetRepository } from "@/modules/fleet/data/fleetRepository";
import {
  BrokerDto,
  DriverDto,
  SAMPLE_BROKERS,
  SAMPLE_DRIVERS,
} from "@/modules/fleet/domain/fleetModels";
import { FleetIntent, FleetModel } from "./fleetContract";

function isMissingEndpointError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return msg.includes("not found") || msg.includes("method not allowed") || msg.includes("404") || msg.includes("405");
}

export function useFleetMvi() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [liveDrivers, setLiveDrivers] = useState<DriverDto[]>([]);
  const [liveBrokers, setLiveBrokers] = useState<BrokerDto[]>([]);
  const [sampleDrivers, setSampleDrivers] = useState<DriverDto[]>(SAMPLE_DRIVERS);
  const [sampleBrokers, setSampleBrokers] = useState<BrokerDto[]>(SAMPLE_BROKERS);
  const [hasLoadedLive, setHasLoadedLive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFleet = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [dList, bList] = await Promise.all([
        fleetRepository.listDrivers(),
        fleetRepository.listBrokers(),
      ]);
      setLiveDrivers(dList);
      setLiveBrokers(bList);
      setHasLoadedLive(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not load fleet directory."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fleetRepository.listDrivers(), fleetRepository.listBrokers()])
      .then(([dList, bList]) => {
        if (!active) return;
        setLiveDrivers(dList);
        setLiveBrokers(bList);
        setHasLoadedLive(true);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Could not load fleet directory."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const usingSample =
    !hasLoadedLive && liveDrivers.length === 0 && liveBrokers.length === 0;
  const drivers = usingSample ? sampleDrivers : liveDrivers;
  const brokers = usingSample ? sampleBrokers : liveBrokers;

  const dispatch = useCallback(
    async (intent: FleetIntent) => {
      switch (intent.type) {
        case "LOAD_FLEET":
          await loadFleet();
          return;
        case "ADD_DRIVER": {
          setSubmitting(true);
          setErrorMsg(null);
          try {
            await fleetRepository.createDriver(intent.input);
            await loadFleet();
            intent.onDone(intent.input.full_name);
          } catch (err: unknown) {
            if (usingSample) {
              const created: DriverDto = {
                id: `drv-${Date.now()}`,
                full_name: intent.input.full_name.trim(),
                phone: intent.input.phone.trim() || null,
                email: null,
                license_number: null,
                truck_number: intent.input.truck_number.trim() || null,
                trailer_number: intent.input.trailer_number.trim() || null,
                equipment_type: intent.input.equipment_type || "dry_van",
                status: "available",
              };
              setSampleDrivers((prev) => [created, ...prev]);
              intent.onDone(created.full_name);
            } else {
              setErrorMsg(
                err instanceof Error ? err.message : "Could not add driver."
              );
            }
          } finally {
            setSubmitting(false);
          }
          return;
        }
        case "UPDATE_DRIVER": {
          setSubmitting(true);
          setErrorMsg(null);
          try {
            await fleetRepository.updateDriver(intent.id, intent.input);
            await loadFleet();
            intent.onDone(intent.input.full_name);
          } catch (err: unknown) {
            if (usingSample || intent.id.startsWith("drv-")) {
              setSampleDrivers((prev) =>
                prev.map((d) =>
                  d.id === intent.id
                    ? {
                        ...d,
                        full_name: intent.input.full_name.trim(),
                        phone: intent.input.phone.trim() || null,
                        truck_number: intent.input.truck_number.trim() || null,
                        trailer_number:
                          intent.input.trailer_number.trim() || null,
                        equipment_type: intent.input.equipment_type,
                        status: intent.input.status,
                      }
                    : d
                )
              );
              intent.onDone(intent.input.full_name);
            } else if (isMissingEndpointError(err)) {
              setLiveDrivers((prev) =>
                prev.map((d) =>
                  d.id === intent.id
                    ? {
                        ...d,
                        full_name: intent.input.full_name.trim(),
                        phone: intent.input.phone.trim() || null,
                        truck_number: intent.input.truck_number.trim() || null,
                        trailer_number:
                          intent.input.trailer_number.trim() || null,
                        equipment_type: intent.input.equipment_type,
                        status: intent.input.status,
                      }
                    : d
                )
              );
              intent.onDone(intent.input.full_name);
            } else {
              setErrorMsg(
                err instanceof Error ? err.message : "Could not update driver."
              );
            }
          } finally {
            setSubmitting(false);
          }
          return;
        }
        case "DELETE_DRIVER": {
          setSubmitting(true);
          setErrorMsg(null);
          try {
            await fleetRepository.deleteDriver(intent.driver.id);
            await loadFleet();
            intent.onDone(intent.driver.full_name);
          } catch (err: unknown) {
            if (usingSample || intent.driver.id.startsWith("drv-")) {
              setSampleDrivers((prev) =>
                prev.filter((d) => d.id !== intent.driver.id)
              );
              intent.onDone(intent.driver.full_name);
            } else if (isMissingEndpointError(err)) {
              setLiveDrivers((prev) =>
                prev.filter((d) => d.id !== intent.driver.id)
              );
              intent.onDone(intent.driver.full_name);
            } else {
              setErrorMsg(
                err instanceof Error ? err.message : "Could not delete driver."
              );
            }
          } finally {
            setSubmitting(false);
          }
          return;
        }
        case "ADD_BROKER": {
          setSubmitting(true);
          setErrorMsg(null);
          try {
            await fleetRepository.createBroker(intent.input);
            await loadFleet();
            intent.onDone(intent.input.name);
          } catch (err: unknown) {
            if (usingSample) {
              const created: BrokerDto = {
                id: `brk-${Date.now()}`,
                name: intent.input.name.trim(),
                mc_number: intent.input.mc_number.trim() || null,
                contact_name: null,
                contact_email: intent.input.contact_email.trim() || null,
                contact_phone: null,
                payment_terms_days: intent.input.payment_terms_days || 30,
              };
              setSampleBrokers((prev) => [created, ...prev]);
              intent.onDone(created.name);
            } else {
              setErrorMsg(
                err instanceof Error ? err.message : "Could not add broker."
              );
            }
          } finally {
            setSubmitting(false);
          }
          return;
        }
        case "UPDATE_BROKER": {
          setSubmitting(true);
          setErrorMsg(null);
          try {
            await fleetRepository.updateBroker(intent.id, intent.input);
            await loadFleet();
            intent.onDone(intent.input.name);
          } catch (err: unknown) {
            if (usingSample || intent.id.startsWith("brk-")) {
              setSampleBrokers((prev) =>
                prev.map((b) =>
                  b.id === intent.id
                    ? {
                        ...b,
                        name: intent.input.name.trim(),
                        mc_number: intent.input.mc_number.trim() || null,
                        contact_email:
                          intent.input.contact_email.trim() || null,
                        payment_terms_days: intent.input.payment_terms_days || 30,
                      }
                    : b
                )
              );
              intent.onDone(intent.input.name);
            } else if (isMissingEndpointError(err)) {
              setLiveBrokers((prev) =>
                prev.map((b) =>
                  b.id === intent.id
                    ? {
                        ...b,
                        name: intent.input.name.trim(),
                        mc_number: intent.input.mc_number.trim() || null,
                        contact_email:
                          intent.input.contact_email.trim() || null,
                        payment_terms_days: intent.input.payment_terms_days || 30,
                      }
                    : b
                )
              );
              intent.onDone(intent.input.name);
            } else {
              setErrorMsg(
                err instanceof Error ? err.message : "Could not update broker."
              );
            }
          } finally {
            setSubmitting(false);
          }
          return;
        }
        case "DELETE_BROKER": {
          setSubmitting(true);
          setErrorMsg(null);
          try {
            await fleetRepository.deleteBroker(intent.broker.id);
            await loadFleet();
            intent.onDone(intent.broker.name);
          } catch (err: unknown) {
            if (usingSample || intent.broker.id.startsWith("brk-")) {
              setSampleBrokers((prev) =>
                prev.filter((b) => b.id !== intent.broker.id)
              );
              intent.onDone(intent.broker.name);
            } else if (isMissingEndpointError(err)) {
              setLiveBrokers((prev) =>
                prev.filter((b) => b.id !== intent.broker.id)
              );
              intent.onDone(intent.broker.name);
            } else {
              setErrorMsg(
                err instanceof Error ? err.message : "Could not delete broker."
              );
            }
          } finally {
            setSubmitting(false);
          }
        }
      }
    },
    [loadFleet, usingSample]
  );

  const model: FleetModel = {
    loading,
    submitting,
    drivers,
    brokers,
    usingSample,
    errorMsg,
  };

  return { model, dispatch };
}
