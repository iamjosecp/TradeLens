package com.tradelens.ingestion.entity;

import java.time.OffsetDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "ingestion_run", schema = "tradelens")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IngestionRun {

    @Id
    @Column(name = "id", nullable = false)
    private Long id;

    @Column(name = "source", length = 20)
    private String source;

    @Column(name = "dataset_code", length = 20)
    private String datasetCode;

    @Column(name = "structure_version", length = 20)
    private String structureVersion;

    @Column(name = "source_url", columnDefinition = "TEXT")
    private String sourceUrl;

    @Column(name = "query_hash", length = 64)
    private String queryHash;

    @Column(name = "checksum", length = 64)
    private String checksum;

    @Column(name = "source_updated_at", columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime sourceUpdatedAt;

    @Column(name = "retrieved_at", columnDefinition = "TIMESTAMPTZ")
    private OffsetDateTime retrievedAt;

    @Column(name = "status", length = 20)
    private String status;

    @Column(name = "records_inserted")
    private Integer recordsInserted;

    @Column(name = "records_updated")
    private Integer recordsUpdated;
}
