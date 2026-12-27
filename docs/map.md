# 오목천동 지도 제작 기록

[지도 원본 JSON](../public/geo.json)은 오목천교회 주변 가로 4.2 km, 세로 3.9 km, 약 16.38 km²를 담는다. 오목천동과 인접 지역을 사각형으로 잘라서 법정동 경계와 일치하지 않는다. 교회 위치를 원점으로 정하고 동쪽을 +x, 남쪽을 +z로 잡았다. 거리와 높이는 m 단위다. 투영에는 위도 37.24° 부근의 경도·위도 1도당 거리 근삿값을 썼다.

| 항목 | 수량 | 구성 |
| --- | ---: | --- |
| 건물 | 2,447 | OpenStreetMap 862동과 Overture에서 보완한 1,585동 |
| 도로 | 1,224 | 차도·골목·보행로의 중심선 구간 |
| 토지 | 1,106 | 공원·숲·농지·주거지 등 면 조각 |
| 지상 철로 | 8 | 수인선 지상 구간 |
| 수면 | 33 | 하천·연못 등 면 조각 |

## 오목천동 전체가 들어가는지 확인하기

[경기도 법정동 경계 자료](https://github.com/yunrry/safewalk-polygon-data/blob/446e54764d256940e82565b668c2e127fabe55bb/compressed/gyeonggi.json.gz)에서 오목천동(41113129)을 선택했다. EPSG:5179에서 WGS 84로 변환한 뒤 게임의 좌표계에 투영해 Shapely의 `FRAME.covers`로 비교했다. 해당 자료에서 오목천동은 약 3.74 km²이며 x축 약 −653~2,348 m, z축 약 −1,456~1,766 m로 게임의 지도 범위 안에 전부 들어온다. 지도 건물 2,447동 중 윤곽의 무게중심이 이 경계 내부에 있는 건물은 525동이다. 별도 교회 모델은 이 집계에서 제외했다. 이 검사는 지도 범위만 확인한다. 제3자 경계 자료는 대조에만 사용했고 배포 데이터에는 넣지 않았다.

## 제작 과정과 한계

먼저 OpenStreetMap에서 도로와 아파트, 학교, 공원, 수계 등을 읽었다. 교회 근처 저층 건물의 윤곽에는 빈 곳이 많아 Overture의 동아시아 건물 자료를 대조했다. 기존 건물이나 도로와 겹치는 후보는 제외했다. 교회 중심에서 반경 56 m 이내에 걸치는 건물은 별도로 만든 Blender 모델의 자리를 확보하기 위해 제거했다.

건물의 높이는 지도에 값이 있으면 그 값을 썼고 층수 정보만 있으면 층당 3 m로 환산했다. 두 값이 모두 없으면 건물 용도·면적에 따라 추정했다. 추가한 저층 건물의 용도와 층수도 추정값이다. 길 폭은 폭·차선 수·도로 등급 순서로 결정했다. 길과 물길의 높이 차, 지하 차도, 지하 역사 등은 이 자료에 들어 있지 않다. 지하에 있는 오목천역 앞 철로는 지상에서 보이지 않게 뺐다. 일부 상가·단지·골목은 생략되어 있고 연도별 차이가 있다.

ESA WorldCover에서 10 m 해상도의 토지 피복을 추출한 뒤, 작은 픽셀 묶음을 정리하고 다각형으로 변환했다. 지도에 이미 기록된 건물, 도로, 토지 이용 영역을 빼고 빈 영역에 숲과 밭 등을 추가했다. 나무 한 그루의 위치나 현장 측량이 필요한 경계 판단에는 사용할 수 없다.

## 지도 출처와 이용 조건

지도 데이터베이스는 [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공한다. 배포된 사이트의 `/geo.json`에서 파생 데이터 전체를 받을 수 있다. 이 조건의 적용 대상은 지도 데이터다.

- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). [Geofabrik 한국 추출본](https://download.geofabrik.de/asia/south-korea.html)을 사용했다.
- [Overture Maps Foundation](https://docs.overturemaps.org/attribution/), Buildings 2026-12-16.0. 보완 건물은 Qian Shi et al., [A First High-quality Vector Data of Buildings in East Asian Countries Based on a Comprehensive Large-scale Mapping Framework](https://doi.org/10.5281/zenodo.8174931), Zenodo, 2023. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 건물 선택·투영·단순화·높이 추정을 거쳤다.
- © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Zanaga, D. et al., [ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), 2022. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 원본을 잘라 벡터화하고 단순화했다.

## 원경의 산과 능선

[원경 높이 격자](../public/terrain.json)는 도로·건물 레이어와 별도로 [Copernicus DEM GLO-30](https://doi.org/10.5270/ESA-c5d3d65)에서 만들었다. 교회 중심의 12 km × 12 km 영역을 사용했다. 지표면에 건물과 나무가 일부 포함된 수치표면모델이다. 30 m 간격으로 보간하고 3 × 3 중앙값 필터를 적용해 작은 돌출부를 줄인 뒤 60 m 간격으로 저장했다. 북서쪽부터 행은 남쪽, 열은 동쪽 순서로 201 × 201개의 값이 들어 있다. 중심은 0 m이며 격자 값은 중심과의 높이 차이를 m 단위로 반올림한 것이다. 이 자료의 사용 조건은 [Copernicus DEM 안내](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)에 따른다.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

## 다시 만들기

저장소에는 변환된 데이터가 포함되어 있다. 일반 웹 빌드와 게임 실행에는 외부 지도 API나 Python 설치가 필요 없다. 지도 재생성은 저장소 루트에서 osmium-tool 1.18과 Python 3.12를 사용해 확인했다.

```bash
python3 -m venv /tmp/omok-map-env
source /tmp/omok-map-env/bin/activate
python3 -m pip install osmium==4.4.0 shapely==2.2.0 pyarrow==27.0.0 rasterio==1.5.2 fsspec==2026.9.0 aiohttp==3.14.5
curl -fLsS https://download.geofabrik.de/asia/south-korea/south-korea-261226.osm.pbf -o /tmp/kr.osm.pbf
echo '38b5fe7f9db96fb84ec7411f082ddd72a7a9cf0c69d69f34c021d54778f443f6  /tmp/kr.osm.pbf' | sha256sum --check
osmium extract -b 126.90,37.19,127.01,37.29 /tmp/kr.osm.pbf -o /tmp/omok.osm.pbf
python3 scripts/geo.py /tmp/omok.osm.pbf
python3 scripts/geo_terrain.py
```

스크립트가 Overture GeoParquet의 해당 행 그룹과 WorldCover의 해당 범위를 HTTPS로 읽는다. 고정 버전의 원본이 만료되면 [Overture STAC](https://stac.overturemaps.org/catalog.json)과 Geofabrik에서 대체 버전을 찾아 경로, 행 그룹, 체크섬을 갱신해야 한다. 그 경우 지도 구성과 수량도 달라질 수 있다. 저장 전에 각 레이어의 도형 유효성, 좌표 범위, 양수인 폭과 높이, 교회 앞 도로 유무를 검사한다.
