package com.du.gis_project.service;

import com.du.gis_project.domain.dto.RiskPointDto;
import com.du.gis_project.domain.entity.RiskType;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
public class CsvImportService {

    // 동별 대표 좌표 매핑 (인구, 가로등용)
    private static final Map<String, double[]> DONG_COORDS = new HashMap<>() {{
        put("신흥1동", new double[]{37.4409, 127.1437});
        put("신흥2동", new double[]{37.4451, 127.1437});
        put("신흥3동", new double[]{37.4411, 127.1478});
        put("태평1동", new double[]{37.4428, 127.1284});
        put("태평2동", new double[]{37.4462, 127.1332});
        put("태평3동", new double[]{37.4422, 127.1332});
        put("수진1동", new double[]{37.4404, 127.1325});
        put("수진2동", new double[]{37.4455, 127.1285});
        put("단대동", new double[]{37.4516, 127.1528});
        put("산성동", new double[]{37.4568, 127.1492});
        put("양지동", new double[]{37.4518, 127.1598});
        put("복정동", new double[]{37.4715, 127.1284});
        put("고등동", new double[]{37.4287, 127.1015});
    }};

    public List<RiskPointDto> readCsv(String type) {
        List<RiskPointDto> list = new ArrayList<>();

        // 파일명 매핑: 가로등 버튼(light) 대응을 위해 조건문 추가
        String realFileName = type;
        if (type.equals("light")) realFileName = "streetlight";

        String path = "static/data/" + realFileName + ".csv";

        try (BufferedReader br = new BufferedReader(new InputStreamReader(
                new ClassPathResource(path).getInputStream(), StandardCharsets.UTF_8))) {

            String line;
            br.readLine(); // 첫 번째 줄(헤더) 건너뛰기

            while ((line = br.readLine()) != null) {
                if (line.trim().isEmpty()) continue;

                // 정규식 설명: 따옴표 안의 쉼표는 무시하고 자르기 (경찰서 주소 에러 방지)
                String[] cols = line.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)", -1);

                // 따옴표 제거 및 공백 정리
                for (int i = 0; i < cols.length; i++) {
                    cols[i] = cols[i].replace("\"", "").trim();
                }

                try {
                    if (type.equals("cctv")) {
                        // CCTV: 위도(9), 경도(10), 가중치(12)
                        list.add(RiskPointDto.builder()
                                .latitude(Double.parseDouble(cols[9]))
                                .longitude(Double.parseDouble(cols[10]))
                                .weight(Double.parseDouble(cols[12]))
                                .type(RiskType.CCTV).build());
                    }
                    else if (type.equals("police")) {
                        // 경찰서: X(경도-0), Y(위도-1), 가중치(14)
                        list.add(RiskPointDto.builder()
                                .latitude(Double.parseDouble(cols[1]))
                                .longitude(Double.parseDouble(cols[0]))
                                .weight(Double.parseDouble(cols[14]))
                                .type(RiskType.POLICE).build());
                    }
                    else if (type.equals("population") || type.equals("light") || type.equals("streetlight")) {
                        // 인구 및 가로등: 동이름(1), 인구수(2)
                        String dongName = cols[1];
                        double[] coords = DONG_COORDS.getOrDefault(dongName, new double[]{37.444, 127.138}); // 기본값 성남시청

                        double weightVal = 0.5;
                        RiskType rType;

                        if (type.equals("population")) {
                            weightVal = Double.parseDouble(cols[2]) / 20000.0; // 인구 비례 가중치
                            rType = RiskType.POPULATION;
                        } else {
                            // 가로등: 마지막 컬럼(weight) 사용
                            weightVal = Double.parseDouble(cols[cols.length - 1]);
                            rType = RiskType.STREET_LIGHT;
                        }

                        list.add(RiskPointDto.builder()
                                .latitude(coords[0]).longitude(coords[1])
                                .weight(weightVal)
                                .type(rType).build());
                    }
                } catch (Exception e) {
                    // 줄 데이터가 잘못된 경우(숫자 변환 실패 등) 해당 줄만 넘기고 계속 진행
                    continue;
                }
            }
        } catch (Exception e) {
            System.err.println("파일 읽기 에러 (" + type + "): " + e.getMessage());
        }
        return list;
    }
}