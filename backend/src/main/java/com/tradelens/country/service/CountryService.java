package com.tradelens.country.service;

import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.repository.CountryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CountryService {
    private final CountryRepository countryRepository;

    public List<CountryDto> findAll(){
        return countryRepository.findAll().stream().map(
                countryDto -> new CountryDto(
                        countryDto.getId(),
                        countryDto.getName(),
                        countryDto.getDescription()
                )).toList();
    }
}
