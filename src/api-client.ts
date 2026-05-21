/**
 * Typed client for alvara-latest-api.
 * All reads go through the public API. No direct DB access.
 */

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const WALLET_RE = /^0x[a-fA-F0-9]{40}$/;
const OBJECT_ID_RE = /^[a-f0-9]{24}$/;

function assertWallet(address: string): void {
  if (!WALLET_RE.test(address)) {
    throw new Error(`Invalid wallet address: ${address}`);
  }
}

function assertObjectId(id: string): void {
  if (!OBJECT_ID_RE.test(id)) {
    throw new Error(`Invalid ID: ${id}`);
  }
}

// ---------------------------------------------------------------------------
// Response types
// ---------------------------------------------------------------------------

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  redirectTo?: string;
}

export interface Paginated<T> {
  docs: T[];
  total: number;
  pages: number;
  limit: number;
  page: number;
}

export interface BasketSummary {
  _id: string;
  name: string;
  tvl: { usd: number };
  price: { usd: number };
  "24hourPriceChange": number;
  "7DaysPriceChange": number;
  "24hourVolume": number;
  pair: string;
  uri: string;
  isRipState: string;
  metadata: Record<string, unknown>;
}

export interface BasketDetail extends BasketSummary {
  symbol: string;
  address: string;
  creator: string;
  status: string;
  hasSomeTokenDelisted: boolean;
  ytdPerformance: number;
  all_time_performance: number;
  bts_tokens: BasketToken[];
  bts_tokens_initialized: BasketToken[];
}

export interface BasketToken {
  _id: string;
  name: string;
  symbol: string;
  token_address: string;
  weight: string; // basis points as string
  coingecko_id: string;
  token_uri: string;
}

export interface BreakdownChart {
  "24HoursPerformance": number | undefined;
  allTimePerformance: number | undefined;
  contributors: number;
  ytdPerformance: number;
}

export interface Token {
  _id: string;
  name: string;
  symbol: string;
  address: string;
  coingecko_id: string;
  current_price: number;
  currentLiquidityInDollars: number;
}

export interface Activity {
  _id: string;
  address: string;
  tx_hash: string;
  type: string;
  tx_time: string;
  amount: string;
  amount_in_usd: string;
  bts: string;
}

export interface AuthTokens {
  token: string;
  refreshToken: string;
}

export interface Nonce {
  nonce: string;
  expiresAt: string;
}

export interface OhlcvCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OhlcvResponse {
  bsktId: string;
  interval: string;
  candles: OhlcvCandle[];
}

export interface ContributeRequest {
  basketId: string;
  ethAmount: string;
  slippages: number[];
}

export interface RedeemRequest {
  basketId: string;
  lpTokenAmount: string;
  slippages: number[];
}

export interface TxDataResponse {
  tokenAddresses: string[];
  tokenWeights: number[];
  slippages: number[];
  swapData: string[];
  protocolsByToken: string[][];
  signature: string;
  deadline: number;
  deadlineFormatted: string;
  ethAmount?: string;
  lpTokenAmount?: string;
}

export interface FeeConfig {
  onRampFeePercentage: number;
  offRampFeePercentage: number;
  btsCreationFeePercentage: number;
  minimumAlvaPercentage: number;
  additionalPlatformFeeRate: number;
  btsCreationAmount: number;
  feeCollectorAddress: string;
  initialContributionExempt: boolean;
  allowTokenWithdrawal: boolean;
}

export interface PortfolioEntry {
  _id: string;
  bts: Record<string, unknown>;
  status: string;
  type: string;
  amount: string;
}

export interface RebalanceRequest {
  basketId: string;
  mode?: 0 | 1 | 2;
  isEmergency?: 0 | 1 | 2;
  slippages?: number[];
  tokenAddresses?: string[];
  tokenWeights?: number[];
  isWethToToken?: boolean;
  useSwapData?: boolean;
}

export interface RebalanceResponse {
  tokenAddresses: string[];
  tokenWeights: number[];
  swapData: string[];
  signature: string;
  deadline: number;
  deadlineFormatted: string;
  mode: number;
  swapType: "tokenToWeth" | "wethToToken";
  amountIn?: string[];
  protocolsByToken?: string[][];
  wethReceived?: { wei: string; eth: number };
  wethUsed?: { wei: string; eth: number };
  dstAmounts?: string[];
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------


function formatApiErrorBody(body: string): string {
  if (!body) return "(empty body)";
  try {
    const parsed = JSON.parse(body) as ApiResponse<unknown>;
    if (!parsed.success) {
      return formatApiFailure(parsed);
    }
    if (parsed.error || parsed.message) {
      return parsed.error ?? parsed.message ?? body;
    }
  } catch {
    /* not JSON */
  }
  return body;
}

function formatApiFailure(json: ApiResponse<unknown>): string {
  const detail = json.error ?? json.message ?? "unknown error";
  return json.redirectTo ? `${detail} (see ${json.redirectTo})` : detail;
}

const DEFAULT_TIMEOUT_MS = 30_000;

export class AlvaraApiClient {
  private baseUrl: string;
  private jwt: string | null = null;
  private timeoutMs: number;

  constructor(baseUrl: string, timeoutMs = DEFAULT_TIMEOUT_MS) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.timeoutMs = timeoutMs;
  }

  setJwt(token: string) {
    this.jwt = token;
  }

