package com.tradelens.trade.security;

import com.tradelens.config.SecurityConfig;
import com.tradelens.trade.controller.TradeObservationController;
import com.tradelens.trade.dto.TradeObservationDto;
import com.tradelens.trade.service.TradeObservationService;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TradeObservationController.class)
@Import(SecurityConfig.class)
class TradeObservationSecurityTest {
    private static final String BASE_URL = "/api/v1/traders";
    private static final TradeObservationDto COFFEE_EXPORT = new TradeObservationDto(
            101L, "PE", "CL", "090111", "COMTRADE", "A", "EXPORT", "TRADE_VALUE",
            LocalDate.of(2025, 1, 1), new BigDecimal("12500.75"), "E"
    );

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TradeObservationService tradeObservationService;

    @Test
    void findAllShouldAllowAnonymousAccess() throws Exception {
        // Arrange
        when(tradeObservationService.findAll(null)).thenReturn(List.of(COFFEE_EXPORT));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk());
    }

    @Test
    void findByIdShouldAllowAnonymousAccess() throws Exception {
        // Arrange
        when(tradeObservationService.findById(101L)).thenReturn(COFFEE_EXPORT);

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", 101));

        // Assert
        response.andExpect(status().isOk());
    }

    @ParameterizedTest
    @CsvSource({
            "POST, " + BASE_URL,
            "PUT, " + BASE_URL + "/101",
            "PATCH, " + BASE_URL + "/101",
            "DELETE, " + BASE_URL + "/101"
    })
    void writeRequestsShouldReturnForbiddenEvenWithValidCsrfTokens(String method, String path) throws Exception {
        // Arrange
        HttpMethod httpMethod = HttpMethod.valueOf(method);

        // Act
        ResultActions anonymousResponse = mockMvc.perform(request(httpMethod, path).with(csrf()));
        ResultActions authenticatedResponse = mockMvc.perform(request(httpMethod, path).with(user("reader")).with(csrf()));

        // Assert
        anonymousResponse.andExpect(status().isForbidden());
        authenticatedResponse.andExpect(status().isForbidden());
        verifyNoInteractions(tradeObservationService);
    }
}
