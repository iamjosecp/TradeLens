package com.tradelens.country.integration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Sql(statements = """
        INSERT INTO tradelens.country (id, name, description)
        VALUES ('PE', 'Peru', 'Republic of Peru'),
               ('CL', 'Chile', 'Republic of Chile');
        """)
class CountryIntegrationTest {
    private static final String BASE_URL = "/api/v1/countries";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private MockMvc mockMvc;

    @Test
    void findAllShouldReturnCountriesFromPostgres() throws Exception {
        ResultActions response = mockMvc.perform(get(BASE_URL));

        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$[*].id", containsInAnyOrder("PE", "CL")))
                .andExpect(jsonPath("$[*].name", containsInAnyOrder("Peru", "Chile")))
                .andExpect(jsonPath("$[*].description", containsInAnyOrder("Republic of Peru", "Republic of Chile")));
    }

    @Test
    void findByIdShouldReturnCountryFromPostgres() throws Exception {
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "PE"));

        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id").value("PE"))
                .andExpect(jsonPath("$.name").value("Peru"))
                .andExpect(jsonPath("$.description").value("Republic of Peru"));
    }

    @Test
    void findByIdShouldReturnNotFoundWhenCountryDoesNotExist() throws Exception {
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "AR"));

        response.andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Country not found with id: AR"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"eru", "eRU"})
    void findAllShouldFilterByPartialNameIgnoringCase(String name) throws Exception {
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", name));

        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("PE"))
                .andExpect(jsonPath("$[0].name").value("Peru"))
                .andExpect(jsonPath("$[0].description").value("Republic of Peru"));
    }

    @Test
    void findAllShouldReturnEmptyListWhenNoCountriesMatch() throws Exception {
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "Argentina"));

        response.andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }
}
