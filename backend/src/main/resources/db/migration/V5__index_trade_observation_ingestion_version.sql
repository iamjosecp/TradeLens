-- Supports the MAX(run_id) version lookup used to invalidate aggregate cache entries after ingestions.
CREATE INDEX idx_trade_observation_run_id
    ON tradelens.trade_observation (run_id);
