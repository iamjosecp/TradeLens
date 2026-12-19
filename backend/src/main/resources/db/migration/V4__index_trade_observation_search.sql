-- Support the filters used by paged searches and grouped trade queries.
CREATE INDEX idx_trade_observation_period
    ON tradelens.trade_observation (period DESC);

CREATE INDEX idx_trade_observation_reporter_period
    ON tradelens.trade_observation (reporter_id, period DESC);

CREATE INDEX idx_trade_observation_partner_period
    ON tradelens.trade_observation (partner_id, period DESC);

CREATE INDEX idx_trade_observation_product_period
    ON tradelens.trade_observation (product_id, period DESC);

CREATE INDEX idx_trade_observation_series_period
    ON tradelens.trade_observation (frequency, flow, indicator, period DESC);
