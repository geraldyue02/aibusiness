/**
 * In-memory stats tracker for the LoopThink proxy.
 * Tracks compression ratios, iteration counts, token savings.
 */

export interface StatsSnapshot {
  totalRequests: number;
  totalIterations: number;
  totalTokensOriginal: number;
  totalTokensCompressed: number;
  totalTokensSaved: number;
  avgCompressionRatio: number;
  avgIterationsPerRequest: number;
  successfulRequests: number;
  failedRequests: number;
  uptime: number;
  startedAt: string;
}

class StatsTracker {
  private totalRequests = 0;
  private totalIterations = 0;
  private totalTokensOriginal = 0;
  private totalTokensCompressed = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private readonly startedAt = new Date();

  recordRequest(originalTokens: number, compressedTokens: number, iterations: number, success: boolean): void {
    this.totalRequests++;
    this.totalIterations += iterations;
    this.totalTokensOriginal += originalTokens;
    this.totalTokensCompressed += compressedTokens;
    if (success) {
      this.successfulRequests++;
    } else {
      this.failedRequests++;
    }
  }

  get totalTokensSaved(): number {
    return this.totalTokensOriginal - this.totalTokensCompressed;
  }

  get avgCompressionRatio(): number {
    if (this.totalTokensOriginal === 0) return 0;
    return (1 - this.totalTokensCompressed / this.totalTokensOriginal) * 100;
  }

  get avgIterationsPerRequest(): number {
    if (this.totalRequests === 0) return 0;
    return this.totalIterations / this.totalRequests;
  }

  reset(): void {
    this.totalRequests = 0;
    this.totalIterations = 0;
    this.totalTokensOriginal = 0;
    this.totalTokensCompressed = 0;
    this.successfulRequests = 0;
    this.failedRequests = 0;
  }

  snapshot(): StatsSnapshot {
    return {
      totalRequests: this.totalRequests,
      totalIterations: this.totalIterations,
      totalTokensOriginal: this.totalTokensOriginal,
      totalTokensCompressed: this.totalTokensCompressed,
      totalTokensSaved: this.totalTokensSaved,
      avgCompressionRatio: Math.round(this.avgCompressionRatio * 100) / 100,
      avgIterationsPerRequest: Math.round(this.avgIterationsPerRequest * 100) / 100,
      successfulRequests: this.successfulRequests,
      failedRequests: this.failedRequests,
      uptime: Math.floor((Date.now() - this.startedAt.getTime()) / 1000),
      startedAt: this.startedAt.toISOString(),
    };
  }
}

export const stats = new StatsTracker();
