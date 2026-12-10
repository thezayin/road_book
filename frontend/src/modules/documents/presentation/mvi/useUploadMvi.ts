"use client";

import { useCallback, useState } from "react";
import { documentsRepository } from "@/modules/documents/data/documentsRepository";
import { mapExtractionToReviewForm } from "@/modules/documents/domain/documentModels";
import {
  UploadRateConIntent,
  UploadRateConModel,
} from "./uploadContract";

export function useUploadMvi(onLoadConfirmed: (refNumber: string) => void) {
  const [model, setModel] = useState<UploadRateConModel>({
    isOpen: false,
    stage: "idle",
    selectedFileName: null,
    reviewForm: null,
    errorMsg: null,
  });

  const dispatch = useCallback(
    async (intent: UploadRateConIntent) => {
      switch (intent.type) {
        case "OPEN_MODAL":
          setModel({
            isOpen: true,
            stage: "idle",
            selectedFileName: null,
            reviewForm: null,
            errorMsg: null,
          });
          return;
        case "CLOSE_MODAL":
          setModel((m) => ({
            ...m,
            isOpen: false,
            stage: "idle",
            errorMsg: null,
          }));
          return;
        case "UPDATE_FORM_FIELD":
          setModel((m) =>
            m.reviewForm
              ? {
                  ...m,
                  reviewForm: { ...m.reviewForm, [intent.field]: intent.value },
                }
              : m
          );
          return;
        case "FILE_SELECTED": {
          const { file } = intent;
          setModel((m) => ({
            ...m,
            selectedFileName: file.name,
            stage: "presigning",
            errorMsg: null,
          }));
          try {
            const extraction = await documentsRepository.uploadAndExtractRateCon(
              file,
              (stage) => setModel((m) => ({ ...m, stage }))
            );
            const reviewForm = mapExtractionToReviewForm(extraction);
            setModel((m) => ({
              ...m,
              stage: "reviewing",
              reviewForm,
            }));
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              stage: "idle",
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Failed to upload and parse rate confirmation.",
            }));
          }
          return;
        }
        case "CONFIRM_LOAD": {
          if (!model.reviewForm) return;
          setModel((m) => ({ ...m, stage: "saving", errorMsg: null }));
          try {
            await documentsRepository.confirmReviewedLoad(model.reviewForm);
            const savedRef = model.reviewForm.referenceNumber;
            setModel({
              isOpen: false,
              stage: "idle",
              selectedFileName: null,
              reviewForm: null,
              errorMsg: null,
            });
            onLoadConfirmed(savedRef);
          } catch (err: unknown) {
            setModel((m) => ({
              ...m,
              stage: "reviewing",
              errorMsg:
                err instanceof Error
                  ? err.message
                  : "Could not save confirmed load.",
            }));
          }
        }
      }
    },
    [model.reviewForm, onLoadConfirmed]
  );

  return { model, dispatch };
}
