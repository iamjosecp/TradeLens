package com.tradelens.trade.repository;

import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.entity.TradeObservation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface TradeObservationSearchRepository {
    Page<TradeObservation> search(TradeObservationFilter filter, Pageable pageable);
}
