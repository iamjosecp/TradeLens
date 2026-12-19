package com.tradelens.trade.repository;

import com.tradelens.trade.entity.TradeObservation;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;

public interface TradeObservationRepository extends Repository<TradeObservation, Long>,
        TradeObservationSearchRepository, TradeAnalyticsRepository {
    List<TradeObservation> findAll();

    Optional<TradeObservation> findById(Long id);

    List<TradeObservation> findByReporter_NameContainingIgnoreCase(String name);

    @Query(value = "SELECT COALESCE(MAX(run_id), 0) FROM tradelens.trade_observation", nativeQuery = true)
    Long findDataVersion();
}
