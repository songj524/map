// 전역 변수로 레이어 선언 (나중에 끄고 켜기 위해)
let safetyHeatmap;

function createHeatmap(dataType, dataList) {
    // 1. 기존에 그려진 히트맵이 있다면 제거
    if (safetyHeatmap) {
        map.removeLayer(safetyHeatmap);
    }

    // 2. 소스(Source) 생성 및 데이터 매핑
    const heatSource = new ol.source.Vector({
        features: dataList.map(item => {
            const f = new ol.Feature({
                geometry: new ol.Point(ol.proj.fromLonLat([item.longitude, item.latitude]))
            });

            // 가중치 설정 로직 (데이터 종류에 따라 다르게)
            let weight = 0;
            if (dataType === 'cctv') {
                weight = item.camera_count / 10; // 카메라 수에 비례
            } else if (dataType === 'police') {
                weight = 1.0; // 경찰서는 존재 자체로 강한 가중치
            } else if (dataType === 'light') {
                weight = item.light_count / 50; // 등 개수에 비례
            }

            f.set('weight_val', weight);
            return f;
        })
    });

    // 3. 레이어 생성
    safetyHeatmap = new ol.layer.Heatmap({
        source: heatSource,
        weight: function(f) { return f.get('weight_val'); },
        blur: 20,
        radius: 15,
        zIndex: 10 // 배경지도(0)보다 위에 쌓기
    });

    // 4. 지도에 추가
    map.addLayer(safetyHeatmap);
}