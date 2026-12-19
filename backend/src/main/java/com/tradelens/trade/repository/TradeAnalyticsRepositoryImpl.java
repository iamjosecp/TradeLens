package com.tradelens.trade.repository;

import com.tradelens.country.entity.Country;
import com.tradelens.trade.dto.TradeAggregateDto;
import com.tradelens.trade.dto.TradeAggregationDimension;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.entity.TradeObservation;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Selection;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Repository
public class TradeAnalyticsRepositoryImpl implements TradeAnalyticsRepository {
    @PersistenceContext
    private EntityManager entityManager;

    @Override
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

        Expression<BigDecimal> sum = criteriaBuilder.sum(root.<BigDecimal>get("value"));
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
            predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.<LocalDate>get("period"), filter.from()));
        }
        if (filter.to() != null) {
            predicates.add(criteriaBuilder.lessThanOrEqualTo(root.<LocalDate>get("period"), filter.to()));
        }
        if (filter.minValue() != null) {
            predicates.add(criteriaBuilder.greaterThanOrEqualTo(root.<BigDecimal>get("value"), filter.minValue()));
        }
        if (filter.maxValue() != null) {
            predicates.add(criteriaBuilder.lessThanOrEqualTo(root.<BigDecimal>get("value"), filter.maxValue()));
        }
        return predicates.toArray(Predicate[]::new);
    }
}
