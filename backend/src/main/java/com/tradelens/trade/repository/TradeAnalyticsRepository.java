package com.tradelens.trade.repository;

import com.tradelens.trade.dto.TradeAggregateDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationFilter;

import java.util.List;

public interface TradeAnalyticsRepository {
    List<TradeAggregateDto> aggregate(
            TradeObservationFilter filter,
            TradeAggregationDimension dimension,
            int limit);
}
