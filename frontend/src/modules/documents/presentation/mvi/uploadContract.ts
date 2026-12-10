import { RateConReviewForm } from "@/modules/documents/domain/documentModels";

export type UploadStage =
  | "idle"
  | "presigning"
  | "uploading_r2"
  | "extracting_ai"
  | "reviewing"
  | "saving";

export interface UploadRateConModel {
  isOpen: boolean;
  stage: UploadStage;
  selectedFileName: string | null;
  reviewForm: RateConReviewForm | null;
  errorMsg: string | null;
}

export type UploadRateConIntent =
  | { type: "OPEN_MODAL" }
  | { type: "CLOSE_MODAL" }
  | { type: "FILE_SELECTED"; file: File }
  | { type: "UPDATE_FORM_FIELD"; field: keyof RateConReviewForm; value: string }
  | { type: "CONFIRM_LOAD" };
