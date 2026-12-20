package com.tradelens.trade.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

@Schema(description = "Bounded trade aggregation results and an explicit truncation indicator.")
public record TradeAggregateResponseDto(
        @Schema(description = "Aggregated rows returned by the query.")
        List<TradeAggregateDto> content,
        @Schema(description = "True when additional groups exist beyond the requested limit.")
        boolean truncated,
        @Schema(description = "Maximum number of grouped rows returned.", example = "100")
        int limit
) {
}
