package com.tradelens.trade.controller;

import com.tradelens.trade.dto.TradeAggregateResponseDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.service.TradeAnalyticsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/traders/aggregates")
@RequiredArgsConstructor
@Tag(name = "Trade analytics", description = "Bounded server-side aggregations of compatible trade observations.")
public class TradeAnalyticsController {
    private final TradeAnalyticsService tradeAnalyticsService;

    @GetMapping
    @Operation(
            summary = "Aggregate trade observations",
            description = "Groups by one dimension. Dataset, frequency, flow, and indicator remain separate in the response.")
    @ApiResponse(
            responseCode = "200",
            description = "Grouped trade values, limited to the requested maximum.",
            useReturnTypeSchema = true)
    @ApiResponse(responseCode = "400", description = "The filters, grouping dimension, or limit is invalid.")
    public TradeAggregateResponseDto aggregate(
            @ParameterObject @ModelAttribute TradeObservationFilter filter,
            @Parameter(
                    description = "Required dimension: REPORTER, PARTNER, PRODUCT, PERIOD, or RELATIONSHIP.",
                    schema = @Schema(implementation = TradeAggregationDimension.class))
            @RequestParam(name = "groupBy") TradeAggregationDimension groupBy,
            @RequestParam(name = "limit", defaultValue = "100") @Min(1) @Max(500) int limit) {
        validateRanges(filter);
        return tradeAnalyticsService.aggregate(filter, groupBy, limit);
    }

    private void validateRanges(TradeObservationFilter filter) {
        if (filter.hasInvalidDateRange()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The from date must not be after the to date.");
        }
        if (filter.hasInvalidValueRange()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The minimum value must not exceed the maximum value.");
        }
    }
}
