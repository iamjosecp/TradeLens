package com.tradelens.trade.controller;

import com.tradelens.shared.exception.ResourceNotFoundException;
import com.tradelens.trade.dto.TradeObservationDto;
import com.tradelens.trade.service.TradeObservationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TradeObservationController.class)
@AutoConfigureMockMvc(addFilters = false)
class TradeObservationControllerTest {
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
    void findAllShouldReturnTradeObservations() throws Exception {
        // Arrange
        when(tradeObservationService.findAll(null)).thenReturn(List.of(COFFEE_EXPORT));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(101))
                .andExpect(jsonPath("$[0].reporterId").value("PE"));
        verify(tradeObservationService).findAll(null);
    }

    @Test
    void findAllShouldPassTheNameFilterToTheService() throws Exception {
        // Arrange
        when(tradeObservationService.findAll("eRU")).thenReturn(List.of(COFFEE_EXPORT));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "eRU"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].reporterId").value("PE"));
        verify(tradeObservationService).findAll("eRU");
    }

    @Test
    void findAllShouldReturnAnEmptyArrayWhenNoObservationsMatch() throws Exception {
        // Arrange
        when(tradeObservationService.findAll("Argentina")).thenReturn(List.of());

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL).param("name", "Argentina"));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().json("[]"));
        verify(tradeObservationService).findAll("Argentina");
    }

    @Test
    void findByIdShouldSerializeThePublicObservationFields() throws Exception {
        // Arrange
        when(tradeObservationService.findById(101L)).thenReturn(COFFEE_EXPORT);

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
                .andExpect(jsonPath("$.flag").value("E"))
                .andExpect(jsonPath("$.run").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.runId").doesNotHaveJsonPath());
        verify(tradeObservationService).findById(101L);
    }

    @Test
    void findByIdShouldReturnNotFoundWhenObservationDoesNotExist() throws Exception {
        // Arrange
        when(tradeObservationService.findById(999L))
                .thenThrow(new ResourceNotFoundException("Trade observation not found with id: 999"));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", 999));

        // Assert
        response.andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Trade observation not found with id: 999"));
        verify(tradeObservationService).findById(999L);
    }

    @ParameterizedTest
    @ValueSource(strings = {"not-a-number", "9223372036854775808"})
    void findByIdShouldReturnBadRequestForInvalidLongIds(String id) throws Exception {
        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", id));

        // Assert
        response.andExpect(status().isBadRequest());
        verifyNoInteractions(tradeObservationService);
    }
}
