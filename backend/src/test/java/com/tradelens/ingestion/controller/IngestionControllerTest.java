package com.tradelens.ingestion.controller;

import com.tradelens.ingestion.dto.IngestionRunDto;
import com.tradelens.ingestion.service.IngestionService;
import com.tradelens.shared.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.OffsetDateTime;
import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(IngestionController.class)
@AutoConfigureMockMvc(addFilters = false)
class IngestionControllerTest {
    private static final String BASE_URL = "/api/v1/ingestions";
    private static final IngestionRunDto COMPLETED_RUN = new IngestionRunDto(
            100L, "EUROSTAT", "DS-045409", "2.0",
            OffsetDateTime.parse("2026-05-01T10:15:30Z"),
            OffsetDateTime.parse("2026-05-02T11:20:00Z"),
            "COMPLETED", 12, 3, 1, List.of("Missing partner reference."));

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private IngestionService ingestionService;

    @Test
    void findAllShouldReturnPagedRunHistory() throws Exception {
        // Arrange
        PageRequest pageable = firstPage();
        when(ingestionService.findAll(pageable)).thenReturn(new PageImpl<>(List.of(COMPLETED_RUN), pageable, 1));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.content[0].id").value(100))
                .andExpect(jsonPath("$.content[0].source").value("EUROSTAT"))
                .andExpect(jsonPath("$.content[0].datasetCode").value("DS-045409"))
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.content[0].recordsInserted").value(12))
                .andExpect(jsonPath("$.content[0].recordsUpdated").value(3))
                .andExpect(jsonPath("$.content[0].recordsQuarantined").value(1))
                .andExpect(jsonPath("$.content[0].errors[0]").value("Missing partner reference."))
                .andExpect(jsonPath("$.content[0].sourceUpdatedAt").value("2026-05-01T10:15:30Z"))
                .andExpect(jsonPath("$.content[0].retrievedAt").value("2026-05-02T11:20:00Z"))
                .andExpect(jsonPath("$.page.totalElements").value(1));
        verify(ingestionService).findAll(pageable);
    }

    @Test
    void findAllShouldReturnEmptyPage() throws Exception {
        // Arrange
        PageRequest pageable = firstPage();
        when(ingestionService.findAll(pageable)).thenReturn(new PageImpl<>(List.of(), pageable, 0));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isEmpty())
                .andExpect(jsonPath("$.page.totalElements").value(0));
        verify(ingestionService).findAll(pageable);
    }

    @Test
    void findByIdShouldReturnTheRequestedRun() throws Exception {
        // Arrange
        when(ingestionService.findById(100L)).thenReturn(COMPLETED_RUN);

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", 100));

        // Assert
        response.andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.id").value(100))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.recordsQuarantined").value(1))
                .andExpect(jsonPath("$.errors[0]").value("Missing partner reference."));
        verify(ingestionService).findById(100L);
    }

    @Test
    void findByIdShouldReturnNotFoundWhenRunDoesNotExist() throws Exception {
        // Arrange
        when(ingestionService.findById(999L))
                .thenThrow(new ResourceNotFoundException("Ingestion run not found with id: 999"));

        // Act
        ResultActions response = mockMvc.perform(get(BASE_URL + "/{id}", 999));

        // Assert
        response.andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("Ingestion run not found with id: 999"));
        verify(ingestionService).findById(999L);
    }

    @Test
    void findAllShouldRejectNegativePageIndex() throws Exception {
        // Act and assert
        mockMvc.perform(get(BASE_URL).param("page", "-1"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(ingestionService);
    }

    @Test
    void findAllShouldRejectPageSizeAboveTheMaximum() throws Exception {
        // Act and assert
        mockMvc.perform(get(BASE_URL).param("size", "101"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(ingestionService);
    }

    @Test
    void findByIdShouldRejectNonPositiveIdentifier() throws Exception {
        // Act and assert
        mockMvc.perform(get(BASE_URL + "/{id}", 0))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(ingestionService);
    }

    private PageRequest firstPage() {
        return PageRequest.of(0, 20, Sort.by(Sort.Direction.DESC, "id"));
    }
}
