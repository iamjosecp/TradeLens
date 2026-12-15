package com.tradelens.country.security;

import com.tradelens.config.SecurityConfig;
import com.tradelens.country.controller.CountryController;
import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.service.CountryService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(CountryController.class)
@Import(SecurityConfig.class)
class CountrySecurityTest {

    private static final String BASE_URL = "/api/v1/countries";
    private static final CountryDto PERU = new CountryDto("PE", "Peru", "Peru");

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CountryService countryService;

    @Test
    void findAll_shouldAllowAnonymousAccess() throws Exception {
        when(countryService.findAll(null)).thenReturn(List.of(PERU));

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk());
    }

    @Test
    void findById_shouldAllowAnonymousAccess() throws Exception {
        when(countryService.findById("PE")).thenReturn(PERU);

        mockMvc.perform(get(BASE_URL + "/{id}", "PE"))
                .andExpect(status().isOk());
    }

    @ParameterizedTest
    @CsvSource({
            "POST, " + BASE_URL,
            "PUT, " + BASE_URL + "/PE",
            "PATCH, " + BASE_URL + "/PE",
            "DELETE, " + BASE_URL + "/PE"
    })
    void writeRequests_shouldBeForbiddenForAuthenticatedUsers(String method, String path) throws Exception {
        mockMvc.perform(request(HttpMethod.valueOf(method), path)
                        .with(user("reader"))
                        .with(csrf()))
                .andExpect(status().isForbidden());
    }
}
