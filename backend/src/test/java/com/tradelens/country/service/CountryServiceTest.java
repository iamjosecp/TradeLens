package com.tradelens.country.service;

import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.entity.Country;
import com.tradelens.country.repository.CountryRepository;
import com.tradelens.shared.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class CountryServiceTest {
    @Mock
    private CountryRepository countryRepository;

    @InjectMocks
    private CountryService countryService;

    @Test
    void findAllShouldReturnEmptyList(){
        // Arrange
        when(countryRepository.findAll()).thenReturn(List.of());

        // Act
        List<CountryDto> result = countryService.findAll(null);

        // Assert
        assertTrue(result.isEmpty());
    }

    @Test
    void findAllShouldReturnCountries(){
        //Arrange
        Country country = mockCountry();

        when(countryRepository.findAll()).thenReturn(List.of(country));

        // Act
        List<CountryDto> result = countryService.findAll(null);

        // Assert
        assertEquals(1, result.size());
        assertEquals("PE", result.get(0).id());
        assertEquals("Peru", result.get(0).name());
        assertEquals("Peru", result.get(0).description());

        verify(countryRepository, times(1)).findAll();
    }

    @Test
    void findAllShouldFilterByName() {

        // Arrange
        Country country = mockCountry();

        when(countryRepository.findByNameContainingIgnoreCase("peru"))
                .thenReturn(List.of(country));

        // Act
        List<CountryDto> result = countryService.findAll("peru");

        // Assert
        assertEquals(
                List.of(new CountryDto("PE", "Peru", "Peru")),
                result
        );

        verify(countryRepository)
                .findByNameContainingIgnoreCase("peru");

        verify(countryRepository, never()).findAll();
    }

    @Test
    void findAllShouldIgnoreBlankName() {

        // Arrange
        Country country = mockCountry();

        when(countryRepository.findAll())
                .thenReturn(List.of(country));

        // Act
        List<CountryDto> result = countryService.findAll("   ");

        // Assert
        assertEquals(
                List.of(new CountryDto("PE", "Peru", "Peru")),
                result
        );

        verify(countryRepository).findAll();

        verify(countryRepository, never())
                .findByNameContainingIgnoreCase(anyString());
    }

    @Test
    void findByIdShouldReturnCountry() {

        // Arrange
        Country country = mockCountry();

        when(countryRepository.findById("PE"))
                .thenReturn(Optional.of(country));

        // Act
        CountryDto result = countryService.findById("PE");

        // Assert
        assertEquals(
                new CountryDto("PE", "Peru", "Peru"),
                result
        );

        verify(countryRepository).findById("PE");
    }

    @Test
    void findByIdShouldThrowExceptionWhenNotFound() {
        // Arrange
        when(countryRepository.findById("XYZ"))
                .thenReturn(Optional.empty());

        // Act & Assert
        assertThrows(
                ResourceNotFoundException.class,
                () -> countryService.findById("XYZ")
        );

        verify(countryRepository).findById("XYZ");
    }

    private Country mockCountry() {

        Country country = mock(Country.class);

        when(country.getId()).thenReturn("PE");
        when(country.getName()).thenReturn("Peru");
        when(country.getDescription()).thenReturn("Peru");

        return country;
    }
}

