package com.tradelens.trader.repository;

import com.tradelens.trade.entity.TradeObservation;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;

public interface TraderRepository extends Repository<TradeObservation, Long> {
    List<TradeObservation> findAll();

    Optional<TradeObservation> findById(Long id);

    List<TradeObservation> findByReporter_NameContainingIgnoreCase(String name);
}
