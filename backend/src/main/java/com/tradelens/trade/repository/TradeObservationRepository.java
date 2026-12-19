package com.tradelens.trade.repository;

import com.tradelens.trade.entity.TradeObservation;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;

public interface TradeObservationRepository extends Repository<TradeObservation, Long>,
        TradeObservationSearchRepository {
    List<TradeObservation> findAll();

    Optional<TradeObservation> findById(Long id);

    List<TradeObservation> findByReporter_NameContainingIgnoreCase(String name);
}
