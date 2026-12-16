package com.tradelens.ingestion.security;

import com.tradelens.config.SecurityConfig;
import com.tradelens.ingestion.controller.IngestionController;
import com.tradelens.ingestion.service.IngestionService;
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

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(IngestionController.class)
@Import(SecurityConfig.class)
class IngestionSecurityTest {
    private static final String BASE_URL = "/api/v1/ingestions";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private IngestionService ingestionService;

    @Test
    void readEndpointsShouldBeForbiddenForAnonymousAndAuthenticatedCallers() throws Exception {
        // Act
        ResultActions anonymousList = mockMvc.perform(get(BASE_URL));
        ResultActions anonymousDetail = mockMvc.perform(get(BASE_URL + "/{id}", 100));
        ResultActions authenticatedList = mockMvc.perform(get(BASE_URL).with(user("reader")));
        ResultActions authenticatedDetail = mockMvc.perform(get(BASE_URL + "/{id}", 100).with(user("reader")));

        // Assert
        anonymousList.andExpect(status().isForbidden());
        anonymousDetail.andExpect(status().isForbidden());
        authenticatedList.andExpect(status().isForbidden());
        authenticatedDetail.andExpect(status().isForbidden());
        verifyNoInteractions(ingestionService);
    }

    @ParameterizedTest
    @CsvSource({
            "POST, /api/v1/ingestions",
            "PUT, /api/v1/ingestions/100",
            "PATCH, /api/v1/ingestions/100",
            "DELETE, /api/v1/ingestions/100"
    })
    void writeRequestsShouldBeForbiddenEvenWithAuthenticatedUserAndCsrfToken(String method, String path)
            throws Exception {
        // Arrange
        HttpMethod httpMethod = HttpMethod.valueOf(method);

        // Act
        ResultActions anonymousResponse = mockMvc.perform(request(httpMethod, path).with(csrf()));
        ResultActions authenticatedResponse =
                mockMvc.perform(request(httpMethod, path).with(user("reader")).with(csrf()));

        // Assert
        anonymousResponse.andExpect(status().isForbidden());
        authenticatedResponse.andExpect(status().isForbidden());
        verifyNoInteractions(ingestionService);
    }
}
