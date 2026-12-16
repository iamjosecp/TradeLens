package com.tradelens.ingestion.integration;

import com.tradelens.ingestion.repository.IngestionRunRepository;
import com.tradelens.ingestion.service.IngestionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import static com.tradelens.ingestion.repository.IngestionRunRepositoryTest.INGESTION_RUNS_SQL;
import static com.tradelens.product.repository.ProductRepositoryTest.newProductDatabase;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Sql(statements = INGESTION_RUNS_SQL)
class IngestionIntegrationTest {
    private static final String BASE_URL = "/api/v1/ingestions";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private IngestionService ingestionService;

    @Autowired
    private IngestionRunRepository ingestionRunRepository;

    @Test
    void serviceShouldReadRunMetricsAndQuarantineReasonsFromPostgres() {
        // Arrange
        assertThat(ingestionRunRepository.findById(100L)).isPresent();

        // Act
        var result = ingestionService.findAll(
                PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "id")));

        // Assert
        assertThat(result.getContent()).hasSize(2);
        assertThat(result.getContent().get(1).id()).isEqualTo(100L);
        assertThat(result.getContent().get(1).status()).isEqualTo("COMPLETED");
        assertThat(result.getContent().get(1).recordsInserted()).isEqualTo(12);
        assertThat(result.getContent().get(1).recordsUpdated()).isEqualTo(3);
        assertThat(result.getContent().get(1).recordsQuarantined()).isEqualTo(2);
        assertThat(result.getContent().get(1).errors())
                .containsExactly("Missing partner reference.", "No numeric value was provided.");
    }

    @Test
    void ingestionHistoryEndpointShouldFollowTheCurrentSecurityPolicy() throws Exception {
        // Arrange
        assertThat(ingestionRunRepository.findById(100L)).isPresent();

        // Act and assert
        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(BASE_URL + "/{id}", 100))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(BASE_URL + "/{id}", 999))
                .andExpect(status().isForbidden());
    }
}
