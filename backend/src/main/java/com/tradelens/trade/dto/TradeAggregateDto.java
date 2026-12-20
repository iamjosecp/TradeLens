package com.tradelens.trade.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;

@Schema(description = "A sum of compatible trade observations grouped by one requested dimension.")
public record TradeAggregateDto(
        @Schema(description = "Dimension used to group this row.", example = "PARTNER")
        TradeAggregationDimension groupBy,
        @Schema(description = "Dataset source; remains separate to prevent mixing sources.", example = "EUROSTAT")
        String datasetCode,
        @Schema(description = "Reporting frequency; remains separate to prevent mixing annual and monthly data.", example = "M")
        String frequency,
        @Schema(description = "Trade direction; remains separate to prevent mixing imports and exports.", example = "EXPORT")
        String flow,
        @Schema(description = "Indicator code; remains separate to prevent mixing units.", example = "VALUE_IN_EUROS")
        String indicator,
        @Schema(description = "Reporting country when grouped by reporter or relationship.", example = "PE")
        String reporterId,
        @Schema(description = "Partner country when grouped by partner or relationship.", example = "CL")
        String partnerId,
        @Schema(description = "Product code when grouped by product.", example = "090111")
        String productId,
        @Schema(description = "Observation period when grouped by period.", example = "2025-01-01")
        LocalDate period,
        @Schema(description = "Sum of the values within this compatible group.", example = "12500.75")
        BigDecimal value,
        @Schema(description = "Number of source observations in this group.", example = "12")
        long observationCount
) {
}
