package com.tradelens.trade.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Optional filters supported by the paged trade observation search endpoint. */
public record TradeObservationFilter(
        String reporterId,
        String reporterName,
        String partnerId,
        String productId,
        String datasetCode,
        String frequency,
        String flow,
        String indicator,
        LocalDate from,
        LocalDate to,
        BigDecimal minValue,
        BigDecimal maxValue
) {
    public TradeObservationFilter {
        reporterId = clean(reporterId);
        reporterName = clean(reporterName);
        partnerId = clean(partnerId);
        productId = clean(productId);
        datasetCode = clean(datasetCode);
        frequency = clean(frequency);
        flow = clean(flow);
        indicator = clean(indicator);
    }

    public boolean hasInvalidDateRange() {
        return from != null && to != null && from.isAfter(to);
    }

    public boolean hasInvalidValueRange() {
        return minValue != null && maxValue != null && minValue.compareTo(maxValue) > 0;
    }

    private static String clean(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
