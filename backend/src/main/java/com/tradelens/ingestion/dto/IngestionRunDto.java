package com.tradelens.ingestion.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.OffsetDateTime;
import java.util.List;

@Schema(description = "Recorded status, timestamps, processing metrics, and quarantined row reasons for an ETL run.")
public record IngestionRunDto(
        @Schema(description = "Ingestion run identifier.", example = "1")
        Long id,
        @Schema(description = "Source system for the ingestion run.", example = "EUROSTAT")
        String source,
        @Schema(description = "Dataset code recorded when the run was registered.")
        String datasetCode,
        @Schema(description = "Source structure version, when recorded.")
        String structureVersion,
        @Schema(description = "Last update timestamp reported by the source, when available.")
        OffsetDateTime sourceUpdatedAt,
        @Schema(description = "Timestamp when the data was retrieved, when available.")
        OffsetDateTime retrievedAt,
        @Schema(description = "Current execution status recorded for the run.")
        String status,
        @Schema(description = "Number of observations inserted by the run.", example = "0")
        Integer recordsInserted,
        @Schema(description = "Number of observations updated by the run.", example = "0")
        Integer recordsUpdated,
        @Schema(description = "Number of rows recorded in quarantine for the run.", example = "2")
        Integer recordsQuarantined,
        @Schema(description = "Available processing or quarantine error reasons.", example = "[\"Missing country reference.\"]")
        List<String> errors
) {
}
