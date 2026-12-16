package com.tradelens.ingestion.service;

import com.tradelens.ingestion.dto.IngestionRunDto;
import com.tradelens.ingestion.entity.IngestionRun;
import com.tradelens.ingestion.entity.Quarantine;
import com.tradelens.ingestion.repository.IngestionRunRepository;
import com.tradelens.ingestion.repository.QuarantineRepository;
import com.tradelens.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class IngestionService {
    private final IngestionRunRepository ingestionRunRepository;
    private final QuarantineRepository quarantineRepository;

    @Transactional(readOnly = true)
    public Page<IngestionRunDto> findAll(Pageable pageable) {
        Page<IngestionRun> runs = ingestionRunRepository.findAll(pageable);
        Map<Long, List<String>> errorsByRun = findErrors(runs.getContent());
        return runs.map(run -> toDto(run, errorsByRun.getOrDefault(run.getId(), List.of())));
    }

    @Transactional(readOnly = true)
    public IngestionRunDto findById(Long id) {
        IngestionRun run = ingestionRunRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Ingestion run not found with id: " + id));
        Map<Long, List<String>> errorsByRun = findErrors(List.of(run));
        return toDto(run, errorsByRun.getOrDefault(run.getId(), List.of()));
    }

    private Map<Long, List<String>> findErrors(List<IngestionRun> runs) {
        if (runs.isEmpty()) {
            return Map.of();
        }
        List<Long> runIds = runs.stream().map(IngestionRun::getId).toList();
        return quarantineRepository.findByRunIds(runIds).stream()
                .collect(Collectors.groupingBy(
                        quarantine -> quarantine.getRun().getId(),
                        Collectors.mapping(Quarantine::getReason, Collectors.toList())));
    }

    private IngestionRunDto toDto(IngestionRun run, List<String> errors) {
        return new IngestionRunDto(
                run.getId(),
                run.getSource(),
                run.getDatasetCode(),
                run.getStructureVersion(),
                run.getSourceUpdatedAt(),
                run.getRetrievedAt(),
                run.getStatus(),
                run.getRecordsInserted(),
                run.getRecordsUpdated(),
                errors.size(),
                errors
        );
    }
}
