package com.tradelens.trade.service;

import com.tradelens.shared.exception.ResourceNotFoundException;
import com.tradelens.trade.dto.TradeObservationDto;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.entity.TradeObservation;
import com.tradelens.trade.repository.TradeObservationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TradeObservationService {
    private final TradeObservationRepository tradeObservationRepository;

    public List<TradeObservationDto> findAll(String name) {
        List<TradeObservation> observations = name == null || name.isBlank()
                ? tradeObservationRepository.findAll()
                : tradeObservationRepository.findByReporter_NameContainingIgnoreCase(name);

        return observations.stream().map(this::toDto).toList();
    }

    public Page<TradeObservationDto> search(TradeObservationFilter filter, Pageable pageable) {
        return tradeObservationRepository.search(filter, pageable).map(this::toDto);
    }

    public TradeObservationDto findById(Long id) {
        return tradeObservationRepository.findById(id)
                .map(this::toDto)
                .orElseThrow(() -> new ResourceNotFoundException("Trade observation not found with id: " + id));
    }

    private TradeObservationDto toDto(TradeObservation observation) {
        return new TradeObservationDto(
                observation.getId(),
                observation.getReporter().getId(),
                observation.getPartner().getId(),
                observation.getProduct().getId(),
                observation.getDatasetCode(),
                observation.getFrequency(),
                observation.getFlow(),
                observation.getIndicator(),
                observation.getPeriod(),
                observation.getValue(),
                observation.getFlag()
        );
    }
}
