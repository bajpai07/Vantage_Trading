import { Controller, Get, Inject, Module, Query, Req, UseGuards } from '@nestjs/common';
import type {
  LedgerBalancesResponse,
  ListActivityResponse,
  ListJournalResponse,
  ReconciliationResponse,
  ListExecutionsResponse,
  OpenLotsResponse,
  PortfolioHistoryResponse,
  PortfolioResponse,
} from '@vantage/contracts';
import {
  ListActivityQuery,
  ListJournalQuery,
  ListExecutionsQuery,
  PortfolioHistoryQuery,
} from '@vantage/contracts';
import { AppError, unauthenticated } from '../../common/errors.js';
import type { AppRequest } from '../../common/http.js';
import { ZodValidationPipe } from '../../common/zod.pipe.js';
import { CLOCK } from '../../tokens.js';
import type { Clock } from '../../tokens.js';
import { RateLimiter } from '../auth/rate-limiter.js';
import { SessionGuard, SessionModule } from '../auth/session.guard.js';
import { LedgerViewService } from './ledger-view.service.js';
import { MarketDataModule } from '../market-data/market-data.module.js';
import { HistoryService } from './history.service.js';
import { PortfolioService } from './portfolio.service.js';
import { SnapshotScheduler, SnapshotService } from './snapshot.service.js';

/** The account is always the session user's own MAIN account: there is no account id in any request. */
const userOf = (req: AppRequest): string => {
  if (req.auth === undefined) throw unauthenticated();
  return req.auth.userId;
};

@Controller('v1/portfolio')
@UseGuards(SessionGuard)
export class PortfolioController {
  constructor(@Inject(PortfolioService) private readonly portfolio: PortfolioService) {}

  /** Cash, positions valued at their marks (bid) with freshness labels, P&L and equity. Read-only. */
  @Get()
  async get(@Req() req: AppRequest): Promise<PortfolioResponse> {
    return this.portfolio.portfolio(userOf(req));
  }

  /** The open FIFO lots with their remaining cost and value (D-132). Read-only. */
  @Get('lots')
  async lots(@Req() req: AppRequest): Promise<OpenLotsResponse> {
    return this.portfolio.lots(userOf(req));
  }

  /** Daily equity snapshots, oldest first, at most 366 rows. */
  @Get('history')
  async history(
    @Query(new ZodValidationPipe(PortfolioHistoryQuery)) query: PortfolioHistoryQuery,
    @Req() req: AppRequest,
  ): Promise<PortfolioHistoryResponse> {
    return this.portfolio.history(userOf(req), query);
  }
}

@Controller('v1')
@UseGuards(SessionGuard)
export class HistoryController {
  constructor(@Inject(HistoryService) private readonly history: HistoryService) {}

  @Get('executions')
  async executions(
    @Query(new ZodValidationPipe(ListExecutionsQuery)) query: ListExecutionsQuery,
    @Req() req: AppRequest,
  ): Promise<ListExecutionsResponse> {
    return this.history.executions(userOf(req), query);
  }

  @Get('ledger/activity')
  async activity(
    @Query(new ZodValidationPipe(ListActivityQuery)) query: ListActivityQuery,
    @Req() req: AppRequest,
  ): Promise<ListActivityResponse> {
    return this.history.activity(userOf(req), query);
  }
}

/** Reconciliation reads every row of the account, so each user may run it this often. */
export const RECONCILE_PER_MINUTE = 10;
const RECONCILE_LIMITER = Symbol('RECONCILE_LIMITER');

/** The ledger screen (D-126). GET only. */
@Controller('v1/ledger')
@UseGuards(SessionGuard)
export class LedgerViewController {
  constructor(
    @Inject(LedgerViewService) private readonly ledger: LedgerViewService,
    @Inject(RECONCILE_LIMITER) private readonly limiter: RateLimiter,
  ) {}

  @Get('journal')
  async journal(
    @Query(new ZodValidationPipe(ListJournalQuery)) query: ListJournalQuery,
    @Req() req: AppRequest,
  ): Promise<ListJournalResponse> {
    return this.ledger.journal(userOf(req), query);
  }

  @Get('balances')
  async balances(@Req() req: AppRequest): Promise<LedgerBalancesResponse> {
    return this.ledger.balances(userOf(req));
  }

  @Get('reconciliation')
  async reconciliation(@Req() req: AppRequest): Promise<ReconciliationResponse> {
    const userId = userOf(req);
    if (!this.limiter.tryConsume(userId))
      throw new AppError(429, 'RATE_LIMITED', 'Too many checks. Try again shortly.', {
        'Retry-After': String(this.limiter.retryAfterSeconds(userId)),
      });
    return this.ledger.reconciliation(userId);
  }
}

@Module({
  imports: [SessionModule, MarketDataModule],
  controllers: [PortfolioController, HistoryController, LedgerViewController],
  providers: [
    PortfolioService,
    HistoryService,
    SnapshotService,
    SnapshotScheduler,
    LedgerViewService,
    {
      provide: RECONCILE_LIMITER,
      inject: [CLOCK],
      useFactory: (clock: Clock) =>
        new RateLimiter({
          limit: RECONCILE_PER_MINUTE,
          windowMs: 60_000,
          now: () => clock.now().getTime(),
        }),
    },
  ],
  exports: [PortfolioService, SnapshotService],
})
export class PortfolioModule {}
