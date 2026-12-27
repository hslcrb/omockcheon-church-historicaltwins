# 오목천동 산책

[**브라우저에서 탐험하기**](https://twin.omockcheon.rhee.life) · [오목천동 Blender 장면](blender/district.blend) · [교회 Blender 장면](blender/church.blend) · [작도한 로고 SVG](public/logo.svg)

![저녁의 오목천교회](docs/views/evening.jpg)

수원시 권선구 매송고색로 501에서 출발해 오목천교회와 오목천역, 오목천공원을 돌아보는 비공식 3D 산책입니다. 교회 앞 도로에서 건물을 돌려 본 다음 **걷기**를 누르고 앞으로 가면 1층 로비에 들어갑니다. 3층 대예배실은 화면의 층 이동 버튼이나 숫자 3으로 방문할 수 있습니다.

| 조작 | 기능 |
| --- | --- |
| 드래그, 휠 또는 두 손가락 | 조망 회전과 확대, 보행 중 시선 회전 |
| W A S D, 왼쪽 Shift | 이동, 빠르게 이동 |
| Q E | 조망 중심의 높이 조절 |
| V, M | 조망과 걷기 전환, 지도 열기 |
| 1 – 7, 좌우 화살표 | 교회 외관, 로비, 대예배실, 카페, 역, 공원, 동네 상공 |
| R, T | 교회 부근에서 층 이동, 낮과 저녁 전환 |
| F, H | 전체 화면 전환, 조작 화면 숨기기와 복원 |

터치 기기에서는 걷기를 선택하고 왼쪽 스틱으로 이동합니다. 지도에서 번호나 원하는 지점을 누르면 이동합니다. WebGL 2와 하드웨어 가속을 지원하는 브라우저를 권장합니다. 첫 방문에는 3D 모델과 텍스처를 약 11 MB 내려받습니다.

## 무엇을 재현했나요?

- [교회와 표장](docs/church.md) · 공식 층별 안내도, 사진 및 기사와 대조해 건물 외관과 방문 가능한 세 공간을 모델링했습니다. 지하층, 교육 공간과 내부 전체를 구현하지는 않았습니다.
- [지도와 출처](docs/map.md) · 법정동 전체와 인접 지역을 포함하는 4.2 × 3.9 km 범위입니다. 지역 건물 윤곽 2,447개와 도로 중심선 1,224개 구간을 사용했습니다. 건물 높이 일부, 외벽, 조경, 역 출입구 형태와 자동차 동선은 추정했습니다. 도심 지면은 평면이며 외곽에 수치표면모델을 사용했습니다.
- [재질과 하늘](docs/art.md) · Poly Haven의 하늘과 바닥 재질, 절차적으로 그린 나무, 반복 창호를 사용합니다. 실제 지역을 촬영한 파노라마가 아닙니다.
- [Blender 사용법](docs/district.md) · Blender 4.3.2에서 열고 재질 미리보기 또는 Cycles 렌더링으로 확인하세요. 움직이는 차량과 이동 기능은 웹에서 지원합니다.
- [개발기](docs/devlog.md) · 제작 순서와 검증 방법, 개선할 부분을 정리했습니다.

교회와 무관한 독립 제작물이며 실제 시설 안내나 길 찾기에 사용할 수 없습니다. 지도 데이터의 이용 조건은 [ODbL 1.0 및 원본별 출처](docs/map.md)를 참조하세요. 교회 표장의 권리는 해당 권리자에게 있습니다.

## 로컬 실행과 검사

Node.js 22.12 이상과 npm을 권장합니다. 저장소 루트에서 실행합니다. 미리 생성한 GLB와 지도 파일이 포함되어 있어 웹 실행에는 Blender나 지도 API 키가 필요 없습니다.

```sh
npm ci
npm test
npm run build
npm run dev
```

개발 서버가 실행 중인 상태에서 다른 터미널에서 `npm run smoke`를 실행합니다. 기본 Chromium 경로는 `/usr/bin/chromium`입니다. `CHROME_PATH`로 실행 파일을, `TARGET`으로 검사할 서버 주소를, `CAPTURES`로 화면 저장 폴더를 지정할 수 있습니다.

Blender 원본을 다시 생성하려면 Blender Python에서 Pillow와 NumPy를, 시스템 Python에서 CairoSVG를 사용할 수 있어야 합니다. Noto Sans CJK Bold와 fontconfig도 필요합니다. 다음 명령은 기존 결과 파일을 교체합니다.

```sh
blender -b --factory-startup --python-exit-code 1 --python scripts/church.py
blender -b --python-exit-code 1 -P scripts/district.py
```

## 배포

Cloudflare Workers Builds에 이 저장소를 연결했습니다. `main` 푸시를 감지하면 루트에서 `npm run build`와 `npm run deploy`를 순서대로 실행합니다. Wrangler는 `dist/`만 정적 자산으로 전송합니다. Worker 이름과 사용자 도메인은 [wrangler.jsonc](wrangler.jsonc)에 있습니다. 트리거와 배포 자격 증명은 Cloudflare에서 관리합니다. 다른 계정에서 복제할 때는 Worker 이름과 도메인을 변경하고 별도로 연결해야 합니다.
