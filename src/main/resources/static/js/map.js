const VWORLD_KEY = 'EDB026CB-B7E9-3EF4-A458-ACE66F5B45D0';

// ============================
// 1. VWorld 타일 레이어
// ============================
const vworldLayer = new ol.layer.Tile({
    source: new ol.source.XYZ({
        url: `https://api.vworld.kr/req/wmts/1.0.0/${VWORLD_KEY}/Base/{z}/{y}/{x}.png`
    })
});

// ============================
// 2. 마커 Source / Layer
// ============================
const markerSource = new ol.source.Vector();

const markerLayer = new ol.layer.Vector({
    source: markerSource
});

// ============================
// 3. 지도 생성
// ============================
const map = new ol.Map({
    target: 'map',
    layers: [vworldLayer, markerLayer],
    view: new ol.View({
        center: ol.proj.fromLonLat([126.9780, 37.5665]), // 서울시청
        zoom: 12
    })
});

// ============================
// 4. 마커 스타일
// ============================
const iconStyle = new ol.style.Style({
    image: new ol.style.Icon({
        src: '/img/marker.png',
        scale: 0.8,
        anchor: [0.5, 1]
    })
});

// ============================
// 5. 마커 추가 함수
// ============================
function addMarker(lon, lat) {
    const marker = new ol.Feature({
        geometry: new ol.geom.Point(
            ol.proj.fromLonLat([lon, lat])
        )
    });

    marker.setStyle(iconStyle);
    markerSource.addFeature(marker);
}

// ============================
// 6. 지도 클릭 시 마커 생성
// ============================
map.on('click', function (evt) {
    const coord = ol.proj.toLonLat(evt.coordinate);
    addMarker(coord[0], coord[1]);
    console.log('클릭 좌표:', coord);
});

// ============================
// 7. 서버 좌표 불러오기 (나중에 구현 예정)
// ============================


function clearHeatmap() {
    if (heatmapSource) {
        heatmapSource.clear(); // 소스 안의 데이터(Features)만 싹 비웁니다.
        console.log("히트맵 레이어 비우기 완료");
    }
}
// 히트맵 전용 Source 생성
const heatmapSource = new ol.source.Vector();

// 히트맵 Layer 생성
const heatmapLayer = new ol.layer.Heatmap({
    source: heatmapSource,
    blur: 20,
    radius: 12,
    // 가중치 적용 (가로등 데이터의 weight 컬럼 사용)
    weight: function(feature) {
        return feature.get('weight') || 0.5;
    },
    zIndex: 1 // 마커보다는 아래, 배경지도보다는 위
});

// 지도에 히트맵 레이어 추가
map.addLayer(heatmapLayer);
// 기존 마커 레이어가 히트맵보다 위에 오도록 설정
markerLayer.setZIndex(2);

// 버튼 클릭 시 호출되는 함수
async function toggleHeatmap(type) {
    // 1. 기존 히트맵 데이터 초기화
    heatmapSource.clear();

    if (type === 'all') {
        heatmapLayer.setRadius(8);
        heatmapLayer.setBlur(15);
    } else {
        heatmapLayer.setRadius(12);
        heatmapLayer.setBlur(20);
    }

    try {
        // 2. 서버에서 데이터 가져오기 (예: /api/map/light)
        const response = await fetch(`/api/map/${type}`);
        const dataList = await response.json();

        if (!dataList || dataList.length === 0) {
            console.log("데이터가 없습니다.");
            return;
        }

        // 3. 가져온 데이터를 지도용 Feature로 변환
        const features = dataList.map(item => {
            const lon = parseFloat(item.longitude);
            const lat = parseFloat(item.latitude);

            if (isNaN(lon) || isNaN(lat)) return null;

            const feature = new ol.Feature({
                geometry: new ol.geom.Point(ol.proj.fromLonLat([lon, lat]))
            });

            // 엑셀에서 변환된 weight 값(0.40 등) 저장
            feature.set('weight', parseFloat(item.weight) || 0.5);
            return feature;
        }).filter(f => f !== null);

        // 4. 히트맵 소스에 추가 (지도에 즉시 반영됨)
        heatmapSource.addFeatures(features);
        console.log(`${type} 데이터 로딩 완료: ${features.length}건`);

    } catch (error) {
        console.error("데이터 로드 중 에러 발생:", error);
    }
}

// 주소 좌표 검색?
async function searchAddress() {
    const addr = document.getElementById('searchAddr').value;
    if (!addr) return alert("주소를 입력하세요.");

    const url = `/api/map/search?query=${encodeURIComponent(addr)}`;

    try {
        const response = await fetch(url);
        const result = await response.json();

        if (result.response.status === "OK") {
            const pos = result.response.result.items[0].point;
            const x = parseFloat(pos.x);
            const y = parseFloat(pos.y);

            // 해당 좌표로 부드럽게 이동 (Fly To)
            map.getView().animate({
                center: [x, y],
                duration: 1000,
                zoom: 16
            });

            // 검색 위치에 마커 찍기
            markerSource.clear(); // 기존 마커 지우기
            addMarker(ol.proj.toLonLat([x, y])[0], ol.proj.toLonLat([x, y])[1]);
        } else {
            alert("검색 결과가 없습니다.");
        }
    } catch (e) {
        console.error("검색 에러:", e);
    }
}

// 팝업 오버레이 생성
const container = document.getElementById('popup');
const content = document.getElementById('popup-content');
const overlay = new ol.Overlay({
    element: container,
    autoPan: true,
    autoPanAnimation: { duration: 250 }
});
map.addOverlay(overlay);

// 지도 클릭 이벤트 수정 (기존 클릭 마커 기능과 통합)
map.on('click', function (evt) {
    const feature = map.forEachFeatureAtLayer(markerLayer, function (feature) {
        return feature;
    });

    if (feature) {
        // 마커를 클릭한 경우: 정보 표시
        const coordinates = feature.getGeometry().getCoordinates();
        const lonLat = ol.proj.toLonLat(coordinates);

        content.innerHTML = `<p>위도: ${lonLat[1].toFixed(5)}</p>
                             <p>경도: ${lonLat[0].toFixed(5)}</p>`;
        overlay.setPosition(coordinates);
        container.style.display = 'block';
    } else {
        // 빈 곳을 클릭한 경우: 마커 추가
        const coord = ol.proj.toLonLat(evt.coordinate);
        addMarker(coord[0], coord[1]);
        overlay.setPosition(undefined); // 팝업 닫기
    }
});

function closePopup() {
    overlay.setPosition(undefined);
    return false;
}