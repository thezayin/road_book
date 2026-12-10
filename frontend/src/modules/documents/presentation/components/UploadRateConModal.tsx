"use client";

import { useRef } from "react";
import { UploadCloud, FileCheck2, Sparkles, X, CheckCircle2 } from "lucide-react";
import {
  UploadRateConIntent,
  UploadRateConModel,
} from "@/modules/documents/presentation/mvi/uploadContract";

interface UploadRateConModalProps {
  model: UploadRateConModel;
  dispatch: (intent: UploadRateConIntent) => void;
}

export function UploadRateConModal({ model, dispatch }: UploadRateConModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!model.isOpen) return null;

  const isProcessing =
    model.stage === "presigning" ||
    model.stage === "uploading_r2" ||
    model.stage === "extracting_ai";

  const stageText =
    model.stage === "presigning"
      ? "Requesting secure Cloudflare R2 upload slot..."
      : model.stage === "uploading_r2"
      ? "Uploading rate confirmation to Cloudflare R2..."
      : "Gemini AI is extracting route, broker, and rate fields...";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-rc-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-[28px] bg-gradient-to-br from-slate-50 via-white to-emerald-50/40 border border-white/90 shadow-2xl overflow-hidden my-8">
        <div className="relative overflow-hidden bg-[#141a17] px-6 py-5 flex items-center justify-between text-white">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 h-44 w-44 rounded-full bg-emerald-400/25 blur-2xl"
          />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              AI Rate Con Intake · R2 + Gemini
            </div>
            <h2
              id="upload-rc-title"
              className="text-xl font-bold tracking-tight text-white mt-1"
            >
              {model.reviewForm ? "Review extracted load" : "Upload rate confirmation"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: "CLOSE_MODAL" })}
            className="relative z-10 p-2 rounded-xl text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {model.errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
              {model.errorMsg}
            </div>
          )}

          {!model.reviewForm && (
            <div
              onClick={() => !isProcessing && fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file && !isProcessing) {
                  dispatch({ type: "FILE_SELECTED", file });
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-10 text-center transition ${
                isProcessing
                  ? "border-emerald-400/50 bg-emerald-50/30"
                  : "border-slate-300 hover:border-slate-900 bg-white/75 hover:bg-white cursor-pointer"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    dispatch({ type: "FILE_SELECTED", file });
                  }
                }}
              />

              {isProcessing ? (
                <div className="space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-[#141a17] text-emerald-400 flex items-center justify-center animate-pulse">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div className="font-mono text-xs font-semibold text-slate-800">
                    {model.selectedFileName}
                  </div>
                  <p className="text-sm font-medium text-slate-700">{stageText}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      Drop rate confirmation PDF here, or click to browse
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Supports PDF, PNG, or JPG up to 50 MB. Stored securely in Cloudflare R2.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {model.reviewForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                dispatch({ type: "CONFIRM_LOAD" });
              }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                <span className="inline-flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-emerald-600" />
                  Parsed from {model.reviewForm.fileName}
                </span>
                <span className="font-mono">RC ATTACHED</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Load reference #
                  </label>
                  <input
                    type="text"
                    required
                    value={model.reviewForm.referenceNumber}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_FORM_FIELD",
                        field: "referenceNumber",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Broker
                  </label>
                  <input
                    type="text"
                    value={model.reviewForm.brokerName}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_FORM_FIELD",
                        field: "brokerName",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Board status
                  </label>
                  <select
                    value={model.reviewForm.status}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_FORM_FIELD",
                        field: "status",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="new">New / Quoted</option>
                    <option value="booked">Booked</option>
                    <option value="dispatched">Dispatched</option>
                    <option value="in_transit">In Transit</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Origin city
                    </label>
                    <input
                      type="text"
                      required
                      value={model.reviewForm.originCity}
                      onChange={(e) =>
                        dispatch({
                          type: "UPDATE_FORM_FIELD",
                          field: "originCity",
                          value: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={2}
                      value={model.reviewForm.originState}
                      onChange={(e) =>
                        dispatch({
                          type: "UPDATE_FORM_FIELD",
                          field: "originState",
                          value: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Destination city
                    </label>
                    <input
                      type="text"
                      required
                      value={model.reviewForm.destinationCity}
                      onChange={(e) =>
                        dispatch({
                          type: "UPDATE_FORM_FIELD",
                          field: "destinationCity",
                          value: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={2}
                      value={model.reviewForm.destinationState}
                      onChange={(e) =>
                        dispatch({
                          type: "UPDATE_FORM_FIELD",
                          field: "destinationState",
                          value: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono uppercase text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Linehaul rate ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={model.reviewForm.rateAmount}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_FORM_FIELD",
                        field: "rateAmount",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Fuel surcharge ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={model.reviewForm.fuelSurcharge}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_FORM_FIELD",
                        field: "fuelSurcharge",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Equipment
                  </label>
                  <input
                    type="text"
                    value={model.reviewForm.equipmentType}
                    onChange={(e) =>
                      dispatch({
                        type: "UPDATE_FORM_FIELD",
                        field: "equipmentType",
                        value: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200/80">
                <button
                  type="button"
                  onClick={() => dispatch({ type: "CLOSE_MODAL" })}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={model.stage === "saving"}
                  className="inline-flex items-center gap-2 min-h-[40px] px-5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>
                    {model.stage === "saving" ? "Saving load..." : "Confirm & add to loads"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
