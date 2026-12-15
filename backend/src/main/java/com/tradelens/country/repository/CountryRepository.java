package com.tradelens.country.repository;

import com.tradelens.country.entity.Country;
import org.springframework.data.repository.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CountryRepository extends Repository<Country, String> {
    List<Country> findAll();

    Optional<Country> findById(String id);

    List<Country> findByNameContainingIgnoreCase(String name);
}
