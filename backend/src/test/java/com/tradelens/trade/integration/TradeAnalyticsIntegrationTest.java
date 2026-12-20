package com.tradelens.trade.integration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import static com.tradelens.product.repository.ProductRepositoryTest.newProductDatabase;
import static com.tradelens.trade.repository.TradeObservationRepositoryTest.TRADE_OBSERVATIONS_SQL;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Sql(statements = TRADE_OBSERVATIONS_SQL)
class TradeAnalyticsIntegrationTest {
    private static final String AGGREGATE_URL = "/api/v1/traders/aggregates";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void insertAdditionalExportObservation() {
        jdbcTemplate.update("""
                INSERT INTO tradelens.trade_observation (
                    id, run_id, reporter_id, partner_id, product_id, dataset_code,
                    frequency, flow, indicator, period, value, flag
                )
                OVERRIDING SYSTEM VALUE
                VALUES (103, 10, 'PE', 'CL', '180100', 'COMTRADE',
                        'A', 'EXPORT', 'TRADE_VALUE', DATE '2026-01-01', 500, NULL)
                """);
    }

    @Test
    void aggregateShouldSumAcrossTheFilteredRangeAndKeepMetadata() throws Exception {
        ResultActions response = mockMvc.perform(get(AGGREGATE_URL)
                .param("groupBy", "PARTNER")
                .param("reporterId", "PE")
                .param("frequency", "A")
                .param("flow", "EXPORT")
                .param("indicator", "TRADE_VALUE")
                .param("from", "2025-01-01")
                .param("to", "2026-12-31"));

        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].groupBy").value("PARTNER"))
                .andExpect(jsonPath("$.content[0].datasetCode").value("COMTRADE"))
                .andExpect(jsonPath("$.content[0].frequency").value("A"))
                .andExpect(jsonPath("$.content[0].flow").value("EXPORT"))
                .andExpect(jsonPath("$.content[0].indicator").value("TRADE_VALUE"))
                .andExpect(jsonPath("$.content[0].reporterId").value(nullValue()))
                .andExpect(jsonPath("$.content[0].partnerId").value("CL"))
                .andExpect(jsonPath("$.content[0].value").value(13000.75))
                .andExpect(jsonPath("$.content[0].observationCount").value(2))
                .andExpect(jsonPath("$.truncated").value(false))
                .andExpect(jsonPath("$.limit").value(100));
    }

    @Test
    void aggregateByPeriodShouldKeepDifferentFrequencyAndFlowSeriesSeparate() throws Exception {
        ResultActions response = mockMvc.perform(get(AGGREGATE_URL).param("groupBy", "PERIOD"));

        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.content[0].period").value("2025-01-01"))
                .andExpect(jsonPath("$.content[0].frequency").value("A"))
                .andExpect(jsonPath("$.content[0].flow").value("EXPORT"))
                .andExpect(jsonPath("$.content[1].period").value("2025-02-01"))
                .andExpect(jsonPath("$.content[1].frequency").value("M"))
                .andExpect(jsonPath("$.content[1].flow").value("IMPORT"))
                .andExpect(jsonPath("$.content[2].period").value("2026-01-01"))
                .andExpect(jsonPath("$.truncated").value(false));
    }

    @Test
    void aggregateShouldRejectUnsupportedLimitsAndInvalidRanges() throws Exception {
        mockMvc.perform(get(AGGREGATE_URL).param("groupBy", "PARTNER").param("limit", "501"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get(AGGREGATE_URL).param("groupBy", "PARTNER")
                        .param("from", "2026-01-01").param("to", "2025-01-01"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get(AGGREGATE_URL).param("groupBy", "UNKNOWN"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aggregateShouldIncludeObservationsAddedSinceThePreviousQuery() throws Exception {
        mockMvc.perform(get(AGGREGATE_URL)
                        .param("groupBy", "PARTNER")
                        .param("reporterId", "PE")
                        .param("frequency", "A")
                        .param("flow", "EXPORT")
                        .param("indicator", "TRADE_VALUE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].value").value(13000.75))
                .andExpect(jsonPath("$.content[0].observationCount").value(2));

        jdbcTemplate.update("""
                INSERT INTO tradelens.ingestion_run (
                    id, source, dataset_code, source_url, query_hash, status
                )
                OVERRIDING SYSTEM VALUE
                VALUES (11, 'COMTRADE', 'COMTRADE', 'https://example.test/next', 'next-run', 'COMPLETED')
                """);
        jdbcTemplate.update("""
                INSERT INTO tradelens.trade_observation (
                    id, run_id, reporter_id, partner_id, product_id, dataset_code,
                    frequency, flow, indicator, period, value, flag
                )
                OVERRIDING SYSTEM VALUE
                VALUES (104, 11, 'PE', 'CL', '090111', 'COMTRADE',
                        'A', 'EXPORT', 'TRADE_VALUE', DATE '2027-01-01', 75, NULL)
                """);

        mockMvc.perform(get(AGGREGATE_URL)
                        .param("groupBy", "PARTNER")
                        .param("reporterId", "PE")
                        .param("frequency", "A")
                        .param("flow", "EXPORT")
                        .param("indicator", "TRADE_VALUE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].value").value(13075.75))
                .andExpect(jsonPath("$.content[0].observationCount").value(3));
    }

    @Test
    void aggregateShouldExposeWhenTheRequestedLimitTruncatesGroups() throws Exception {
        mockMvc.perform(get(AGGREGATE_URL).param("groupBy", "PARTNER").param("limit", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.truncated").value(true))
                .andExpect(jsonPath("$.limit").value(1));
    }
}
