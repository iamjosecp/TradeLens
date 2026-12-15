
package com.tradelens.country.repository;

import com.tradelens.country.entity.Country;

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

@DataJpaTest(properties = {
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.flyway.enabled=true",
        "spring.flyway.schemas=tradelens",
        "spring.flyway.create-schemas=true"
})
@Testcontainers
@AutoConfigureTestDatabase(
        replace = AutoConfigureTestDatabase.Replace.NONE
)
@Sql(statements = """
        INSERT INTO tradelens.country (id, name, description)
        VALUES ('PE', 'Peru', 'Peru');
        """)
class CountryRepositoryTest {

    @Container
    @ServiceConnection
    static final PostgreSQLContainer postgres =
            new PostgreSQLContainer("postgres:17-alpine")
                    .withInitScript("init-db.sql");;

    @Autowired
    private CountryRepository countryRepository;

    @Test
    void findAll_shouldReturnCountries() {

        // Act
        List<Country> countries = countryRepository.findAll();

        // Assert
        assertThat(countries).isNotEmpty();

        assertThat(countries)
                .extracting(Country::getId)
                .contains("PE");
    }

    @Test
    void findById_shouldReturnCountry() {

        // Act
        Optional<Country> result =
                countryRepository.findById("PE");

        // Assert
        assertThat(result).isPresent();

        assertThat(result.get().getId()).isEqualTo("PE");
        assertThat(result.get().getName()).isEqualTo("Peru");
    }

    @Test
    void findById_shouldReturnEmptyWhenCountryDoesNotExist() {

        // Act
        Optional<Country> result =
                countryRepository.findById("ZZZ");

        // Assert
        assertThat(result).isEmpty();
    }

    @Test
    void findByName_shouldReturnMatchingCountries() {

        // Act
        List<Country> countries =
                countryRepository.findByNameContainingIgnoreCase("Peru");

        // Assert
        assertThat(countries)
                .extracting(Country::getId)
                .contains("PE");
    }

    @Test
    void findByName_shouldIgnoreCase() {

        // Act
        List<Country> countries =
                countryRepository.findByNameContainingIgnoreCase("pErU");

        // Assert
        assertThat(countries)
                .extracting(Country::getId)
                .contains("PE");
    }

    @Test
    void findByName_shouldMatchPartialName() {

        // Act
        List<Country> countries =
                countryRepository.findByNameContainingIgnoreCase("eru");

        // Assert
        assertThat(countries)
                .extracting(Country::getId)
                .contains("PE");
    }

    @Test
    void findByName_shouldReturnEmptyWhenNoMatches() {

        // Act
        List<Country> countries =
                countryRepository.findByNameContainingIgnoreCase(
                        "NonexistentCountry123"
                );

        // Assert
        assertThat(countries).isEmpty();
    }
}
