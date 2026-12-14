package com.tradelens.trade.entity;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.tradelens.country.entity.Country;
import com.tradelens.ingestion.entity.IngestionRun;
import com.tradelens.product.entity.Product;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinColumns;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(
        name = "trade_observation",
        schema = "tradelens",
        uniqueConstraints = @UniqueConstraint(columnNames = {
                "dataset_code",
                "frequency",
                "reporter_id",
                "partner_id",
                "product_id",
                "classification_version",
                "flow",
                "indicator",
                "period"
        })
)
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class TradeObservation {

    @Id
    @Column(name = "id", nullable = false)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "run_id", referencedColumnName = "id")
    private IngestionRun run;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reporter_id", referencedColumnName = "id", nullable = false)
    private Country reporter;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "partner_id", referencedColumnName = "id", nullable = false)
    private Country partner;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumns({
            @JoinColumn(name = "product_id", referencedColumnName = "id", nullable = false),
            @JoinColumn(name = "classification_version", referencedColumnName = "classification_version", nullable = false)
    })
    private Product product;

    @Column(name = "dataset_code", length = 20, nullable = false)
    private String datasetCode;

    @Column(name = "frequency", length = 10, nullable = false)
    private String frequency;

    @Column(name = "flow", length = 10, nullable = false)
    private String flow;

    @Column(name = "indicator", length = 50, nullable = false)
    private String indicator;

    @Column(name = "period", nullable = false)
    private LocalDate period;

    @Column(name = "value", columnDefinition = "NUMERIC")
    private BigDecimal value;

    @Column(name = "flag", length = 20)
    private String flag;
}
