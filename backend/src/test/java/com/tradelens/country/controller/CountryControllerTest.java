
package com.tradelens.country.controller;

import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.service.CountryService;
import com.tradelens.shared.exception.ResourceNotFoundException;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;

@AutoConfigureMockMvc(addFilters = false)
@WebMvcTest(CountryController.class)
class CountryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CountryService countryService;

    private static final String BASE_URL = "/api/v1/countries";

    private CountryDto mockCountry() {
        return new CountryDto("PE", "Peru", "Peru");
    }

    @Test
    void findAll_shouldReturnCountries() throws Exception {

        // Arrange
        when(countryService.findAll(null))
                .thenReturn(List.of(mockCountry()));

        // Act & Assert
        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("PE"))
                .andExpect(jsonPath("$[0].name").value("Peru"))
                .andExpect(jsonPath("$[0].description").value("Peru"));

        verify(countryService).findAll(null);
    }

    @Test
    void findAll_shouldReturnEmptyList() throws Exception {

        // Arrange
        when(countryService.findAll(null))
                .thenReturn(List.of());

        // Act & Assert
        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verify(countryService).findAll(null);
    }

    @Test
    void findAll_shouldFilterByName() throws Exception {

        // Arrange
        when(countryService.findAll("Peru"))
                .thenReturn(List.of(mockCountry()));

        // Act & Assert
        mockMvc.perform(get(BASE_URL)
                        .param("name", "Peru"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Peru"));

        verify(countryService).findAll("Peru");
    }

    @Test
    void findAll_shouldReturnEmptyListWhenNameDoesNotMatch()
            throws Exception {

        // Arrange
        when(countryService.findAll("Unknown"))
                .thenReturn(List.of());

        // Act & Assert
        mockMvc.perform(get(BASE_URL)
                        .param("name", "Unknown"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verify(countryService).findAll("Unknown");
    }

    @Test
    void findById_shouldReturnCountry() throws Exception {

        // Arrange
        when(countryService.findById("PE"))
                .thenReturn(mockCountry());

        // Act & Assert
        mockMvc.perform(get(BASE_URL + "/{id}", "PE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("PE"))
                .andExpect(jsonPath("$.name").value("Peru"))
                .andExpect(jsonPath("$.description").value("Peru"));

        verify(countryService).findById("PE");
    }

    @Test
    void findById_shouldReturnNotFoundWhenCountryDoesNotExist()
            throws Exception {

        // Arrange
        when(countryService.findById("XX"))
                .thenThrow(new ResourceNotFoundException(
                        "Country not found: XX"
                ));

        // Act & Assert
        mockMvc.perform(get(BASE_URL + "/{id}", "XX"))
                .andExpect(status().isNotFound());

        verify(countryService).findById("XX");
    }
}
