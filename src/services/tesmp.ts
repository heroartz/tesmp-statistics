export interface TesmpServerStatus {
  online: number;
  address: string;
  java_version: string;
  live: boolean;
  servers: Record<string, number>;
}

export interface TesmpPlayerSearchResult {
  name: string;
  uuid: string;
}

export interface TesmpPlayerPlaces {
  playtime?: number;
  kills?: number;
  deaths?: number;
  kdr?: number;
  blocks_broken?: number;
  blocks_placed?: number;
  mobs_killed?: number;
  money?: number;
  shard?: number;
  bounty?: number;
}

export interface TesmpPlayerProfile {
  name: string;
  uuid: string;
  rank: string | null;
  team: string | null;
  online: boolean;
  first_seen_at: string;
  last_seen_at: string;
  playtime_seconds: number;
  kills: number;
  deaths: number;
  kdr: number;
  blocks_placed: number;
  blocks_broken: number;
  mobs_killed: number;
  money_minor?: number | null;
  shards?: number | null;
  bounty_minor?: number | null;
  bounty_count?: number | null;
  hunts_count?: number;
  places?: TesmpPlayerPlaces;
  ranked_totals?: Partial<Record<keyof TesmpPlayerPlaces, number>>;
  team_member_count?: number | null;
  team_kill_place?: number | null;
  team_money_place?: number | null;
  team_money_minor?: number | null;
  active_listings_count?: number;
  active_listings_value_minor?: number;
  active_orders_count?: number;
}

export interface TesmpRecentPurchase {
  player: string;
  product: string;
  kind: 'rank' | 'key' | 'shard' | string;
  at: number;
}

export interface TesmpHomeData {
  discord: {
    members: number;
    online: number;
  } | null;
  purchases: TesmpRecentPurchase[];
  now: number;
}

export interface TesmpMarketItem {
  name: string;
  section: string;
  url: string;
  image: string;
  price: number;
  oldPrice: number | null;
  from: boolean;
}

export interface TesmpPostSummary {
  id: number;
  slug: string;
  title: string;
  summary: string;
  category: 'guncelleme' | 'blog' | string;
  version_label?: string | null;
  author: string;
  status: string;
  published_at: string;
  pinned: boolean;
  announce: boolean;
}

export interface TesmpPostDetail extends TesmpPostSummary {
  body: string;
}

export interface TesmpPage {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
}

export class TesmpApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'TesmpApiError';
    this.status = status;
    this.code = code;
  }
}

const TESMP_BASE_URL = 'https://tesmp.net';
const REQUEST_TIMEOUT_MS = 10_000;
const PLAYER_NAME_REGEX = /^(?=.{1,16}$)\.?[A-Za-z0-9_]+$/;

export function normalizePlayerName(input: string): string {
  return input.trim().replace(/İ/g, 'I').replace(/ı/g, 'i');
}

export function isValidPlayerName(name: string): boolean {
  return PLAYER_NAME_REGEX.test(name);
}

export function getPlayerHeadUrl(name: string, size = 128): string {
  return `${TESMP_BASE_URL}/kafa/${encodeURIComponent(name)}/${size}?view=head`;
}

export function getPlayerBodyUrl(name: string, size = 256): string {
  return `${TESMP_BASE_URL}/kafa/${encodeURIComponent(name)}/${size}?view=body`;
}

export function getPlayerProfileUrl(name: string): string {
  return `${TESMP_BASE_URL}/oyuncu/${encodeURIComponent(name)}`;
}

async function fetchTesmpJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${TESMP_BASE_URL}${path}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'tesmp-statistics-bot/1.0',
        Accept: 'application/json',
      },
    });

    const data = (await response.json().catch(() => null)) as
      | (T & { error?: { code?: string; message?: string } })
      | null;

    if (!response.ok) {
      throw new TesmpApiError(
        response.status,
        data?.error?.code ?? 'http_error',
        data?.error?.message ?? `HTTP ${response.status} (${response.statusText})`
      );
    }

    if (data === null) {
      throw new TesmpApiError(
        response.status,
        'invalid_json',
        'Sunucudan geçerli JSON yanıtı alınamadı.'
      );
    }

    return data;
  } catch (error) {
    if (error instanceof TesmpApiError) throw error;
    throw new TesmpApiError(
      0,
      'network',
      error instanceof Error ? error.message : 'Sunucuya ulaşılamadı.'
    );
  } finally {
    clearTimeout(timeout);
  }
}

interface SvelteKitDataEnvelope {
  type: string;
  nodes: Array<{
    type?: string;
    data?: unknown[];
  } | null>;
}

/**
 * Decodes SvelteKit's flat indexed `__data.json` (devalue) payload into plain JS values.
 */
