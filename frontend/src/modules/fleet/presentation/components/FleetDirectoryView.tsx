"use client";

import { useDeferredValue, useMemo, useState } from "react";
import {
  UserPlus,
  Building2,
  Search,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import {
  BrokerDto,
  DriverDto,
} from "@/modules/fleet/domain/fleetModels";
import {
  FleetIntent,
  FleetModel,
} from "@/modules/fleet/presentation/mvi/fleetContract";

type DirectoryFilter = "All" | "Drivers" | "Brokers";

interface FleetDirectoryViewProps {
  model: FleetModel;
  dispatch: (intent: FleetIntent) => void;
  onNotify: (msg: string) => void;
}

export function FleetDirectoryView({
  model,
  dispatch,
  onNotify,
}: FleetDirectoryViewProps) {
  const [directoryTab, setDirectoryTab] = useState<DirectoryFilter>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredQuery = useDeferredValue(searchQuery);

  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [truckNum, setTruckNum] = useState("");
  const [trailerNum, setTrailerNum] = useState("");
  const [equipment, setEquipment] = useState("dry_van");

  const [brokerName, setBrokerName] = useState("");
  const [mcNumber, setMcNumber] = useState("");
  const [brokerEmail, setBrokerEmail] = useState("");

  const [editingDriver, setEditingDriver] = useState<DriverDto | null>(null);
  const [editDriverName, setEditDriverName] = useState("");
  const [editDriverPhone, setEditDriverPhone] = useState("");
  const [editTruckNum, setEditTruckNum] = useState("");
  const [editTrailerNum, setEditTrailerNum] = useState("");
  const [editEquipment, setEditEquipment] = useState("dry_van");
  const [editDriverStatus, setEditDriverStatus] = useState("available");

  const [editingBroker, setEditingBroker] = useState<BrokerDto | null>(null);
  const [editBrokerName, setEditBrokerName] = useState("");
  const [editMcNumber, setEditMcNumber] = useState("");
  const [editBrokerEmail, setEditBrokerEmail] = useState("");
  const [editTermsDays, setEditTermsDays] = useState(30);

  const filteredDrivers = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return model.drivers;
    return model.drivers.filter(
      (d) =>
        d.full_name.toLowerCase().includes(q) ||
        (d.phone || "").toLowerCase().includes(q) ||
        (d.truck_number || "").toLowerCase().includes(q) ||
        (d.trailer_number || "").toLowerCase().includes(q) ||
        d.equipment_type.toLowerCase().includes(q)
    );
  }, [model.drivers, deferredQuery]);

  const filteredBrokers = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return model.brokers;
    return model.brokers.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        (b.mc_number || "").toLowerCase().includes(q) ||
        (b.contact_email || "").toLowerCase().includes(q) ||
        (b.contact_name || "").toLowerCase().includes(q)
    );
  }, [model.brokers, deferredQuery]);

  function openEditDriver(d: DriverDto) {
    setEditingDriver(d);
    setEditDriverName(d.full_name);
    setEditDriverPhone(d.phone || "");
    setEditTruckNum(d.truck_number || "");
    setEditTrailerNum(d.trailer_number || "");
    setEditEquipment(d.equipment_type || "dry_van");
    setEditDriverStatus(d.status || "available");
  }

  function handleSaveDriverEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDriver || !editDriverName.trim()) return;
    const targetId = editingDriver.id;
    dispatch({
      type: "UPDATE_DRIVER",
      id: targetId,
      input: {
        full_name: editDriverName.trim(),
        phone: editDriverPhone.trim(),
        truck_number: editTruckNum.trim(),
        trailer_number: editTrailerNum.trim(),
        equipment_type: editEquipment,
        status: editDriverStatus,
      },
      onDone: (name) => {
        setEditingDriver(null);
        onNotify(`Updated driver ${name}.`);
      },
    });
  }

  function openEditBroker(b: BrokerDto) {
    setEditingBroker(b);
    setEditBrokerName(b.name);
    setEditMcNumber(b.mc_number || "");
    setEditBrokerEmail(b.contact_email || "");
    setEditTermsDays(b.payment_terms_days || 30);
  }

  function handleSaveBrokerEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBroker || !editBrokerName.trim()) return;
    const targetId = editingBroker.id;
    dispatch({
      type: "UPDATE_BROKER",
      id: targetId,
      input: {
        name: editBrokerName.trim(),
        mc_number: editMcNumber.trim(),
        contact_email: editBrokerEmail.trim(),
        payment_terms_days: Number(editTermsDays) || 30,
      },
      onDone: (name) => {
        setEditingBroker(null);
        onNotify(`Updated broker ${name}.`);
      },
    });
  }

  function handleAddDriver(e: React.FormEvent) {
    e.preventDefault();
    if (!driverName.trim()) return;
    dispatch({
      type: "ADD_DRIVER",
      input: {
        full_name: driverName.trim(),
        phone: driverPhone.trim(),
        truck_number: truckNum.trim(),
        trailer_number: trailerNum.trim(),
        equipment_type: equipment,
      },
      onDone: (name) => {
        setDriverName("");
        setDriverPhone("");
        setTruckNum("");
        setTrailerNum("");
        onNotify(`Added driver ${name} to your fleet directory.`);
      },
    });
  }

  function handleAddBroker(e: React.FormEvent) {
    e.preventDefault();
    if (!brokerName.trim()) return;
    dispatch({
      type: "ADD_BROKER",
      input: {
        name: brokerName.trim(),
        mc_number: mcNumber.trim(),
        contact_email: brokerEmail.trim(),
        payment_terms_days: 30,
      },
      onDone: (name) => {
        setBrokerName("");
        setMcNumber("");
        setBrokerEmail("");
        onNotify(`Added broker ${name} to your carrier directory.`);
      },
    });
  }

  const showDrivers = directoryTab === "All" || directoryTab === "Drivers";
  const showBrokers = directoryTab === "All" || directoryTab === "Brokers";

  return (
    <div className="space-y-6">
      {model.errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          {model.errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          onSubmit={handleAddDriver}
          className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl p-5 space-y-3.5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)]"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <UserPlus className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Add driver</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Driver full name"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              placeholder="Phone (e.g. +1 512 555 0148)"
              value={driverPhone}
              onChange={(e) => setDriverPhone(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              placeholder="Truck # (e.g. TRK-112)"
              value={truckNum}
              onChange={(e) => setTruckNum(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            />
            <input
              type="text"
              placeholder="Trailer # (e.g. VAN-510)"
              value={trailerNum}
              onChange={(e) => setTrailerNum(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            />
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <select
              value={equipment}
              onChange={(e) => setEquipment(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="dry_van">Dry Van</option>
              <option value="reefer">Reefer</option>
              <option value="flatbed">Flatbed</option>
            </select>
            <button
              type="submit"
              disabled={model.submitting}
              className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer"
            >
              {model.submitting ? "Saving..." : "Save driver"}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleAddBroker}
          className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl p-5 space-y-3.5 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)]"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Building2 className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            <span>Add broker</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Brokerage company name"
              value={brokerName}
              onChange={(e) => setBrokerName(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="text"
              placeholder="MC # (e.g. MC-882910)"
              value={mcNumber}
              onChange={(e) => setMcNumber(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900"
            />
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <input
              type="email"
              placeholder="Billing / dispatch email"
              value={brokerEmail}
              onChange={(e) => setBrokerEmail(e.target.value)}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
            <button
              type="submit"
              disabled={model.submitting}
              className="rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold transition cursor-pointer"
            >
              {model.submitting ? "Saving..." : "Save broker"}
            </button>
          </div>
        </form>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["All", "Drivers", "Brokers"] as const).map((tab) => {
            const active = directoryTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setDirectoryTab(tab)}
                className={`min-h-[36px] px-4 rounded-full text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white/80 text-slate-600 hover:text-slate-900 border border-slate-200/80"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={directoryTab === "Brokers" ? "Search broker, MC#, email..." : directoryTab === "Drivers" ? "Search driver, truck, trailer..." : "Search driver, broker, truck, MC#..."}
            aria-label="Search drivers and brokers"
            className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {model.loading ? (
        <div className="rounded-3xl border border-white/90 bg-white/80 p-8 text-center text-xs text-slate-500">
          Loading fleet directory...
        </div>
      ) : (
        <>
          {showDrivers && (
            <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Drivers ({filteredDrivers.length} / {model.drivers.length})
                </h2>
                {model.usingSample && (
                  <span className="text-[11px] font-medium text-slate-500">
                    Sample directory
                  </span>
                )}
              </div>
              {filteredDrivers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No drivers match your filter.
                </div>
              ) : (
                <table className="w-full min-w-[780px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="text-left px-4 py-3">Driver</th>
                      <th className="text-left px-4 py-3">Phone</th>
                      <th className="text-left px-4 py-3">Truck / Trailer</th>
                      <th className="text-left px-4 py-3">Equipment</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-right px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                    {filteredDrivers.map((d) => (
                      <tr key={d.id} className="hover:bg-indigo-50/40">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {d.full_name}
                        </td>
                        <td className="px-4 py-3 font-mono">{d.phone || "—"}</td>
                        <td className="px-4 py-3 font-mono">
                          {d.truck_number || "—"} / {d.trailer_number || "—"}
                        </td>
                        <td className="px-4 py-3 uppercase">{d.equipment_type}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full bg-indigo-100 text-indigo-900 px-2.5 py-0.5 font-semibold">
                            {d.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={model.submitting}
                              onClick={() => openEditDriver(d)}
                              aria-label={`Edit ${d.full_name}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={model.submitting}
                              onClick={() =>
                                dispatch({
                                  type: "DELETE_DRIVER",
                                  driver: d,
                                  onDone: (name) =>
                                    onNotify(`Removed driver ${name}.`),
                                })
                              }
                              aria-label={`Delete ${d.full_name}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 font-semibold transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {showBrokers && (
            <div className="rounded-3xl border border-white/90 bg-white/80 backdrop-blur-xl shadow-[0_16px_40px_-14px_rgba(15,23,42,0.08)] overflow-x-auto">
              <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Brokers ({filteredBrokers.length} / {model.brokers.length})
                </h2>
                {model.usingSample && (
                  <span className="text-[11px] font-medium text-slate-500">
                    Sample directory
                  </span>
                )}
              </div>
              {filteredBrokers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No brokers match your filter.
                </div>
              ) : (
                <table className="w-full min-w-[740px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/70 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="text-left px-4 py-3">Broker</th>
                      <th className="text-left px-4 py-3">MC #</th>
                      <th className="text-left px-4 py-3">Billing Contact</th>
                      <th className="text-left px-4 py-3">Terms</th>
                      <th className="text-right px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                    {filteredBrokers.map((b) => (
                      <tr key={b.id} className="hover:bg-indigo-50/40">
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {b.name}
                        </td>
                        <td className="px-4 py-3 font-mono">{b.mc_number || "—"}</td>
                        <td className="px-4 py-3">
                          {b.contact_email || b.contact_name || "—"}
                        </td>
                        <td className="px-4 py-3 font-mono">
                          Net {b.payment_terms_days}d
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={model.submitting}
                              onClick={() => openEditBroker(b)}
                              aria-label={`Edit ${b.name}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={model.submitting}
                              onClick={() =>
                                dispatch({
                                  type: "DELETE_BROKER",
                                  broker: b,
                                  onDone: (name) =>
                                    onNotify(`Removed broker ${name}.`),
                                })
                              }
                              aria-label={`Delete ${b.name}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-red-200 bg-red-50/70 hover:bg-red-100 text-red-700 font-semibold transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      )}

      {editingDriver && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit driver ${editingDriver.full_name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleSaveDriverEdit}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="bg-[#141a17] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold">Edit Driver · {editingDriver.full_name}</h3>
              <button
                type="button"
                onClick={() => setEditingDriver(null)}
                aria-label="Close driver editor"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={editDriverName}
                  onChange={(e) => setEditDriverName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    value={editDriverPhone}
                    onChange={(e) => setEditDriverPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editDriverStatus}
                    onChange={(e) => setEditDriverStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                  >
                    <option value="available">Available</option>
                    <option value="on_load">On load</option>
                    <option value="off_duty">Off duty</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Truck #</label>
                  <input
                    type="text"
                    value={editTruckNum}
                    onChange={(e) => setEditTruckNum(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Trailer #</label>
                  <input
                    type="text"
                    value={editTrailerNum}
                    onChange={(e) => setEditTrailerNum(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Equipment</label>
                <select
                  value={editEquipment}
                  onChange={(e) => setEditEquipment(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900"
                >
                  <option value="dry_van">Dry Van</option>
                  <option value="reefer">Reefer</option>
                  <option value="flatbed">Flatbed</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDriver(null)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={model.submitting}
                className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {model.submitting ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingBroker && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit broker ${editingBroker.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleSaveBrokerEdit}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="bg-[#141a17] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold">Edit Broker · {editingBroker.name}</h3>
              <button
                type="button"
                onClick={() => setEditingBroker(null)}
                aria-label="Close broker editor"
                className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Brokerage name</label>
                <input
                  type="text"
                  required
                  value={editBrokerName}
                  onChange={(e) => setEditBrokerName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">MC #</label>
                  <input
                    type="text"
                    value={editMcNumber}
                    onChange={(e) => setEditMcNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment terms (days)</label>
                  <input
                    type="number"
                    min={0}
                    value={editTermsDays}
                    onChange={(e) => setEditTermsDays(Number(e.target.value || 30))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Billing / dispatch email</label>
                <input
                  type="email"
                  value={editBrokerEmail}
                  onChange={(e) => setEditBrokerEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingBroker(null)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={model.submitting}
                className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {model.submitting ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
