package com.tradelens.product.service;

import com.tradelens.product.dto.ProductDto;
import com.tradelens.product.entity.Product;
import com.tradelens.product.repository.ProductRepository;
import com.tradelens.shared.exception.ResourceNotFoundException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {
    private static final ProductDto COFFEE = new ProductDto("090111", "Coffee Beans", "Unroasted coffee");

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private ProductService productService;

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = "   ")
    void findAllShouldReturnMappedProductsWhenNameIsMissingOrBlank(String name) {
        // Arrange
        Product coffee = coffeeEntity();
        when(productRepository.findAll()).thenReturn(List.of(coffee));

        // Act
        List<ProductDto> products = productService.findAll(name);

        // Assert
        assertThat(products).containsExactly(COFFEE);
        verify(productRepository).findAll();
        verifyNoMoreInteractions(productRepository);
    }

    @Test
    void findAllShouldFilterProductsByName() {
        // Arrange
        Product coffee = coffeeEntity();
        when(productRepository.findByNameContainingIgnoreCase("cOfF")).thenReturn(List.of(coffee));

        // Act
        List<ProductDto> products = productService.findAll("cOfF");

        // Assert
        assertThat(products).containsExactly(COFFEE);
        verify(productRepository).findByNameContainingIgnoreCase("cOfF");
        verifyNoMoreInteractions(productRepository);
    }

    @Test
    void findAllShouldReturnEmptyListWhenNoProductsMatch() {
        // Arrange
        when(productRepository.findByNameContainingIgnoreCase("Tea")).thenReturn(List.of());

        // Act
        List<ProductDto> products = productService.findAll("Tea");

        // Assert
        assertThat(products).isEmpty();
        verify(productRepository).findByNameContainingIgnoreCase("Tea");
        verifyNoMoreInteractions(productRepository);
    }

    @Test
    void findByIdShouldReturnMappedProduct() {
        // Arrange
        Product coffee = coffeeEntity();
        when(productRepository.findById("090111")).thenReturn(Optional.of(coffee));

        // Act
        ProductDto product = productService.findById("090111");

        // Assert
        assertThat(product).isEqualTo(COFFEE);
        verify(productRepository).findById("090111");
        verifyNoMoreInteractions(productRepository);
    }

    @Test
    void findByIdShouldThrowResourceNotFoundWhenProductDoesNotExist() {
        // Arrange
        when(productRepository.findById("090121")).thenReturn(Optional.empty());

        // Act and assert
        assertThatThrownBy(() -> productService.findById("090121"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("090121");
        verify(productRepository).findById("090121");
        verifyNoMoreInteractions(productRepository);
    }

    private Product coffeeEntity() {
        Product product = mock(Product.class);
        when(product.getId()).thenReturn("090111");
        when(product.getName()).thenReturn("Coffee Beans");
        when(product.getDescription()).thenReturn("Unroasted coffee");
        return product;
    }
}
