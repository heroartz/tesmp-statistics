import {
  normalizePlayerName,
  type TesmpPlayerPlaces,
  type TesmpPlayerProfile,
} from './tesmp.js';

export function getTesmpMePlayerUrl(name: string): string {
  return `https://tesmp.me/@${encodeURIComponent(name)}`;
}

export type LeaderboardId =
  | 'money'
  | 'shard'
  | 'bounty'
  | 'teams'
  | 'team_money'
  | 'playtime_seconds'
  | 'kills'
  | 'deaths'
  | 'mobs_killed'
  | 'blocks_broken'
  | 'blocks_placed';

export interface TesmpMeBounty {
  uuid: string;
  name: string;
  amount: number; // minor units (/100 = $)
  count: number;
  since: number;
}

export interface TesmpMeLeaderEntry {
  name: string;
  uuid?: string;
  value: number;
  rank?: string | null;
  team?: string | null;
  page?: string;
  members?: number;
}

export interface TesmpMeTeamMember {
  uuid: string;
  name: string;
  joinedAt: number | null;
  kills: number;
  playtime: number;
}

export interface TesmpMeTeamResponse {
  name: string;
  standing: {
    members: number;
    kills: number;
    money: number; // minor units
    killPlace: number | null;
    moneyPlace: number | null;
  } | null;
  team: {
    name: string;
    owner: string | null;
    limit: number | null;
    createdAt: number | null;
    members: TesmpMeTeamMember[];
  } | null;
}

export interface TesmpMePlayerEnrichment {
  profile: {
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
    places?: Record<string, number>;
    ranked?: Record<string, number>;
  };
  team?: {
    name: string;
    members?: TesmpMeTeamMember[];
  } | null;
  places?: Record<string, number>;
  wealth?: {
    money?: [number, number]; // [minorUnits, rankPlace]
    shard?: [number, number]; // [shards, rankPlace]
  };
  bounty?: TesmpMeBounty | null;
  hunts?: unknown[];
}

export interface TesmpMeListing {
  id: string;
  sellerId: string;
  seller: string;
  item: string;
  key: string;
  amount: number;
  price: number; // minor units (total price for `amount`)
  createdAt: number;
  expiresAt: number;
}

export interface TesmpMeOrder {
  id: string;
  buyerId: string;
  buyer: string;
  item: string;
  key: string;
  amount: number;
  delivered: number;
  unitPrice: number; // minor units per 1 item
  createdAt: number;
  expiresAt: number;
}

export interface TesmpMeTrade {
  id: number;
  at: number;
  kind: 'auction' | 'order' | string;
  key: string;
  item: string;
  amount: number;
  money: number; // minor units
}

export interface TesmpMeMarketSnapshot {
  listings: TesmpMeListing[];
  orders: TesmpMeOrder[];
  trades: TesmpMeTrade[];
  onlinePlayers: number;
  fetchedAt: number;
}

export interface TesmpMeSummary {
  volume: Array<{
    kind: string;
    count: number;
    money: number; // minor units
  }>;
  popular: Array<{
    key: string;
    item: string;
    amount: number;
    money: number; // minor units
  }>;
}

export interface TesmpMeEconomyTotal {
  at: number;
  money: number; // minor units
  shard: number;
  holders: number;
  moved: number; // minor units
}

export interface TesmpMeItemInfo {
  id: string;
  nameTr: string;
  category: string;
  stackSize: number;
}

export class TesmpMeApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'TesmpMeApiError';
    this.status = status;
  }
}

const TESMP_ME_BASE = 'https://tesmp.me';
const REQUEST_TIMEOUT_MS = 10_000;

const MARKET_CACHE_TTL_MS = 30_000;
const CATALOG_CACHE_TTL_MS = 10 * 60_000;

let marketCache: { expiresAt: number; data: TesmpMeMarketSnapshot } | null = null;
let worthCache: { expiresAt: number; prices: Record<string, number> } | null = null;
let catalogCache: {
  expiresAt: number;
  byId: Map<string, TesmpMeItemInfo>;
  list: TesmpMeItemInfo[];
} | null = null;

