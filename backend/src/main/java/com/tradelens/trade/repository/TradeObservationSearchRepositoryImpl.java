package com.tradelens.trade.repository;

import com.tradelens.country.entity.Country;
import com.tradelens.trade.dto.TradeObservationFilter;
import com.tradelens.trade.entity.TradeObservation;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Locale;
import java.util.ArrayList;
import java.util.List;

@Repository
public class TradeObservationSearchRepositoryImpl implements TradeObservationSearchRepository {
    @PersistenceContext
    private EntityManager entityManager;

    @Override
    public Page<TradeObservation> search(TradeObservationFilter filter, Pageable pageable) {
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
                    root.<LocalDate>get("period"), filter.from()));
        }
        if (filter.to() != null) {
            predicates.add(criteriaBuilder.lessThanOrEqualTo(
                    root.<LocalDate>get("period"), filter.to()));
        }
        if (filter.minValue() != null) {
            predicates.add(criteriaBuilder.greaterThanOrEqualTo(
                    root.<BigDecimal>get("value"), filter.minValue()));
        }
        if (filter.maxValue() != null) {
            predicates.add(criteriaBuilder.lessThanOrEqualTo(
                    root.<BigDecimal>get("value"), filter.maxValue()));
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
