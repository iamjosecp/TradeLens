package com.tradelens.trade.repository;

import com.tradelens.country.entity.Country;
import com.tradelens.trade.dto.TradeAggregateDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.entity.TradeObservation;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.*;
import org.jspecify.annotations.NonNull;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Repository
public class TradeObservationQueryRepository {
    @PersistenceContext
    private EntityManager entityManager;

    public Page<@NonNull TradeObservation> search(TradeObservationFilter filter, Pageable pageable) {
        CriteriaBuilder criteriaBuilder = entityManager.getCriteriaBuilder();
        CriteriaQuery<TradeObservation> query = criteriaBuilder.createQuery(TradeObservation.class);
        Root<TradeObservation> root = query.from(TradeObservation.class);
        root.fetch("reporter", JoinType.INNER);
        root.fetch("partner", JoinType.INNER);
        root.fetch("product", JoinType.INNER);

        query.select(root)
                .where(predicates(criteriaBuilder, root, filter))
                .orderBy(orders(criteriaBuilder, root, pageable.getSort()));

        TypedQuery<TradeObservation> typedQuery = entityManager.createQuery(query)
                .setFirstResult(Math.toIntExact(pageable.getOffset()))
                .setMaxResults(pageable.getPageSize());
        List<TradeObservation> content = typedQuery.getResultList();
        long total = count(criteriaBuilder, filter);
        return new PageImpl<>(content, pageable, total);
    }

    public List<TradeAggregateDto> aggregate(
            TradeObservationFilter filter,
            TradeAggregationDimension dimension,
            int limit) {
        CriteriaBuilder criteriaBuilder = entityManager.getCriteriaBuilder();
        CriteriaQuery<Tuple> query = criteriaBuilder.createTupleQuery();
        Root<TradeObservation> root = query.from(TradeObservation.class);

        Path<String> datasetCode = root.get("datasetCode");
        Path<String> frequency = root.get("frequency");
        Path<String> flow = root.get("flow");
        Path<String> indicator = root.get("indicator");
        Path<String> reporterId = root.get("reporter").get("id");
        Path<String> partnerId = root.get("partner").get("id");
        Path<String> productId = root.get("product").get("id");
        Path<LocalDate> period = root.get("period");

        List<Selection<?>> selections = new ArrayList<>();
        List<Expression<?>> groups = new ArrayList<>();
        groups.add(datasetCode);
        groups.add(frequency);
        groups.add(flow);
        groups.add(indicator);
        selections.add(datasetCode.alias("datasetCode"));
        selections.add(frequency.alias("frequency"));
        selections.add(flow.alias("flow"));
        selections.add(indicator.alias("indicator"));

        Path<String> groupedReporterId = null;
        Path<String> groupedPartnerId = null;
        Path<String> groupedProductId = null;
        Path<LocalDate> groupedPeriod = null;
        switch (dimension) {
            case REPORTER -> {
                groupedReporterId = reporterId;
                groups.add(reporterId);
                selections.add(reporterId.alias("reporterId"));
            }
            case PARTNER -> {
                groupedPartnerId = partnerId;
                groups.add(partnerId);
                selections.add(partnerId.alias("partnerId"));
            }
            case PRODUCT -> {
                groupedProductId = productId;
                groups.add(productId);
                selections.add(productId.alias("productId"));
            }
            case PERIOD -> {
                groupedPeriod = period;
                groups.add(period);
                selections.add(period.alias("period"));
            }
            case RELATIONSHIP -> {
                groupedReporterId = reporterId;
                groupedPartnerId = partnerId;
                groups.add(reporterId);
                groups.add(partnerId);
                selections.add(reporterId.alias("reporterId"));
                selections.add(partnerId.alias("partnerId"));
            }
        }

        Expression<BigDecimal> sum = criteriaBuilder.sum(root.get("value"));
        Expression<Long> count = criteriaBuilder.count(root);
        selections.add(sum.alias("value"));
        selections.add(count.alias("observationCount"));

        query.multiselect(selections)
                .where(predicates(criteriaBuilder, root, filter))
                .groupBy(groups);
        List<Order> orders = new ArrayList<>();
        if (dimension == TradeAggregationDimension.PERIOD) {
            orders.add(criteriaBuilder.asc(period));
        } else {
            orders.add(criteriaBuilder.desc(sum));
        }
        groups.forEach(group -> orders.add(criteriaBuilder.asc(group)));
        query.orderBy(orders);

        List<Tuple> rows = entityManager.createQuery(query).setMaxResults(limit).getResultList();
        List<TradeAggregateDto> results = new ArrayList<>(rows.size());
        for (Tuple row : rows) {
            results.add(new TradeAggregateDto(
                    dimension,
                    row.get("datasetCode", String.class),
                    row.get("frequency", String.class),
                    row.get("flow", String.class),
                    row.get("indicator", String.class),
                    groupedReporterId == null ? null : row.get("reporterId", String.class),
                    groupedPartnerId == null ? null : row.get("partnerId", String.class),
                    groupedProductId == null ? null : row.get("productId", String.class),
                    groupedPeriod == null ? null : row.get("period", LocalDate.class),
                    row.get("value", BigDecimal.class),
                    row.get("observationCount", Long.class)
            ));
        }
        return List.copyOf(results);
    }

