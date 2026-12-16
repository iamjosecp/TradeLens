package com.tradelens.product.controller;

import com.tradelens.product.dto.ProductDto;
import com.tradelens.product.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
@Tag(name = "Products", description = "Read-only access to the TradeLens product catalog.")
public class ProductController {
    private final ProductService productService;

    @GetMapping
    @Operation(
            summary = "List products",
            description = "Returns all products when the name filter is omitted or blank.")
    @ApiResponse(
            responseCode = "200",
            description = "Product list, which is empty when no products match.",
            useReturnTypeSchema = true)
    public List<ProductDto> findAll(
            @Parameter(description = "Optional case-insensitive substring of the product name.", example = "coffee")
            @RequestParam(name = "name", required = false) String name) {
        return productService.findAll(name);
    }

    @GetMapping("/{id}")
    @Operation(
            summary = "Get a product by code",
            description = "Looks up a product using its exact classification code.")
    @ApiResponse(responseCode = "200", description = "Product details.", useReturnTypeSchema = true)
    @ApiResponse(
            responseCode = "404",
            description = "No product has the specified classification code.",
            content = @Content(
                    mediaType = "application/problem+json",
                    schema = @Schema(implementation = ProblemDetail.class)))
    public ProductDto findById(
            @Parameter(
                    description = "Product classification code, including any leading zeros.",
                    example = "090111")
            @PathVariable("id") String id) {
        return productService.findById(id);
    }
}
