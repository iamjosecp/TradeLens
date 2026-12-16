package com.tradelens.product.security;

import com.tradelens.config.SecurityConfig;
import com.tradelens.product.controller.ProductController;
import com.tradelens.product.dto.ProductDto;
import com.tradelens.product.service.ProductService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProductController.class)
@Import(SecurityConfig.class)
class ProductSecurityTest {
    private static final String BASE_URL = "/api/v1/products";
    private static final ProductDto COFFEE = new ProductDto("090111", "Coffee Beans", "Unroasted coffee");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ProductService productService;

    @Test
    void findAllShouldAllowAnonymousAccess() throws Exception {
        // Arrange
        when(productService.findAll(null)).thenReturn(List.of(COFFEE));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk());
    }

    @Test
    void findByIdShouldAllowAnonymousAccess() throws Exception {
        // Arrange
        when(productService.findById("090111")).thenReturn(COFFEE);

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", "090111"));

        // Assert
        response.andExpect(status().isOk());
    }

    @ParameterizedTest
    @CsvSource({
            "POST, " + BASE_URL,
            "PUT, " + BASE_URL + "/090111",
            "PATCH, " + BASE_URL + "/090111",
            "DELETE, " + BASE_URL + "/090111"
    })
    void writeRequestsShouldReturnForbiddenWithValidCsrfToken(String method, String path) throws Exception {
        // Arrange
        HttpMethod httpMethod = HttpMethod.valueOf(method);

        // Act
        ResultActions anonymousResponse = mockMvc.perform(request(httpMethod, path).with(csrf()));
        ResultActions authenticatedResponse = mockMvc.perform(request(httpMethod, path).with(user("reader")).with(csrf()));

        // Assert
        anonymousResponse.andExpect(status().isForbidden());
        authenticatedResponse.andExpect(status().isForbidden());
        verifyNoInteractions(productService);
    }
}
