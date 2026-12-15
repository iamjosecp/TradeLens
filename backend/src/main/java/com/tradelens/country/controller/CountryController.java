package com.tradelens.country.controller;

import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.service.CountryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/countries")
@RequiredArgsConstructor
public class CountryController {
    private final CountryService countryService;

    @GetMapping
    public List<CountryDto> findAll(){
        return countryService.findAll();
    }

    @GetMapping("/{id}")
    public CountryDto findById(@PathVariable String id){
        return countryService.findById(id);
    }
}
