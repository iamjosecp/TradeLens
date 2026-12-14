package com.tradelens.ingestion.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "quarantine", schema = "tradelens")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Quarantine {

    @Id
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "run_id", referencedColumnName = "id")
    private IngestionRun run;

    @Column(name = "reason", columnDefinition = "TEXT")
    private String reason;

    @Column(name = "raw_ref", columnDefinition = "TEXT")
    private String rawRef;
}
