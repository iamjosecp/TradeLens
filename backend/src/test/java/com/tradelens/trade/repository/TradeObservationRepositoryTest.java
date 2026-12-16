package com.tradelens.trade.repository;

import com.tradelens.trade.entity.TradeObservation;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.jdbc.Sql;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static com.tradelens.product.repository.ProductRepositoryTest.newProductDatabase;
import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@Sql(statements = TradeObservationRepositoryTest.TRADE_OBSERVATIONS_SQL)
public class TradeObservationRepositoryTest {
    public static final String TRADE_OBSERVATIONS_SQL = """
            INSERT INTO tradelens.country (id, name, description)
            VALUES ('PE', 'Peru', 'Republic of Peru'), ('CL', 'Chile', 'Republic of Chile');

            INSERT INTO tradelens.product (id, name, description)
            VALUES ('090111', 'Coffee Beans', 'Unroasted coffee'),
                   ('180100', 'Cocoa Beans', 'Whole cocoa beans');

            INSERT INTO tradelens.ingestion_run (id, source, dataset_code, source_url, query_hash, status)
            OVERRIDING SYSTEM VALUE
            VALUES (10, 'COMTRADE', 'COMTRADE', 'https://example.test/fixture', 'trade-fixture', 'COMPLETED');

            INSERT INTO tradelens.trade_observation (
                id, run_id, reporter_id, partner_id, product_id, dataset_code,
                frequency, flow, indicator, period, value, flag
            )
            OVERRIDING SYSTEM VALUE
            VALUES (101, 10, 'PE', 'CL', '090111', 'COMTRADE',
                    'A', 'EXPORT', 'TRADE_VALUE', DATE '2025-01-01', 12500.75, 'E'),
                   (102, 10, 'CL', 'PE', '180100', 'COMTRADE',
                    'M', 'IMPORT', 'TRADE_VALUE', DATE '2025-02-01', 12345678901234567890.123456789012345678, NULL);
            """;

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private TradeObservationRepository tradeObservationRepository;

    @Test
    void findAllShouldReturnStoredObservations() {
        // Act
        List<TradeObservation> observations = tradeObservationRepository.findAll();

        // Assert
        assertThat(observations).extracting(TradeObservation::getId)
                .containsExactlyInAnyOrder(101L, 102L);
    }

    @Test
    void findByIdShouldLoadTheObservationAndItsRelatedRecords() {
        // Act
        Optional<TradeObservation> observation = tradeObservationRepository.findById(101L);

        // Assert
        assertThat(observation).hasValueSatisfying(found -> {
            assertThat(found.getReporter().getName()).isEqualTo("Peru");
            assertThat(found.getPartner().getName()).isEqualTo("Chile");
            assertThat(found.getProduct().getId()).isEqualTo("090111");
            assertThat(found.getRun().getId()).isEqualTo(10L);
            assertThat(found.getDatasetCode()).isEqualTo("COMTRADE");
            assertThat(found.getFrequency()).isEqualTo("A");
            assertThat(found.getFlow()).isEqualTo("EXPORT");
            assertThat(found.getIndicator()).isEqualTo("TRADE_VALUE");
            assertThat(found.getPeriod()).isEqualTo(LocalDate.of(2025, 1, 1));
            assertThat(found.getValue()).isEqualByComparingTo("12500.75");
            assertThat(found.getFlag()).isEqualTo("E");
        });
    }

    @Test
    void findByIdShouldReturnEmptyWhenObservationDoesNotExist() {
        // Act
        Optional<TradeObservation> observation = tradeObservationRepository.findById(999L);

        // Assert
        assertThat(observation).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"eru", "eRU"})
    void findByReporterNameShouldMatchOnlyTheReportingCountryIgnoringCase(String name) {
        // Act
        List<TradeObservation> observations =
                tradeObservationRepository.findByReporter_NameContainingIgnoreCase(name);

        // Assert
        assertThat(observations).extracting(TradeObservation::getId).containsExactly(101L);
    }

    @Test
    void findByReporterNameShouldReturnEmptyWhenNoReporterMatches() {
        // Act
        List<TradeObservation> observations =
                tradeObservationRepository.findByReporter_NameContainingIgnoreCase("Argentina");

        // Assert
        assertThat(observations).isEmpty();
    }

    @Test
    void findByIdShouldPreserveNumericPrecisionAndOptionalFlag() {
        // Act
        Optional<TradeObservation> observation = tradeObservationRepository.findById(102L);

        // Assert
        assertThat(observation).hasValueSatisfying(found -> {
            assertThat(found.getValue()).isEqualByComparingTo("12345678901234567890.123456789012345678");
            assertThat(found.getFlag()).isNull();
        });
    }
}
