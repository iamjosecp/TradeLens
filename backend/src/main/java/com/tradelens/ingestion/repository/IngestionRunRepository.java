package com.tradelens.ingestion.repository;

import com.tradelens.ingestion.entity.IngestionRun;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.repository.Repository;

import java.util.Optional;

public interface IngestionRunRepository extends Repository<IngestionRun, Long> {
    Optional<IngestionRun> findById(Long id);

    Page<IngestionRun> findAll(Pageable pageable);
}
