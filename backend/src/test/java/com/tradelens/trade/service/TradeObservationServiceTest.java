package com.tradelens.trade.service;

import com.tradelens.country.entity.Country;
import com.tradelens.product.entity.Product;
import com.tradelens.shared.exception.ResourceNotFoundException;
import com.tradelens.trade.dto.TradeObservationDto;
import com.tradelens.trade.entity.TradeObservation;
import com.tradelens.trade.repository.TradeObservationQueryRepository;
import com.tradelens.trade.repository.TradeObservationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TradeObservationServiceTest {
    private static final TradeObservationDto COFFEE_EXPORT = new TradeObservationDto(
            101L, "PE", "CL", "090111", "COMTRADE", "A", "EXPORT", "TRADE_VALUE",
            LocalDate.of(2025, 1, 1), new BigDecimal("12500.75"), "E"
    );

    @Mock
    private TradeObservationRepository tradeObservationRepository;

    @Mock
    private TradeObservationQueryRepository tradeObservationQueries;

    @InjectMocks
    private TradeObservationService tradeObservationService;

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = "   ")
    void findAllShouldMapObservationsWhenNameIsOmittedOrBlank(String name) {
        // Arrange
        TradeObservation observation = coffeeExport();
        when(tradeObservationRepository.findAll()).thenReturn(List.of(observation));

        // Act
        List<TradeObservationDto> observations = tradeObservationService.findAll(name);

        // Assert
        assertThat(observations).containsExactly(COFFEE_EXPORT);
        verify(tradeObservationRepository).findAll();
        verifyNoMoreInteractions(tradeObservationRepository);
    }

    @Test
    void findAllShouldFilterByReportingCountryName() {
        // Arrange
        TradeObservation observation = coffeeExport();
        when(tradeObservationRepository.findByReporter_NameContainingIgnoreCase("eRU"))
                .thenReturn(List.of(observation));

        // Act
        List<TradeObservationDto> observations = tradeObservationService.findAll("eRU");

        // Assert
        assertThat(observations).containsExactly(COFFEE_EXPORT);
        verify(tradeObservationRepository).findByReporter_NameContainingIgnoreCase("eRU");
        verifyNoMoreInteractions(tradeObservationRepository);
    }

    @Test
    void findAllShouldReturnEmptyListWhenNoReportingCountryMatches() {
        // Arrange
        when(tradeObservationRepository.findByReporter_NameContainingIgnoreCase("Argentina"))
                .thenReturn(List.of());

        // Act
        List<TradeObservationDto> observations = tradeObservationService.findAll("Argentina");

        // Assert
        assertThat(observations).isEmpty();
        verify(tradeObservationRepository).findByReporter_NameContainingIgnoreCase("Argentina");
        verifyNoMoreInteractions(tradeObservationRepository);
    }

    @Test
    void findByIdShouldReturnMappedObservation() {
        // Arrange
        TradeObservation observation = coffeeExport();
        when(tradeObservationRepository.findById(101L)).thenReturn(Optional.of(observation));

        // Act
        TradeObservationDto result = tradeObservationService.findById(101L);

        // Assert
        assertThat(result).isEqualTo(COFFEE_EXPORT);
        verify(tradeObservationRepository).findById(101L);
        verifyNoMoreInteractions(tradeObservationRepository);
    }

    @Test
    void findByIdShouldThrowResourceNotFoundWhenObservationDoesNotExist() {
        // Arrange
        when(tradeObservationRepository.findById(999L)).thenReturn(Optional.empty());

        // Act and assert
        assertThatThrownBy(() -> tradeObservationService.findById(999L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessage("Trade observation not found with id: 999");
        verify(tradeObservationRepository).findById(999L);
        verifyNoMoreInteractions(tradeObservationRepository);
    }

    private TradeObservation coffeeExport() {
        Country reporter = mock(Country.class);
        when(reporter.getId()).thenReturn("PE");
        Country partner = mock(Country.class);
        when(partner.getId()).thenReturn("CL");
        Product product = mock(Product.class);
        when(product.getId()).thenReturn("090111");

        TradeObservation observation = mock(TradeObservation.class);
        when(observation.getId()).thenReturn(101L);
        when(observation.getReporter()).thenReturn(reporter);
        when(observation.getPartner()).thenReturn(partner);
        when(observation.getProduct()).thenReturn(product);
        when(observation.getDatasetCode()).thenReturn("COMTRADE");
        when(observation.getFrequency()).thenReturn("A");
        when(observation.getFlow()).thenReturn("EXPORT");
        when(observation.getIndicator()).thenReturn("TRADE_VALUE");
        when(observation.getPeriod()).thenReturn(LocalDate.of(2025, 1, 1));
        when(observation.getValue()).thenReturn(new BigDecimal("12500.75"));
        when(observation.getFlag()).thenReturn("E");
        return observation;
    }
}
