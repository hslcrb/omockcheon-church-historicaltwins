# Blender로 오목천동 둘러보기

[blender/district.blend](../blender/district.blend)에는 교회와 그 주변 시가지, 멀리 보이는 산을 한 장면에 담았다. Blender 4.3.2에서 제작했다. 재질 이미지 37개와 출처 문서를 파일 안에 넣어 인터넷 연결 없이 열 수 있다. 카메라 화면에서 F12를 누르면 Cycles로 렌더링한다. 솔리드 뷰에서는 나무의 투명도와 창문 재질이 단순하게 보이므로 재질 미리보기 또는 렌더링 뷰로 확인한다.

| 카메라 | 시점 |
| --- | --- |
| 01 · Church approach | 매송고색로에서 바라본 교회 |
| 02 · Station & church | 오목천역 방면과 교회 일대 |
| 03 · Suwon skyline | 서남쪽 상공에서 본 수원 시가지 |
| 04 · Map overview | 북쪽이 위인 전체 지도 |
| Street, Lobby, Cafe, Sanctuary | 교회 외관, 로비, 카페, 대예배실 |

장면 속성에서 활성 카메라를 바꿀 수 있다. 교회는 오브젝트별로, 주변 도시는 재질별 메시로 정리했다. 거리 1단위는 1 m이고 동쪽은 +X, 북쪽은 +Y, 위쪽은 +Z다. 교회의 정면 방향은 매송고색로 선형에 맞춰 회전했다.

교회는 [건축 자료와 사진](church.md), 주변 건물과 도로는 [지도 데이터](map.md)를 참고했다. 건물 높이 일부와 창문·외벽·가로수·주차선은 추정해서 만들었다. 창문과 에어컨 실외기는 반복 재질에 그렸고 나무는 투명 텍스처를 입힌 세 면을 교차해 배치했다. 도심 바닥은 평평하며 바깥쪽은 60 m 간격의 고도 자료와 이어진다. 하늘과 지표 재질의 출처는 [미술 자료](art.md)에 기록했다. 이동 조작과 동적 요소는 웹판에서 제공한다.

## 재생성

저장소 루트에서 다음 명령을 실행한다. Blender의 Python 환경에 Pillow와 NumPy가 필요하다. 이 작업은 기존 `blender/district.blend`를 교체한다. 직접 수정한 장면은 다른 이름으로 먼저 저장한다.

```bash
blender -b --python-exit-code 1 -P scripts/district.py
```

스크립트는 `blender/church.blend`를 열고 `public/geo.json`, `public/terrain.json`, `public/art`를 사용해 전체 장면을 구성한다. 웹용 파일을 다시 빌드할 필요는 없다.
