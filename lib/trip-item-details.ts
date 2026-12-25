import type { TripItem, TripItemSummary } from "./types";

const DETAILS_PREFIX = "tripnote:item-details:v1\n";
const LEGACY_PREFIX = "tripnote:itinerary-memo:v1\n";
const MAX_FILE_SIZE = 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const QR_DATA_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ATTACHMENT_DATA_URL = /^data:(?:image\/(?:png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/;

export const preparationLabels = { todo: "준비 전", in_progress: "진행 중", done: "완료" } as const;
export const placeCategoryLabels = { food: "맛집", sightseeing: "관광", uncategorized: "미분류" } as const;
export type PreparationStatus = keyof typeof preparationLabels;
export type PlaceCategory = keyof typeof placeCategoryLabels;

type Attachment = { name: string; dataUrl: string };

export type TripItemDetails = {
  text: string;
  qrImage?: string;
  startTime?: string;
  endTime?: string;
  preparationStatus?: "in_progress";
  placeCategory?: Exclude<PlaceCategory, "uncategorized">;
  attachment?: Attachment;
};

export function readClockTime(value: unknown): string | undefined {
  return typeof value === "string" && /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(value) ? value : undefined;
}

export function parseClockInput(value: string): string | undefined {
  const parts = /^(\d{1,2}):?(\d{2})$/.exec(value);
  return parts ? readClockTime(parts[1].padStart(2, "0") + ":" + parts[2]) : undefined;
}

export function readTripItemDetails(detail: string): TripItemDetails {
  const prefix = [DETAILS_PREFIX, LEGACY_PREFIX].find(marker => detail.startsWith(marker));
  if (!prefix) return { text: detail };

  try {
    const value: Partial<TripItemDetails> | null = JSON.parse(detail.slice(prefix.length));
    if (typeof value?.text === "string") {
      const { attachment, qrImage } = value;
      return {
        text: value.text,
        qrImage: typeof qrImage === "string" && QR_DATA_URL.test(qrImage) ? qrImage : undefined,
        startTime: readClockTime(value.startTime),
        endTime: readClockTime(value.endTime),
        preparationStatus: value.preparationStatus === "in_progress" ? value.preparationStatus : undefined,
        placeCategory: value.placeCategory === "food" || value.placeCategory === "sightseeing" ? value.placeCategory : undefined,
        attachment: typeof attachment?.name === "string" && typeof attachment.dataUrl === "string" &&
          ATTACHMENT_DATA_URL.test(attachment.dataUrl) ? attachment : undefined,
      };
    }
  } catch {
    // Existing plain-text notes can begin with a marker.
  }
  return { text: detail };
}

export function writeTripItemDetails(details: TripItemDetails): string {
  const { text, ...metadata } = details;
  return Object.values(metadata).some(value => value !== undefined) || text.startsWith(DETAILS_PREFIX) || text.startsWith(LEGACY_PREFIX)
    ? DETAILS_PREFIX + JSON.stringify(details)
    : text;
}

export function getPreparationStatus(item: Pick<TripItem, "done" | "detail">): PreparationStatus {
  if (item.done) return "done";
  return readTripItemDetails(item.detail).preparationStatus ?? "todo";
}

export function summarizeTripItem({ detail, ...item }: TripItem): TripItemSummary {
  const { startTime, endTime, preparationStatus, placeCategory, attachment } = readTripItemDetails(detail);
  return { ...item, list_metadata: { startTime, endTime, preparationStatus, placeCategory, hasAttachment: Boolean(attachment) } };
}

async function readItemFile(file: File, allowPDF: boolean): Promise<Attachment> {
  if (!IMAGE_TYPES.includes(file.type) && !(allowPDF && file.type === "application/pdf")) {
    throw new Error(allowPDF ? "PDF, PNG, JPG, WebP 파일을 첨부해 주세요." : "예약 QR은 PNG, JPG, WebP 이미지로 첨부해 주세요.");
  }
  if (file.size > MAX_FILE_SIZE) throw new Error("첨부 파일은 1MB 이하로 선택해 주세요.");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reader.onabort = () => reject(new Error("첨부 파일을 읽지 못했어요."));
    reader.readAsDataURL(file);
  });
  return { name: file.name, dataUrl };
}

export function readBookingAttachment(file: File): Promise<Attachment> {
  return readItemFile(file, true);
}

export async function readQrImage(file: File): Promise<string> {
  return (await readItemFile(file, false)).dataUrl;
}

export function getWebUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function getMapLink(value: string): string | null {
  const input = value.trim();
  const hasBareDomain = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?=[:/?#]|$)/i.test(input);
  const link = hasBareDomain ? "https://" + input : input;
  const validUrl = getWebUrl(link);
  return validUrl && /^https?:\/\//i.test(link) ? link : validUrl;
}

export function getMapSearchUrl(address: string): string {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address);
}
