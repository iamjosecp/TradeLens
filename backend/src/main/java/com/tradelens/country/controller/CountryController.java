package com.tradelens.country.controller;

import com.tradelens.country.dto.CountryDto;
import com.tradelens.country.service.CountryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/countries")
@RequiredArgsConstructor
public class CountryController {
    private final CountryService countryService;

    @GetMapping
    public List<CountryDto> findAll(@RequestParam(required = false) String name){
        return countryService.findAll(name);
    }

    @GetMapping("/{id}")
    public CountryDto findById(@PathVariable String id){
        return countryService.findById(id);
    }


}
