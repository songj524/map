package com.du.gis_project.controller;

import com.du.gis_project.domain.dto.RiskPointDto;
import com.du.gis_project.service.CsvImportService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/map")
@RequiredArgsConstructor
public class RiskApiController {

    private final CsvImportService csvImportService;

    // 종류별로 가져오기
    @GetMapping("/{type}")
    public List<RiskPointDto> getRiskPoints(@PathVariable String type) {
        // type: cctv, police, population, streetlight
        return csvImportService.readCsv(type);
    }

    // 종합 히트맵 가져오기
    @GetMapping("/all")
    public List<RiskPointDto> getAllRiskPoints() {
        List<RiskPointDto> allPoints = new ArrayList<>();

        // 각각의 데이터를 읽어와서 하나의 리스트에 다 담습니다.
        allPoints.addAll(csvImportService.readCsv("cctv"));
        allPoints.addAll(csvImportService.readCsv("police"));
        allPoints.addAll(csvImportService.readCsv("streetlight"));

        return allPoints;
    }

    @GetMapping("/search")
    public String proxySearch(@RequestParam String query) {
        String apiKey = "EDB026CB-B7E9-3EF4-A458-ACE66F5B45D0";
        // 브이월드 검색 URL
        String url = "https://api.vworld.kr/req/search?service=search&request=search&version=2.0&crs=EPSG:3857&size=1&type=address&category=road&query="
                + query + "&key=" + apiKey;

        RestTemplate restTemplate = new RestTemplate();
        return restTemplate.getForObject(url, String.class); // 결과를 그대로 리턴
    }
}