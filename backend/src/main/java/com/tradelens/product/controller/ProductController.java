package com.tradelens.product.controller;

import com.tradelens.product.dto.ProductDto;
import com.tradelens.product.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
public class ProductController {
    private final ProductService productService;

    @GetMapping
    public List<ProductDto> findAll(@RequestParam(name = "name", required = false) String name) {
        return productService.findAll(name);
    }

    @GetMapping("/{id}")
    public ProductDto findById(@PathVariable("id") String id) {
        return productService.findById(id);
    }
}
