// API client for the Beamlore backend

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:9999";
const WEB_URL = import.meta.env.VITE_WEB_URL || API_URL.replace(":9999", ":3000");

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

async function request<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { params, ...init } = options;

  let url = `${API_URL}/api/v1${endpoint}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  const response = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Request failed: ${response.status}`);
  }

  return response.json();
}

// Types
export interface Mod {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  description?: string;
  modType: "vehicle" | "map" | "ui" | "sound" | "mixed" | "unknown";
  authorId: string;
  authorName: string;
  thumbnailUrl?: string;
  downloadCount: number;
  favoriteCount: number;
  rating?: number;
  ratingCount: number;
  status: "draft" | "pending" | "published" | "rejected" | "archived";
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface ModDetail extends Mod {
  versions: ModVersion[];
  screenshots: ModScreenshot[];
  tags: Tag[];
  isFavorited?: boolean;
}

export interface ModVersion {
  id: string;
  modId: string;
  version: string;
  changelog?: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  gameVersion?: string;
  downloadCount: number;
  createdAt: string;
}

export interface ModScreenshot {
  id: string;
  modId: string;
  imageUrl: string;
  caption?: string;
  sortOrder: number;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
  description?: string;
  color?: string;
}

export interface ModsListResponse {
  mods: Mod[];
  total: number;
}

export interface ModsListParams {
  search?: string;
  modType?: string;
  tag?: string;
  sort?: "newest" | "popular" | "downloads" | "updated";
  order?: "asc" | "desc";
  limit?: number;
  offset?: number;
}

// Mods API (public endpoints)
export const modsApi = {
  list: (params?: ModsListParams) =>
    request<ModsListResponse>("/mods", { params: params as RequestOptions["params"] }),

  get: (slug: string) => request<ModDetail>(`/mods/${slug}`),

  getTags: () => request<Tag[]>("/mods/tags"),

  getDownloadUrl: (modId: string, versionId: string) =>
    request<{ downloadUrl: string; fileName: string }>(
      `/mods/${modId}/versions/${versionId}/download`
    ),
};

export { API_URL, WEB_URL };
