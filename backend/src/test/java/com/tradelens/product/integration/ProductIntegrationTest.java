package com.tradelens.product.integration;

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

import static com.tradelens.product.repository.ProductRepositoryTest.PRODUCTS_SQL;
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
@Sql(statements = PRODUCTS_SQL)
class ProductIntegrationTest {
    private static final String BASE_URL = "/api/v1/products";

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private MockMvc mockMvc;

    @Test
    void findAllShouldReturnProductsFromPostgres() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$[*].id", containsInAnyOrder("090111", "180100")))
                .andExpect(jsonPath("$[*].name", containsInAnyOrder("Coffee Beans", "Cocoa Beans")))
                .andExpect(jsonPath("$[*].description", containsInAnyOrder("Unroasted coffee", "Whole cocoa beans")));
    }

    @Test
    void findByIdShouldReturnProductFromPostgres() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "090111"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id").value("090111"))
                .andExpect(jsonPath("$.name").value("Coffee Beans"))
                .andExpect(jsonPath("$.description").value("Unroasted coffee"));
    }

    @Test
    void findByIdShouldReturnNotFoundWhenProductDoesNotExist() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "090121"));

        // Assert
        response.andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Product not found with id: 090121"));
    }

    @Test
    void findAllShouldFilterByPartialNameIgnoringCase() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "cOfF"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("090111"))
                .andExpect(jsonPath("$[0].name").value("Coffee Beans"))
                .andExpect(jsonPath("$[0].description").value("Unroasted coffee"));
    }

    @Test
    void findAllShouldReturnEmptyListWhenNoProductsMatch() throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "Tea"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }
}
