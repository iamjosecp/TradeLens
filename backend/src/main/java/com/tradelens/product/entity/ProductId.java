package com.tradelens.product.entity;

import java.io.Serial;
import java.io.Serializable;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Embeddable
@Getter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class ProductId implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Column(name = "id", length = 20, nullable = false)
    private String id;

    @Column(name = "classification_version", length = 30, nullable = false)
    private String classificationVersion;
}
