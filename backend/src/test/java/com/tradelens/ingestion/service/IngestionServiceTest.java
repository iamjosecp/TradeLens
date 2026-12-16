package com.tradelens.ingestion.service;

import com.tradelens.ingestion.dto.IngestionRunDto;
import com.tradelens.ingestion.entity.IngestionRun;
import com.tradelens.ingestion.entity.Quarantine;
import com.tradelens.ingestion.repository.IngestionRunRepository;
import com.tradelens.ingestion.repository.QuarantineRepository;
import com.tradelens.shared.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IngestionServiceTest {
    private static final OffsetDateTime SOURCE_UPDATED_AT = OffsetDateTime.parse("2026-05-01T10:15:30Z");
    private static final OffsetDateTime RETRIEVED_AT = OffsetDateTime.parse("2026-05-02T11:20:00Z");

    @Mock
    private IngestionRunRepository ingestionRunRepository;

    @Mock
    private QuarantineRepository quarantineRepository;

    @InjectMocks
    private IngestionService ingestionService;

    @Test
    void findAllShouldMapRunMetadataMetricsAndQuarantineReasons() {
        // Arrange
        IngestionRun run = run(100L);
        Quarantine firstError = quarantine(run, "Missing partner reference.");
        Quarantine secondError = quarantine(run, "No numeric value was provided.");
        PageRequest pageable = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "id"));
        when(ingestionRunRepository.findAll(pageable)).thenReturn(new PageImpl<>(List.of(run), pageable, 1));
        when(quarantineRepository.findByRunIds(List.of(100L))).thenReturn(List.of(firstError, secondError));

        // Act
        var result = ingestionService.findAll(pageable);

        // Assert
        assertThat(result.getContent()).containsExactly(new IngestionRunDto(
                100L, "EUROSTAT", "DS-045409", "2.0", SOURCE_UPDATED_AT, RETRIEVED_AT,
                "COMPLETED", 12, 3, 2,
                List.of("Missing partner reference.", "No numeric value was provided.")));
        verify(ingestionRunRepository).findAll(pageable);
        verify(quarantineRepository).findByRunIds(List.of(100L));
        verifyNoMoreInteractions(ingestionRunRepository, quarantineRepository);
    }

    @Test
    void findAllShouldReturnAnEmptyPageWithoutQueryingQuarantine() {
        // Arrange
        PageRequest pageable = PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "id"));
        when(ingestionRunRepository.findAll(pageable)).thenReturn(new PageImpl<>(List.of(), pageable, 0));

        // Act
        var result = ingestionService.findAll(pageable);

        // Assert
        assertThat(result.getContent()).isEmpty();
        assertThat(result.getTotalElements()).isZero();
        verify(ingestionRunRepository).findAll(pageable);
        verifyNoInteractions(quarantineRepository);
        verifyNoMoreInteractions(ingestionRunRepository);
    }

    @Test
    void findByIdShouldMapRunWithItsStatusDatesMetricsAndErrors() {
        // Arrange
        IngestionRun run = run(100L);
        Quarantine error = quarantine(run, "Missing partner reference.");
        when(ingestionRunRepository.findById(100L)).thenReturn(Optional.of(run));
        when(quarantineRepository.findByRunIds(List.of(100L))).thenReturn(List.of(error));

        // Act
        IngestionRunDto result = ingestionService.findById(100L);

        // Assert
        assertThat(result).isEqualTo(new IngestionRunDto(
                100L, "EUROSTAT", "DS-045409", "2.0", SOURCE_UPDATED_AT, RETRIEVED_AT,
                "COMPLETED", 12, 3, 1, List.of("Missing partner reference.")));
        verify(ingestionRunRepository).findById(100L);
        verify(quarantineRepository).findByRunIds(List.of(100L));
        verifyNoMoreInteractions(ingestionRunRepository, quarantineRepository);
    }

    @Test
    void findByIdShouldThrowResourceNotFoundWhenRunDoesNotExist() {
        // Arrange
        when(ingestionRunRepository.findById(999L)).thenReturn(Optional.empty());

        // Act and assert
        assertThatThrownBy(() -> ingestionService.findById(999L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Ingestion run not found with id: 999");
        verify(ingestionRunRepository).findById(999L);
        verifyNoInteractions(quarantineRepository);
        verifyNoMoreInteractions(ingestionRunRepository);
    }

    private IngestionRun run(Long id) {
        IngestionRun run = mock(IngestionRun.class);
        when(run.getId()).thenReturn(id);
        when(run.getSource()).thenReturn("EUROSTAT");
        when(run.getDatasetCode()).thenReturn("DS-045409");
        when(run.getStructureVersion()).thenReturn("2.0");
        when(run.getSourceUpdatedAt()).thenReturn(SOURCE_UPDATED_AT);
        when(run.getRetrievedAt()).thenReturn(RETRIEVED_AT);
        when(run.getStatus()).thenReturn("COMPLETED");
        when(run.getRecordsInserted()).thenReturn(12);
        when(run.getRecordsUpdated()).thenReturn(3);
        return run;
    }

    private Quarantine quarantine(IngestionRun run, String reason) {
        Quarantine quarantine = mock(Quarantine.class);
        when(quarantine.getRun()).thenReturn(run);
        when(quarantine.getReason()).thenReturn(reason);
        return quarantine;
    }
}
