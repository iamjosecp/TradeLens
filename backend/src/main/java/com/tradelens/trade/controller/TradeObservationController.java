package com.tradelens.trade.controller;

import com.tradelens.trade.dto.TradeAggregateResponseDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationDto;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.service.TradeObservationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.NonNull;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PagedModel;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/traders")
@RequiredArgsConstructor
@Tag(name = "Trade observations", description = "Read-only access to recorded trade observations.")
public class TradeObservationController {
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "id", "id",
            "period", "period",
            "value", "value",
            "reporterId", "reporter.id",
            "partnerId", "partner.id",
            "productId", "product.id",
            "datasetCode", "datasetCode",
            "frequency", "frequency",
            "flow", "flow",
            "indicator", "indicator"
    );

    private final TradeObservationService tradeObservationService;

    @GetMapping
    @Operation(
            summary = "List trade observations",
            description = "Returns all observations when the reporting country name filter is omitted or blank.")
    @ApiResponse(
            responseCode = "200",
            description = "Trade observations, or an empty list when no observations match.",
            useReturnTypeSchema = true)
    public List<TradeObservationDto> findAll(
            @Parameter(
                    description = "Optional case-insensitive substring of the reporting country's name.",
                    example = "Peru")
            @RequestParam(name = "name", required = false) String name) {
        return tradeObservationService.findAll(name);
    }

    @GetMapping("/search")
    @Operation(
            summary = "Search trade observations",
            description = "Returns a bounded page of observations. Optional filters are combined with AND.")
    @ApiResponse(
            responseCode = "200",
            description = "The requested page of trade observations.",
            useReturnTypeSchema = true)
    @ApiResponse(responseCode = "400", description = "A filter, sort field, page, or page size is invalid.")
    public PagedModel<@NonNull TradeObservationDto> search(
            @ParameterObject @ModelAttribute TradeObservationFilter filter,
            @RequestParam(name = "page", defaultValue = "0") @Min(0) int page,
            @RequestParam(name = "size", defaultValue = "50") @Min(1) @Max(100) int size,
            @Parameter(description = "Sortable field and direction, for example period,desc.")
            @RequestParam(name = "sort", defaultValue = "period,desc") String sort) {
        validateRanges(filter);
        Pageable pageable = PageRequest.of(page, size, parseSort(sort));
        return new PagedModel<>(tradeObservationService.search(filter, pageable));
    }

    @GetMapping("/aggregates")
    @Operation(
            summary = "Aggregate trade observations",
            description = "Groups matching observations, keeping dataset, frequency, flow, and indicator separate.")
    @ApiResponse(responseCode = "200", description = "Grouped trade values.", useReturnTypeSchema = true)
    @ApiResponse(responseCode = "400", description = "The filters, grouping dimension, or limit is invalid.")
    public TradeAggregateResponseDto aggregate(
            @ParameterObject @ModelAttribute TradeObservationFilter filter,
            @Parameter(description = "Required dimension: REPORTER, PARTNER, PRODUCT, PERIOD, or RELATIONSHIP.")
            @RequestParam(name = "groupBy") TradeAggregationDimension groupBy,
            @RequestParam(name = "limit", defaultValue = "100") @Min(1) @Max(500) int limit) {
        validateRanges(filter);
        return tradeObservationService.aggregate(filter, groupBy, limit);
    }

    @GetMapping("/{id}")
    @Operation(
            summary = "Get a trade observation by ID",
            description = "Returns the observation identified by its numeric ID.")
    @ApiResponse(responseCode = "200", description = "Trade observation details.", useReturnTypeSchema = true)
    @ApiResponse(
            responseCode = "404",
            description = "No trade observation has the specified ID.",
            content = @Content(
                    mediaType = "application/problem+json",
                    schema = @Schema(implementation = ProblemDetail.class)))
    public TradeObservationDto findById(
            @Parameter(description = "Trade observation identifier.", example = "1")
            @PathVariable("id") Long id) {
        return tradeObservationService.findById(id);
    }

    private Sort parseSort(String value) {
        String[] parts = value.split(",", -1);
        if (parts.length != 2 || !SORT_FIELDS.containsKey(parts[0])) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported sort field or direction.");
        }

        Sort.Direction direction;
        try {
            direction = Sort.Direction.fromString(parts[1]);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported sort field or direction.");
        }
        return Sort.by(direction, SORT_FIELDS.get(parts[0]));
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
