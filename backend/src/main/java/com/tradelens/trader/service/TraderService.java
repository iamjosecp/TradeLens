package com.tradelens.trader.service;

import com.tradelens.shared.exception.ResourceNotFoundException;
import com.tradelens.trade.entity.TradeObservation;
import com.tradelens.trader.dto.TraderDto;
import com.tradelens.trader.repository.TraderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TraderService {
    private final TraderRepository traderRepository;

    public List<TraderDto> findAll(String name) {
        List<TradeObservation> observations = name == null || name.isBlank()
                ? traderRepository.findAll()
                : traderRepository.findByReporter_NameContainingIgnoreCase(name);

        return observations.stream().map(this::toDto).toList();
    }

    public TraderDto findById(Long id) {
        return traderRepository.findById(id)
                .map(this::toDto)
                .orElseThrow(() -> new ResourceNotFoundException("Trade observation not found with id: " + id));
    }

    private TraderDto toDto(TradeObservation observation) {
        return new TraderDto(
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