async function fetchJson<T>(path: string, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${TESMP_ME_BASE}${path}`, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'tesmp-statistics-bot/1.0',
        Accept: 'application/json',
      },
    });

    const data = (await res.json().catch(() => null)) as
      | (T & { error?: string })
      | null;

    if (!res.ok) {
      throw new TesmpMeApiError(
        res.status,
        data?.error ?? `HTTP ${res.status} (${res.statusText})`
      );
    }
    if (data === null) {
      throw new TesmpMeApiError(res.status, 'Geçerli JSON yanıtı alınamadı.');
    }
    return data;
  } catch (error) {
    if (error instanceof TesmpMeApiError) throw error;
    throw new TesmpMeApiError(
      0,
      error instanceof Error ? error.message : 'tesmp.me sunucusuna ulaşılamadı.'
    );
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Formats minor-unit money (/100) cleanly in tr-TR format.
 */
export function formatMinorMoney(minorUnits: number): string {
  const dollars = minorUnits / 100;
  if (Math.abs(dollars) >= 1_000) {
    return `${Math.round(dollars).toLocaleString('tr-TR')}$`;
  }
  const hasFraction = Math.abs(dollars - Math.round(dollars)) > 0.001;
  return `${dollars.toLocaleString('tr-TR', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}$`;
}

/**
 * Formats large minor-unit money compactly (e.g. 166,7M$, 69,8M$, 1,07M$, 246,3K$).
 */
export function formatCompactMinorMoney(minorUnits: number): string {
  const dollars = minorUnits / 100;
  const abs = Math.abs(dollars);
  if (abs >= 1_000_000_000) {
    return `${(dollars / 1_000_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}B$`;
  }
  if (abs >= 1_000_000) {
    return `${(dollars / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })}M$`;
  }
  if (abs >= 10_000) {
    return `${(dollars / 1_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}K$`;
  }
  return formatMinorMoney(minorUnits);
}

export function normalizeSearchTr(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/_/g, ' ')
    .trim();
}

export function prettifyItemId(rawId: string): string {
  return rawId
    .replace(/\*$/, '')
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export async function fetchItemCatalog(): Promise<{
  byId: Map<string, TesmpMeItemInfo>;
  list: TesmpMeItemInfo[];
}> {
  const now = Date.now();
  if (catalogCache && catalogCache.expiresAt > now) {
    return { byId: catalogCache.byId, list: catalogCache.list };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const homeRes = await fetch(`${TESMP_ME_BASE}/`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'tesmp-statistics-bot/1.0' },
    });
    const html = await homeRes.text();
    const match = html.match(/\/_astro\/items\.[^"']+\.json/);
    if (!match) {
      return { byId: new Map(), list: [] };
    }

    const raw = await fetchJson<{
      items?: Array<{ id: string; n: string; c?: string; s?: number }>;
    }>(match[0]);

    const byId = new Map<string, TesmpMeItemInfo>();
    const list: TesmpMeItemInfo[] = [];

    for (const entry of raw.items ?? []) {
      const info: TesmpMeItemInfo = {
        id: entry.id,
        nameTr: entry.n || prettifyItemId(entry.id),
        category: entry.c ?? 'Diğer',
        stackSize: entry.s ?? 64,
      };
      byId.set(entry.id, info);
      list.push(info);
    }

    catalogCache = {
      expiresAt: now + CATALOG_CACHE_TTL_MS,
      byId,
      list,
    };
    return { byId, list };
  } catch {
    return { byId: catalogCache?.byId ?? new Map(), list: catalogCache?.list ?? [] };
  } finally {
    clearTimeout(timeout);
  }
}

export function resolveItemNameTr(
  byId: Map<string, TesmpMeItemInfo>,
  rawId: string
): string {
  const isEnchanted = rawId.endsWith('*');
  const withoutStar = isEnchanted ? rawId.slice(0, -1) : rawId;
  const colonIdx = withoutStar.indexOf(':');
  const baseId = colonIdx >= 0 ? withoutStar.slice(0, colonIdx) : withoutStar;
  const variant = colonIdx >= 0 ? withoutStar.slice(colonIdx + 1) : null;

  const found = byId.get(baseId);
  let base = found ? found.nameTr : prettifyItemId(baseId);
  if (variant) {
    base = `${base} (${prettifyItemId(variant)})`;
  }
  return isEnchanted ? `${base} (Büyülü)` : base;
}

export async function fetchTesmpMeWorth(): Promise<Record<string, number>> {
  const now = Date.now();
  if (worthCache && worthCache.expiresAt > now) {
    return worthCache.prices;
  }

  const data = await fetchJson<{ prices?: Record<string, number> }>('/api/worth');
  const prices = data.prices ?? {};
  worthCache = { expiresAt: now + CATALOG_CACHE_TTL_MS, prices };
  return prices;
}

export async function fetchTesmpMeMarket(): Promise<TesmpMeMarketSnapshot> {
  const now = Date.now();
  if (marketCache && marketCache.expiresAt > now) {
    return marketCache.data;
  }

  const data = await fetchJson<{
    patch?: {
      listings?: TesmpMeListing[];
      orders?: TesmpMeOrder[];
      trades?: TesmpMeTrade[];
    };
    status?: {
      server?: {
        online?: number;
      };
    };
  }>('/api/market', 15_000);

  const snapshot: TesmpMeMarketSnapshot = {
    listings: data.patch?.listings ?? [],
    orders: data.patch?.orders ?? [],
    trades: data.patch?.trades ?? [],
    onlinePlayers: data.status?.server?.online ?? 0,
    fetchedAt: now,
  };

  marketCache = {
    expiresAt: now + MARKET_CACHE_TTL_MS,
    data: snapshot,
  };
  return snapshot;
}

export async function fetchTesmpMeBounties(): Promise<TesmpMeBounty[]> {
  return fetchJson<TesmpMeBounty[]>('/api/bounties');
}

export async function fetchTesmpMeLeaderboard(
  board: LeaderboardId
): Promise<TesmpMeLeaderEntry[]> {
  return fetchJson<TesmpMeLeaderEntry[]>(
    `/api/leaders/${encodeURIComponent(board)}`
  );
}

export async function fetchTesmpMeTeam(
  name: string
): Promise<TesmpMeTeamResponse> {
  return fetchJson<TesmpMeTeamResponse>(
    `/api/teams/${encodeURIComponent(name.trim())}`
  );
}

export async function fetchTesmpMeSummary(): Promise<TesmpMeSummary> {
  return fetchJson<TesmpMeSummary>('/api/summary');
}

export async function fetchTesmpMeEconomy(): Promise<TesmpMeEconomyTotal[]> {
  const data = await fetchJson<{ totals?: TesmpMeEconomyTotal[] }>('/api/economy');
  return data.totals ?? [];
}

export async function fetchTesmpMePlayer(
  name: string
): Promise<TesmpMePlayerEnrichment | null> {
  const cleaned = normalizePlayerName(name);
  if (!cleaned) return null;
  try {
    return await fetchJson<TesmpMePlayerEnrichment>(
      `/api/players/${encodeURIComponent(cleaned)}`,
      6_000
    );
  } catch {
    return null;
  }
}

/**
 * Merges live tesmp.me wealth, bounty, global leaderboard places, team standing,
 * and live auction/order activity into a TesmpPlayerProfile.
 */
export function enrichProfileWithTesmpMe(
  profile: TesmpPlayerProfile,
  meData: TesmpMePlayerEnrichment | null,
  market?: TesmpMeMarketSnapshot | null,
  teamData?: TesmpMeTeamResponse | null
): TesmpPlayerProfile {
  const rawAny = profile as TesmpPlayerProfile & {
    places?: Record<string, number>;
    ranked?: Record<string, number>;
  };

  const enriched: TesmpPlayerProfile = {
    ...profile,
    places: {},
    ranked_totals: {},
  };

  const pickPositive = (...vals: Array<number | undefined>): number | undefined => {
    for (const v of vals) {
      if (typeof v === 'number' && v > 0) return v;
    }
    return undefined;
  };

  const rp = rawAny.places ?? {};
  const rr = rawAny.ranked ?? {};
  const gp = meData?.profile?.places ?? {};
  const mp = meData?.places ?? {};
  const gr = meData?.profile?.ranked ?? {};

  const places: TesmpPlayerPlaces = {
    playtime: pickPositive(gp['playtime'], rp['playtime'], mp['playtime_seconds']),
    kills: pickPositive(gp['kills'], rp['kills'], mp['kills']),
    deaths: pickPositive(gp['deaths'], rp['deaths'], mp['deaths']),
    kdr: pickPositive(gp['kdr'], rp['kdr'], mp['kdr']),
    blocks_broken: pickPositive(
      gp['blocks-broken'],
      rp['blocks-broken'],
      mp['blocks_broken']
    ),
    blocks_placed: pickPositive(
      gp['blocks-placed'],
      rp['blocks-placed'],
      mp['blocks_placed']
    ),
    mobs_killed: pickPositive(
      gp['mobs-killed'],
      rp['mobs-killed'],
      mp['mobs_killed']
    ),
    money: pickPositive(meData?.wealth?.money?.[1]),
    shard: pickPositive(meData?.wealth?.shard?.[1]),
    bounty: pickPositive(mp['bounty']),
  };

  const rankedTotals: Partial<Record<keyof TesmpPlayerPlaces, number>> = {
    playtime: pickPositive(gr['playtime'], rr['playtime']),
    kills: pickPositive(gr['kills'], rr['kills']),
    deaths: pickPositive(gr['deaths'], rr['deaths']),
    kdr: pickPositive(gr['kdr'], rr['kdr']),
    blocks_broken: pickPositive(gr['blocks-broken'], rr['blocks-broken']),
    blocks_placed: pickPositive(gr['blocks-placed'], rr['blocks-placed']),
    mobs_killed: pickPositive(gr['mobs-killed'], rr['mobs-killed']),
  };

  enriched.places = places;
  enriched.ranked_totals = rankedTotals;

  if (meData) {
    if (
      enriched.money_minor == null &&
      typeof meData.wealth?.money?.[0] === 'number'
    ) {
      enriched.money_minor = meData.wealth.money[0];
    }
    if (
      enriched.shards == null &&
      typeof meData.wealth?.shard?.[0] === 'number'
    ) {
      enriched.shards = meData.wealth.shard[0];
    }
    if (typeof meData.bounty?.amount === 'number' && meData.bounty.amount > 0) {
      enriched.bounty_minor = meData.bounty.amount;
      enriched.bounty_count = meData.bounty.count;
    }
    if (Array.isArray(meData.hunts)) {
      enriched.hunts_count = meData.hunts.length;
    }
    if (meData.team?.members && meData.team.members.length > 0) {
      enriched.team_member_count = meData.team.members.length;
    }
  }

  if (teamData) {
    if (teamData.standing) {
      enriched.team_kill_place = teamData.standing.killPlace;
      enriched.team_money_place = teamData.standing.moneyPlace;
      enriched.team_money_minor = teamData.standing.money;
      if (!enriched.team_member_count && teamData.standing.members > 0) {
        enriched.team_member_count = teamData.standing.members;
      }
    }
  }

  if (market) {
    const lower = enriched.name.toLowerCase();
    const myListings = market.listings.filter(
      (l) => l.seller.toLowerCase() === lower
    );
    const myOrders = market.orders.filter(
      (o) => o.buyer.toLowerCase() === lower
    );
    enriched.active_listings_count = myListings.length;
    enriched.active_listings_value_minor = myListings.reduce(
      (acc, l) => acc + l.price,
      0
    );
    enriched.active_orders_count = myOrders.length;
  }

  return enriched;
}

export async function searchTesmpMeItems(
  query: string,
  limit = 25
): Promise<TesmpMeItemInfo[]> {
  const { list } = await fetchItemCatalog();
  const q = normalizeSearchTr(query);
  if (!q) return list.slice(0, limit);

  const starts: TesmpMeItemInfo[] = [];
  const contains: TesmpMeItemInfo[] = [];

  for (const item of list) {
    const trNorm = normalizeSearchTr(item.nameTr);
    const idNorm = normalizeSearchTr(item.id);
    if (trNorm.startsWith(q) || idNorm.startsWith(q)) {
      starts.push(item);
    } else if (trNorm.includes(q) || idNorm.includes(q)) {
      contains.push(item);
    }
    if (starts.length >= limit) break;
  }

  return [...starts, ...contains].slice(0, limit);
}
