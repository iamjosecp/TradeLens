package com.tradelens.product.controller;

import com.tradelens.product.dto.ProductDto;
import com.tradelens.product.service.ProductService;
import com.tradelens.shared.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProductController.class)
@AutoConfigureMockMvc(addFilters = false)
class ProductControllerTest {
    private static final String BASE_URL = "/api/v1/products";
    private static final ProductDto COFFEE = new ProductDto("090111", "Coffee Beans", "Unroasted coffee");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ProductService productService;

    @Test
    void findAllShouldReturnProducts() throws Exception {
        // Arrange
        when(productService.findAll(null)).thenReturn(List.of(COFFEE));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("090111"))
                .andExpect(jsonPath("$[0].name").value("Coffee Beans"))
                .andExpect(jsonPath("$[0].description").value("Unroasted coffee"));
        verify(productService).findAll(null);
    }

    @Test
    void findAllShouldReturnProductsMatchingName() throws Exception {
        // Arrange
        when(productService.findAll("cOfF")).thenReturn(List.of(COFFEE));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "cOfF"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("090111"))
                .andExpect(jsonPath("$[0].name").value("Coffee Beans"))
                .andExpect(jsonPath("$[0].description").value("Unroasted coffee"));
        verify(productService).findAll("cOfF");
    }

    @Test
    void findAllShouldReturnEmptyListWhenNoProductsMatch() throws Exception {
        // Arrange
        when(productService.findAll("Tea")).thenReturn(List.of());

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "Tea"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().json("[]"));
        verify(productService).findAll("Tea");
    }

    @Test
    void findByIdShouldReturnProduct() throws Exception {
        // Arrange
        when(productService.findById("090111")).thenReturn(COFFEE);

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "090111"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("090111"))
                .andExpect(jsonPath("$.name").value("Coffee Beans"))
                .andExpect(jsonPath("$.description").value("Unroasted coffee"));
        verify(productService).findById("090111");
    }

    @Test
    void findByIdShouldReturnNotFoundWhenProductDoesNotExist() throws Exception {
        // Arrange
        when(productService.findById("090121"))
                .thenThrow(new ResourceNotFoundException("Product not found with id: 090121"));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "090121"));

        // Assert
        response.andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Product not found with id: 090121"));
        verify(productService).findById("090121");
    }
}
