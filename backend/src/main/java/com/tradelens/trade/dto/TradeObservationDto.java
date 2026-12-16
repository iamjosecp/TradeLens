package com.tradelens.trade.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.math.BigDecimal;
import java.time.LocalDate;

@Schema(description = "A recorded trade observation for a reporting country, partner, and product.")
public record TradeObservationDto(
        @Schema(description = "Trade observation identifier.", example = "1")
        Long id,
        @Schema(description = "Identifier of the reporting country.", example = "PE")
        String reporterId,
        @Schema(description = "Identifier of the trading partner.", example = "CL")
        String partnerId,
        @Schema(description = "Product classification code, including any leading zeros.", example = "090111")
        String productId,
        @Schema(description = "Code of the dataset that supplied the observation.", example = "COMTRADE")
        String datasetCode,
        @Schema(description = "Reporting frequency code.", example = "A")
        String frequency,
        @Schema(description = "Direction of the trade flow.", example = "EXPORT")
        String flow,
        @Schema(description = "Code of the measured trade indicator.", example = "TRADE_VALUE")
        String indicator,
        @Schema(description = "Reporting period as stored in the observation.", example = "2025-01-01")
        LocalDate period,
        @Schema(description = "Reported value in the unit defined by the dataset and indicator.", example = "12500.75")
        BigDecimal value,
        @Schema(description = "Optional status flag supplied with the observation.")
        String flag
) {
}
