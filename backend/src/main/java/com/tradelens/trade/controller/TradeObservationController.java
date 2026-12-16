package com.tradelens.trade.controller;

import com.tradelens.trade.dto.TradeObservationDto;
import com.tradelens.trade.service.TradeObservationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/traders")
@RequiredArgsConstructor
@Tag(name = "Trade observations", description = "Read-only access to recorded trade observations.")
public class TradeObservationController {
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
}
