package com.tradelens.product.repository;

import com.tradelens.product.entity.Product;
import org.springframework.data.repository.Repository;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends Repository<Product, String> {
    List<Product> findAll();

    Optional<Product> findById(String id);

    List<Product> findByNameContainingIgnoreCase(String name);
}
