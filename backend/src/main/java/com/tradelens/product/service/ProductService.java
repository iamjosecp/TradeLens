package com.tradelens.product.service;

import com.tradelens.product.dto.ProductDto;
import com.tradelens.product.entity.Product;
import com.tradelens.product.repository.ProductRepository;
import com.tradelens.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductService {
    private final ProductRepository productRepository;

    public List<ProductDto> findAll(String name) {
        List<Product> products = name == null || name.isBlank()
                ? productRepository.findAll()
                : productRepository.findByNameContainingIgnoreCase(name);

        return products.stream().map(this::toDto).toList();
    }

    public ProductDto findById(String id) {
        return productRepository.findById(id)
                .map(this::toDto)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
    }

    private ProductDto toDto(Product product) {
        return new ProductDto(
                product.getId(),
                product.getName(),
                product.getDescription()
        );
    }
}