function decodeSvelteKitFlatData(flat: unknown[]): unknown {
  const cache = new Map<number, unknown>();

  const resolveIndex = (index: number): unknown => {
    if (index < 0 || index >= flat.length) return null;
    if (cache.has(index)) return cache.get(index);

    const raw = flat[index];
    if (raw === null || typeof raw !== 'object') {
      cache.set(index, raw);
      return raw;
    }

    if (Array.isArray(raw)) {
      const arr: unknown[] = [];
      cache.set(index, arr);
      for (const itemIndex of raw) {
        arr.push(typeof itemIndex === 'number' ? resolveIndex(itemIndex) : itemIndex);
      }
      return arr;
    }

    const obj: Record<string, unknown> = {};
    cache.set(index, obj);
    for (const [key, valIndex] of Object.entries(raw as Record<string, unknown>)) {
      obj[key] = typeof valIndex === 'number' ? resolveIndex(valIndex) : valIndex;
    }
    return obj;
  };

  return resolveIndex(0);
}

async function fetchSvelteKitNodeData<T>(path: string): Promise<T> {
  const envelope = await fetchTesmpJson<SvelteKitDataEnvelope>(path);
  const dataNode = [...(envelope.nodes ?? [])]
    .reverse()
    .find((node) => node && node.type === 'data' && Array.isArray(node.data));

  if (!dataNode?.data) {
    throw new TesmpApiError(500, 'invalid_payload', 'Sayfa verisi çözümlenemedi.');
  }

  return decodeSvelteKitFlatData(dataNode.data) as T;
}

export async function fetchTesmpServerStatus(): Promise<TesmpServerStatus> {
  return fetchTesmpJson<TesmpServerStatus>('/api/v1/server-status');
}

export async function searchTesmpPlayers(
  query: string
): Promise<TesmpPlayerSearchResult[]> {
  const cleaned = normalizePlayerName(query);
  if (!cleaned) return [];

  const data = await fetchTesmpJson<{ players?: TesmpPlayerSearchResult[] }>(
    `/api/v1/players?q=${encodeURIComponent(cleaned)}`
  );
  return data.players ?? [];
}

export async function fetchTesmpPlayerProfile(
  rawName: string
): Promise<TesmpPlayerProfile> {
  const name = normalizePlayerName(rawName);
  if (!isValidPlayerName(name)) {
    throw new TesmpApiError(
      400,
      'invalid_name',
      'Geçersiz oyuncu adı. Minecraft kullanıcı adları 1-16 karakter olmalıdır.'
    );
  }

  const data = await fetchTesmpJson<{ profile?: TesmpPlayerProfile }>(
    `/api/v1/players/${encodeURIComponent(name)}`
  );

  if (!data.profile) {
    throw new TesmpApiError(404, 'not_found', 'Oyuncu profili bulunamadı.');
  }

  return data.profile;
}

export async function fetchTesmpHomeData(): Promise<TesmpHomeData> {
  const raw = await fetchSvelteKitNodeData<{
    discord?: { members?: number; online?: number } | null;
    purchases?: TesmpRecentPurchase[];
    now?: number;
  }>('/__data.json');

  return {
    discord:
      raw.discord &&
      typeof raw.discord.members === 'number' &&
      typeof raw.discord.online === 'number'
        ? { members: raw.discord.members, online: raw.discord.online }
        : null,
    purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
    now: typeof raw.now === 'number' ? raw.now : Date.now(),
  };
}

export async function fetchTesmpMarketItems(): Promise<TesmpMarketItem[]> {
  const raw = await fetchSvelteKitNodeData<{ market?: TesmpMarketItem[] }>(
    '/kesfet/__data.json'
  );
  return Array.isArray(raw.market) ? raw.market : [];
}

export async function fetchTesmpPosts(
  category: 'guncelleme' | 'blog',
  limit = 5
): Promise<TesmpPostSummary[]> {
  const safeLimit = Math.max(1, Math.min(limit, 15));
  const data = await fetchTesmpJson<{ posts?: TesmpPostSummary[] }>(
    `/api/v1/posts?category=${encodeURIComponent(category)}&limit=${safeLimit}`
  );
  return data.posts ?? [];
}

export async function fetchTesmpPost(slug: string): Promise<TesmpPostDetail> {
  const data = await fetchTesmpJson<{ post?: TesmpPostDetail }>(
    `/api/v1/posts/${encodeURIComponent(slug)}`
  );
  if (!data.post) {
    throw new TesmpApiError(404, 'not_found', 'Yazı bulunamadı.');
  }
  return data.post;
}

export async function fetchTesmpPage(slug: string): Promise<TesmpPage> {
  const data = await fetchTesmpJson<{ page?: TesmpPage }>(
    `/api/v1/pages/${encodeURIComponent(slug)}`
  );
  if (!data.page) {
    throw new TesmpApiError(404, 'not_found', 'Sayfa bulunamadı.');
  }
  return data.page;
}
