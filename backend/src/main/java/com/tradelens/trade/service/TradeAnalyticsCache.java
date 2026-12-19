package com.tradelens.trade.service;

import com.tradelens.trade.dto.TradeAggregateResponseDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationFilter;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/** Small process-local cache for aggregate results; it never stores observation pages. */
@Component
public class TradeAnalyticsCache {
    private static final int MAX_ENTRIES = 128;
    private static final long TTL_NANOS = Duration.ofMinutes(5).toNanos();

    private final Map<Key, Entry> entries = new LinkedHashMap<>(16, 0.75f, true);

    public synchronized Optional<TradeAggregateResponseDto> get(Key key) {
        Entry entry = entries.get(key);
        if (entry == null) {
            return Optional.empty();
        }
        if (entry.expiresAtNanos() - System.nanoTime() <= 0) {
            entries.remove(key);
            return Optional.empty();
        }
        return Optional.of(entry.result());
    }

    public synchronized void put(Key key, TradeAggregateResponseDto result) {
        long now = System.nanoTime();
        entries.entrySet().removeIf(entry -> entry.getValue().expiresAtNanos() - now <= 0);
        entries.put(key, new Entry(result, now + TTL_NANOS));
        while (entries.size() > MAX_ENTRIES) {
            Iterator<Key> keys = entries.keySet().iterator();
            keys.next();
            keys.remove();
        }
    }

    public record Key(
            TradeObservationFilter filter,
            TradeAggregationDimension dimension,
            int limit,
            long dataVersion
    ) {
    }

    private record Entry(TradeAggregateResponseDto result, long expiresAtNanos) {
    }
}
