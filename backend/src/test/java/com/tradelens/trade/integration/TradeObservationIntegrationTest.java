package com.tradelens.trade.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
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
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Sql(statements = TRADE_OBSERVATIONS_SQL)
class TradeObservationIntegrationTest {
    private static final String BASE_URL = "/api/v1/traders";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private MockMvc mockMvc;

    @Test
    void findAllShouldReturnObservationsFromPostgres() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$[*].id", containsInAnyOrder(101, 102)))
                .andExpect(jsonPath("$[*].reporterId", containsInAnyOrder("PE", "CL")));
    }

    @Test
    void findAllShouldFilterByPartialReporterNameIgnoringCase() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "eRU"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(101))
                .andExpect(jsonPath("$[0].reporterId").value("PE"))
                .andExpect(jsonPath("$[0].partnerId").value("CL"));
    }

    @Test
    void findAllShouldReturnAnEmptyArrayWhenNoReporterMatches() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "Argentina"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void findByIdShouldReturnThePublicObservationFromPostgres() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", 101));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id").value(101))
                .andExpect(jsonPath("$.reporterId").value("PE"))
                .andExpect(jsonPath("$.partnerId").value("CL"))
                .andExpect(jsonPath("$.productId").value("090111"))
                .andExpect(jsonPath("$.datasetCode").value("COMTRADE"))
                .andExpect(jsonPath("$.frequency").value("A"))
                .andExpect(jsonPath("$.flow").value("EXPORT"))
                .andExpect(jsonPath("$.indicator").value("TRADE_VALUE"))
                .andExpect(jsonPath("$.period").value("2025-01-01"))
                .andExpect(jsonPath("$.value").value(12500.75))
                .andExpect(jsonPath("$.flag").value("E"));
    }

    @Test
    void findByIdShouldReturnNotFoundWhenObservationDoesNotExist() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", 999));

        // Assert
        response.andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Trade observation not found with id: 999"));
    }
}
