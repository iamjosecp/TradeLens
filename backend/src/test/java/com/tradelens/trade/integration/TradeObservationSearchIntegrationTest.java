package com.tradelens.trade.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import static com.tradelens.product.repository.ProductRepositoryTest.newProductDatabase;
import static com.tradelens.trade.repository.TradeObservationRepositoryTest.TRADE_OBSERVATIONS_SQL;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Sql(statements = TRADE_OBSERVATIONS_SQL)
class TradeObservationSearchIntegrationTest {
    private static final String SEARCH_URL = "/api/v1/traders/search";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private MockMvc mockMvc;

    @Test
    void searchShouldReturnBoundedPagesWithMetadata() throws Exception {
        ResultActions response = mockMvc.perform(get(SEARCH_URL)
                .param("page", "0")
                .param("size", "1")
                .param("sort", "id,asc"));

        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(101))
                .andExpect(jsonPath("$.page.size").value(1))
                .andExpect(jsonPath("$.page.number").value(0))
                .andExpect(jsonPath("$.page.totalElements").value(2))
                .andExpect(jsonPath("$.page.totalPages").value(2));
    }

    @Test
    void searchShouldApplyIdentifierFlowAndInclusivePeriodFilters() throws Exception {
        ResultActions response = mockMvc.perform(get(SEARCH_URL)
                .param("reporterId", "PE")
                .param("productId", "090111")
                .param("flow", "EXPORT")
                .param("from", "2025-01-01")
                .param("to", "2025-01-01"));

        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].reporterId").value("PE"))
                .andExpect(jsonPath("$.content[0].productId").value("090111"))
                .andExpect(jsonPath("$.content[0].flow").value("EXPORT"))
                .andExpect(jsonPath("$.page.totalElements").value(1));
    }

    @Test
    void searchShouldApplyCaseInsensitiveReporterNameAndValueFilters() throws Exception {
        ResultActions response = mockMvc.perform(get(SEARCH_URL)
                .param("reporterName", "  pErU  ")
                .param("minValue", "12000")
                .param("maxValue", "13000"));

        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].reporterId").value("PE"))
                .andExpect(jsonPath("$.page.totalElements").value(1));
    }

    @Test
    void searchShouldReturnAnEmptyPagedModelWhenNothingMatches() throws Exception {
        ResultActions response = mockMvc.perform(get(SEARCH_URL).param("reporterId", "XX"));

        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isEmpty())
                .andExpect(jsonPath("$.page.totalElements").value(0))
                .andExpect(jsonPath("$.page.totalPages").value(0));
    }

    @Test
    void searchShouldRejectInvalidPageSizeSortAndRanges() throws Exception {
        mockMvc.perform(get(SEARCH_URL).param("size", "101"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get(SEARCH_URL).param("sort", "unknown,asc"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get(SEARCH_URL).param("from", "2025-02-01").param("to", "2025-01-01"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get(SEARCH_URL).param("minValue", "20").param("maxValue", "10"))
                .andExpect(status().isBadRequest());
    }
}
