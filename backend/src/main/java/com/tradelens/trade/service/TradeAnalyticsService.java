package com.tradelens.trade.service;

import com.tradelens.trade.dto.TradeAggregateDto;
import com.tradelens.trade.dto.TradeAggregateResponseDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.repository.TradeObservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TradeAnalyticsService {
    private final TradeObservationRepository tradeObservationRepository;
    private final TradeAnalyticsCache cache;

    public TradeAggregateResponseDto aggregate(
            TradeObservationFilter filter,
            TradeAggregationDimension dimension,
            int limit) {
        TradeAnalyticsCache.Key cacheKey = new TradeAnalyticsCache.Key(
                filter,
                dimension,
                limit,
                tradeObservationRepository.findDataVersion());
        return cache.get(cacheKey).orElseGet(() -> {
            List<TradeAggregateDto> values = tradeObservationRepository.aggregate(filter, dimension, limit + 1);
            boolean truncated = values.size() > limit;
            List<TradeAggregateDto> content = truncated ? values.subList(0, limit) : values;
            TradeAggregateResponseDto response = new TradeAggregateResponseDto(List.copyOf(content), truncated, limit);
            cache.put(cacheKey, response);
            return response;
        });
    }
}