    private long count(CriteriaBuilder criteriaBuilder, TradeObservationFilter filter) {
        CriteriaQuery<Long> countQuery = criteriaBuilder.createQuery(Long.class);
        Root<TradeObservation> root = countQuery.from(TradeObservation.class);
        countQuery.select(criteriaBuilder.count(root))
                .where(predicates(criteriaBuilder, root, filter));
        return entityManager.createQuery(countQuery).getSingleResult();
    }

    private Predicate[] predicates(
            CriteriaBuilder criteriaBuilder,
            Root<TradeObservation> root,
            TradeObservationFilter filter) {
        List<Predicate> predicates = new ArrayList<>();
        if (filter.reporterId() != null) {
            predicates.add(criteriaBuilder.equal(root.get("reporter").get("id"), filter.reporterId()));
        }
        if (filter.reporterName() != null) {
            Join<TradeObservation, Country> reporter = root.join("reporter", JoinType.INNER);
            predicates.add(criteriaBuilder.like(
                    criteriaBuilder.lower(reporter.get("name")),
                    "%" + filter.reporterName().toLowerCase(Locale.ROOT) + "%"));
        }
        if (filter.partnerId() != null) {
            predicates.add(criteriaBuilder.equal(root.get("partner").get("id"), filter.partnerId()));
        }
        if (filter.productId() != null) {
            predicates.add(criteriaBuilder.equal(root.get("product").get("id"), filter.productId()));
        }
        if (filter.datasetCode() != null) {
            predicates.add(criteriaBuilder.equal(root.get("datasetCode"), filter.datasetCode()));
        }
        if (filter.frequency() != null) {
            predicates.add(criteriaBuilder.equal(root.get("frequency"), filter.frequency()));
        }
        if (filter.flow() != null) {
            predicates.add(criteriaBuilder.equal(root.get("flow"), filter.flow()));
        }
        if (filter.indicator() != null) {
            predicates.add(criteriaBuilder.equal(root.get("indicator"), filter.indicator()));
        }
        if (filter.from() != null) {
            predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                    root.get("period"), filter.from()));
        }
        if (filter.to() != null) {
            predicates.add(criteriaBuilder.lessThanOrEqualTo(
                    root.get("period"), filter.to()));
        }
        if (filter.minValue() != null) {
            predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                    root.get("value"), filter.minValue()));
        }
        if (filter.maxValue() != null) {
            predicates.add(criteriaBuilder.lessThanOrEqualTo(
                    root.get("value"), filter.maxValue()));
        }
        return predicates.toArray(Predicate[]::new);
    }

    private List<Order> orders(CriteriaBuilder criteriaBuilder, Root<TradeObservation> root, Sort sort) {
        List<Order> orders = new ArrayList<>();
        for (Sort.Order order : sort) {
            Path<?> path = root;
            for (String segment : order.getProperty().split("\\.")) {
                path = path.get(segment);
            }
            orders.add(order.isAscending() ? criteriaBuilder.asc(path) : criteriaBuilder.desc(path));
        }
        return orders;
    }
}
