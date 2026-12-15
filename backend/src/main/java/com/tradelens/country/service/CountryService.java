package com.tradelens.country.service;

import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.entity.Country;
import com.tradelens.country.repository.CountryRepository;
import com.tradelens.shared.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CountryService {
    private final CountryRepository countryRepository;

    public List<CountryDto> findAll(String name){
        if(name == null || name.isBlank()){
            return countryRepository.findAll().stream().map(
                    this::toDto).toList();
        }

        return countryRepository.findByNameContainingIgnoreCase(name).stream().map(this::toDto).toList();
    }

    public CountryDto findById(String id) {
        return  countryRepository.findById(id).map(
                        this::toDto).orElseThrow(() -> new ResourceNotFoundException("Country not found with id: " + id));
    }

    private CountryDto toDto(Country country){
        return new CountryDto(
                country.getId(),
                country.getName(),
                country.getDescription()
        );
    }
}