  private async request<T>(
    path: string,
    opts: RequestInit = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(opts.headers as Record<string, string> ?? {}),
    };
    if (this.jwt) {
      headers["Authorization"] = `Bearer ${this.jwt}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...opts,
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const bodyText = await res.text().catch(() => "");

    if (!res.ok) {
      throw new Error(
        `API ${res.status} ${res.statusText}: ${formatApiErrorBody(bodyText)}`,
      );
    }

    let json: ApiResponse<T>;
    try {
      json = JSON.parse(bodyText) as ApiResponse<T>;
    } catch {
      throw new Error(`API returned non-JSON response`);
    }

    if (!json.success) {
      const detail = formatApiFailure(json);
      throw new Error(`API error: ${detail}`);
    }
    if (json.data === undefined) {
      throw new Error("API error: success=true but no data field");
    }
    return json.data;
  }

  // -- Auth ----------------------------------------------------------------

  async getNonce(walletAddress: string): Promise<Nonce> {
    assertWallet(walletAddress);
    return this.request(`/api/auth/nonce/${walletAddress}`);
  }

  async verify(walletAddress: string, signature: string): Promise<AuthTokens> {
    assertWallet(walletAddress);
    return this.request("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ walletAddress, signature }),
    });
  }

  // -- Baskets -------------------------------------------------------------

  async listBaskets(params: {
    query?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: string;
    tab?: string;
  } = {}): Promise<Paginated<BasketSummary>> {
    const qs = new URLSearchParams();
    if (params.query) qs.set("query", params.query);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.sortBy) qs.set("sortBy", params.sortBy);
    if (params.sortOrder) qs.set("sortOrder", params.sortOrder === "asc" ? "1" : "-1");
    if (params.tab) qs.set("tab", params.tab);
    return this.request(`/bts/?${qs}`);
  }

  async getBasket(id: string): Promise<BasketDetail> {
    assertObjectId(id);
    return this.request(`/bts/${id}`);
  }

  async getBreakdown(id: string): Promise<BreakdownChart> {
    assertObjectId(id);
    return this.request(`/bts/break-down-chart?id=${id}`);
  }

  async getTvlPrice(btsId?: string): Promise<{ totalTvlPrice: number }> {
    if (btsId) assertObjectId(btsId);
    const qs = btsId ? `?bts=${btsId}` : "";
    return this.request(`/bts/tvl-price${qs}`);
  }

  async getTokenList(): Promise<Token[]> {
    return this.request("/bts/token/list");
  }

  async getTrending(params: {
    page?: number;
    limit?: number;
  } = {}): Promise<BasketSummary[]> {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    return this.request(`/bts/trending?${qs}`);
  }

  async getManager(address: string): Promise<Record<string, unknown>> {
    assertWallet(address);
    return this.request(`/bts/manager?address=${address}`);
  }

  // -- Activity ------------------------------------------------------------

  async getActivity(params: {
    id: string;
    page?: number;
    limit?: number;
  }): Promise<{ activity: Paginated<Activity> }> {
    assertObjectId(params.id);
    const qs = new URLSearchParams({ id: params.id });
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    return this.request(`/activity?${qs}`);
  }

  // -- OHLCV ---------------------------------------------------------------

  async getOhlcv(params: {
    id: string;
    interval: "1h" | "4h" | "1d" | "1w";
    from?: number;
    to?: number;
    limit?: number;
  }): Promise<OhlcvResponse> {
    assertObjectId(params.id);
    const qs = new URLSearchParams({
      id: params.id,
      interval: params.interval,
    });
    if (params.from) qs.set("from", String(params.from));
    if (params.to) qs.set("to", String(params.to));
    if (params.limit) qs.set("limit", String(params.limit));
    return this.request(`/bts/ohlcv?${qs}`);
  }

  // -- Portfolio -----------------------------------------------------------

  async getPortfolio(params: {
    address: string;
    type: "open" | "closed" | "created" | "contributed";
    page?: number;
    limit?: number;
  }): Promise<Paginated<PortfolioEntry>> {
    assertWallet(params.address);
    const endpoint = params.type === "open" ? "open-bts"
      : params.type === "closed" ? "close-bts"
      : params.type === "created" ? "created-bts"
      : "contributed-bts";
    const qs = new URLSearchParams({ address: params.address });
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    return this.request(`/portfolio/${endpoint}?${qs}`);
  }

  // -- Fees ----------------------------------------------------------------

  async getFeeConfig(): Promise<FeeConfig> {
    return this.request("/api/fee-config");
  }

  // -- Contribute & Redeem -------------------------------------------------

  async contributeBasket(body: ContributeRequest): Promise<TxDataResponse> {
    assertObjectId(body.basketId);
    return this.request("/api/process-event/contribute-bskt", {
      method: "POST",
      body: JSON.stringify({
        basketId: body.basketId,
        ethAmount: body.ethAmount,
        slippages: body.slippages,
      }),
    });
  }

  async redeemBasket(body: RedeemRequest): Promise<TxDataResponse> {
    assertObjectId(body.basketId);
    return this.request("/api/process-event/redeem-bskt", {
      method: "POST",
      body: JSON.stringify({
        basketId: body.basketId,
        lpTokenAmount: body.lpTokenAmount,
        slippages: body.slippages,
      }),
    });
  }

  // -- Rebalance -----------------------------------------------------------

  async rebalanceBasket(body: RebalanceRequest): Promise<RebalanceResponse> {
    assertObjectId(body.basketId);
    return this.request("/api/process-event/rebalance-bskt", {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  // -- Whitelist -----------------------------------------------------------

  async updateWhitelist(
    basketId: string,
    payload: { whitelistEnabled?: boolean; whitelistedWallets?: string[] },
  ): Promise<unknown> {
    assertObjectId(basketId);
    return this.request(`/bts/${basketId}/whitelist`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  }
}
