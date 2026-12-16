package com.tradelens.ingestion.repository;

import com.tradelens.ingestion.entity.IngestionRun;
import com.tradelens.ingestion.entity.Quarantine;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.jdbc.Sql;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import static com.tradelens.product.repository.ProductRepositoryTest.newProductDatabase;
import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.flyway.enabled=true",
        "spring.flyway.schemas=tradelens",
        "spring.flyway.create-schemas=true"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@Sql(statements = IngestionRunRepositoryTest.INGESTION_RUNS_SQL)
public class IngestionRunRepositoryTest {
    public static final String INGESTION_RUNS_SQL = """
            INSERT INTO tradelens.ingestion_run (
                id, source, dataset_code, structure_version, source_url, query_hash,
                checksum, source_updated_at, retrieved_at, status, records_inserted, records_updated
            )
            OVERRIDING SYSTEM VALUE
            VALUES
                (100, 'EUROSTAT', 'DS-045409', '2.0', 'https://example.test/run/100', repeat('a', 64),
                 repeat('b', 64), TIMESTAMPTZ '2026-05-01 10:15:30+00', TIMESTAMPTZ '2026-05-02 11:20:00+00',
                 'COMPLETED', 12, 3),
                (101, 'EUROSTAT', 'DS-045409', '2.0', 'https://example.test/run/101', repeat('c', 64),
                 NULL, NULL, TIMESTAMPTZ '2026-05-03 12:00:00+00', 'FAILED', 0, 0);

            INSERT INTO tradelens.quarantine (run_id, reason, raw_ref)
            VALUES (100, 'Missing partner reference.', 'cell:0'),
                   (100, 'No numeric value was provided.', 'cell:1'),
                   (101, 'Source response was unavailable.', 'run:101');
            """;

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private IngestionRunRepository ingestionRunRepository;

    @Autowired
    private QuarantineRepository quarantineRepository;

    @Test
    void findAllShouldReturnRunsFromPostgres() {
        // Act
        Page<IngestionRun> runs = ingestionRunRepository.findAll(
                PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "id")));

        // Assert
        assertThat(runs.getContent()).extracting(IngestionRun::getId)
                .containsExactly(101L, 100L);
        assertThat(runs.getTotalElements()).isEqualTo(2);
    }

    @Test
    void findAllShouldReturnAnEmptyPageAfterTheLastResultPage() {
        // Act
        Page<IngestionRun> runs = ingestionRunRepository.findAll(
                PageRequest.of(1, 2, Sort.by(Sort.Direction.DESC, "id")));

        // Assert
        assertThat(runs.getContent()).isEmpty();
        assertThat(runs.getTotalElements()).isEqualTo(2);
    }

    @Test
    void findByIdShouldLoadStatusDatesAndProcessingMetrics() {
        // Act
        Optional<IngestionRun> result = ingestionRunRepository.findById(100L);

        // Assert
        assertThat(result).hasValueSatisfying(run -> {
            assertThat(run.getId()).isEqualTo(100L);
            assertThat(run.getSource()).isEqualTo("EUROSTAT");
            assertThat(run.getDatasetCode()).isEqualTo("DS-045409");
            assertThat(run.getStructureVersion()).isEqualTo("2.0");
            assertThat(run.getSourceUpdatedAt()).isEqualTo(OffsetDateTime.parse("2026-05-01T10:15:30Z"));
            assertThat(run.getRetrievedAt()).isEqualTo(OffsetDateTime.parse("2026-05-02T11:20:00Z"));
            assertThat(run.getStatus()).isEqualTo("COMPLETED");
            assertThat(run.getRecordsInserted()).isEqualTo(12);
            assertThat(run.getRecordsUpdated()).isEqualTo(3);
        });
    }

    @Test
    void findByIdShouldReturnEmptyWhenRunDoesNotExist() {
        // Act
        Optional<IngestionRun> result = ingestionRunRepository.findById(999L);

        // Assert
        assertThat(result).isEmpty();
    }

    @Test
    void findByRunIdsShouldReturnQuarantineReasonsForTheRequestedRunsInOrder() {
        // Act
        List<Quarantine> quarantines = quarantineRepository.findByRunIds(List.of(100L));

        // Assert
        assertThat(quarantines).extracting(Quarantine::getReason)
                .containsExactly("Missing partner reference.", "No numeric value was provided.");
        assertThat(quarantines).allSatisfy(quarantine ->
                assertThat(quarantine.getRun().getId()).isEqualTo(100L));
    }

    @Test
    void findByRunIdsShouldReturnEmptyWhenNoErrorsExistForRequestedRun() {
        // Act
        List<Quarantine> quarantines = quarantineRepository.findByRunIds(List.of(999L));

        // Assert
        assertThat(quarantines).isEmpty();
    }
}
