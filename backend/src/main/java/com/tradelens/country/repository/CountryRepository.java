package com.tradelens.country.repository;

import com.tradelens.country.entity.Country;
import org.springframework.data.repository.Repository;

import java.util.List;

public interface CountryRepository extends Repository<Country, String> {
    List<Country> findAll();
}
