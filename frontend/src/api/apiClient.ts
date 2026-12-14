const API_BASE = "http://localhost:8000"
import { type ImageProcessRequestType, type ImageProcessResponseType } from "../types/api.image.types"

const apiClient = async <T>(
  endPoint: string,
  options?: RequestInit
): Promise<T> => {
  const res = await fetch(`${API_BASE}${endPoint}`, {
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });

  if (!res.ok) {
    throw new Error("API request failed");
  }

  return res.json();
};

export const ImageProcessRequest = async (
    requestData: ImageProcessRequestType
): Promise<ImageProcessResponseType> => {
    return await apiClient<ImageProcessResponseType>("/imageProcess", {
        method: "POST",
        body: JSON.stringify(requestData),
    });
};