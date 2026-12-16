package com.tradelens.product.repository;

import com.tradelens.product.entity.Product;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.jdbc.Sql;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Testcontainers
@Sql(statements = ProductRepositoryTest.PRODUCTS_SQL)
public class ProductRepositoryTest {
    public static final String PRODUCTS_SQL = """
            INSERT INTO tradelens.product (id, name, description)
            VALUES ('090111', 'Coffee Beans', 'Unroasted coffee'),
                   ('180100', 'Cocoa Beans', 'Whole cocoa beans');
            """;

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres = newProductDatabase();

    @Autowired
    private ProductRepository productRepository;

    public static PostgreSQLContainer newProductDatabase() {
        return new PostgreSQLContainer("postgres:17-alpine").withInitScript("init-db.sql");
    }

    @Test
    void findAllShouldReturnAllProducts() {
        // Act
        List<Product> products = productRepository.findAll();

        // Assert
        assertThat(products).extracting(Product::getId)
                .containsExactlyInAnyOrder("090111", "180100");
    }

    @Test
    void findByIdShouldReturnProduct() {
        // Act
        Optional<Product> product = productRepository.findById("090111");

        // Assert
        assertThat(product).hasValueSatisfying(found -> {
            assertThat(found.getId()).isEqualTo("090111");
            assertThat(found.getName()).isEqualTo("Coffee Beans");
            assertThat(found.getDescription()).isEqualTo("Unroasted coffee");
        });
    }

    @Test
    void findByIdShouldReturnEmptyWhenProductDoesNotExist() {
        // Act
        Optional<Product> product = productRepository.findById("090121");

        // Assert
        assertThat(product).isEmpty();
    }

    @Test
    void findByNameShouldReturnMatchingProducts() {
        // Act
        List<Product> products = productRepository.findByNameContainingIgnoreCase("Beans");

        // Assert
        assertThat(products).extracting(Product::getId)
                .containsExactlyInAnyOrder("090111", "180100");
    }

    @Test
    void findByNameShouldIgnoreCase() {
        // Act
        List<Product> products = productRepository.findByNameContainingIgnoreCase("cOfFeE bEaNs");

        // Assert
        assertThat(products).extracting(Product::getId).containsExactly("090111");
    }

    @Test
    void findByNameShouldMatchPartOfTheName() {
        // Act
        List<Product> products = productRepository.findByNameContainingIgnoreCase("offee");

        // Assert
        assertThat(products).extracting(Product::getId).containsExactly("090111");
    }

    @Test
    void findByNameShouldReturnEmptyWhenNoProductsMatch() {
        // Act
        List<Product> products = productRepository.findByNameContainingIgnoreCase("Tea");

        // Assert
        assertThat(products).isEmpty();
    }
}
