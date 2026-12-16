package com.tradelens.ingestion.controller;

import com.tradelens.ingestion.dto.IngestionRunDto;
import com.tradelens.ingestion.service.IngestionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import org.springframework.validation.annotation.Validated;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PagedModel;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Validated
@RequestMapping("/api/v1/ingestions")
@RequiredArgsConstructor
@Tag(name = "Ingestion", description = "Read-only ETL execution history and processing metrics.")
public class IngestionController {
    private final IngestionService ingestionService;

    @GetMapping
    @Operation(summary = "List ingestion runs", description = "Returns a page of runs ordered by descending identifier.")
    @ApiResponse(responseCode = "200", description = "Page of ingestion runs.", useReturnTypeSchema = true)
    @ApiResponse(responseCode = "400", description = "The page index or size is invalid.")
    @ApiResponse(responseCode = "403", description = "The application access policy denies this request.")
    public PagedModel<IngestionRunDto> findAll(
            @Parameter(description = "Zero-based page index.", example = "0")
            @RequestParam(name = "page", defaultValue = "0") @Min(0) int page,
            @Parameter(description = "Number of runs per page, from 1 to 100.", example = "20")
            @RequestParam(name = "size", defaultValue = "20") @Min(1) @Max(100) int size) {
        PageRequest request = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id"));
        return new PagedModel<>(ingestionService.findAll(request));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get an ingestion run", description = "Returns the recorded metadata and counters for a run.")
    @ApiResponse(responseCode = "200", description = "Ingestion run details.", useReturnTypeSchema = true)
    @ApiResponse(responseCode = "400", description = "The ingestion run identifier is invalid.")
    @ApiResponse(responseCode = "403", description = "The application access policy denies this request.")
    @ApiResponse(
            responseCode = "404",
            description = "No ingestion run has the specified identifier.",
            content = @Content(
                    mediaType = "application/problem+json",
                    schema = @Schema(implementation = ProblemDetail.class)))
    public IngestionRunDto findById(
            @Parameter(description = "Ingestion run identifier.", example = "1")
            @PathVariable("id") @Positive Long id) {
        return ingestionService.findById(id);
    }
}
