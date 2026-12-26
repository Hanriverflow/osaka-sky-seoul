# 오사카에서 집으로

![해 질 무렵 오사카를 뒤로하고 날아오르는 비행기](assets/share.jpg)

오사카 여행을 마치고 간사이공항에서 인천공항으로 돌아오던 하늘길을 3D로 다시 날아 보는 웹 페이지입니다. 6분쯤 되는 영화처럼 저절로 흘러갑니다. 이름, 다녀온 곳, 사진, 편지를 담으면 우리 가족만의 비행이 됩니다.

**[지금 타 보기: hanriverflow.github.io/osaka-sky-seoul](https://hanriverflow.github.io/osaka-sky-seoul/)**

| 다녀온 곳이 금빛으로 | 창가 자리의 노을 | 종이학의 배웅 |
|---|---|---|
| ![오사카 위에 금빛 이름표가 떠 있는 장면](assets/osaka.jpg) | ![창밖으로 보이는 노을과 날개](assets/window.jpg) | ![비행기를 따라 나는 종이학](assets/cranes.jpg) |

## 보는 방법

![첫 화면. 활주로의 비행기 옆에 이름을 적는 탑승권이 있습니다](assets/start.jpg)

1. **탑승하기**를 누릅니다. 아무것도 적지 않아도 됩니다.
2. 이름을 적으면 비행기 옆면과 하늘, 편지에 그 이름이 나옵니다.
3. **우리 여행 이야기 담기**를 열면 더 담을 수 있습니다.
   - 탄 날과 출발 시각: 그때의 진짜 해와 달이 뜹니다. 저녁 비행이면 노을이 지고, 밤이면 도시에 불이 켜집니다.
   - 다녀온 곳 12곳: 하늘에서 금빛 이름표로 보입니다.
   - 사진 16장까지: 동해를 건널 때 구름 위에 떠오릅니다.
   - 편지: 도착하면 펼쳐집니다.
4. **선물 파일로 저장하기**를 누르면 이 내용이 모두 담긴 HTML 파일이 만들어집니다. 받은 사람이 컴퓨터에서 열면 그대로 나옵니다. 휴대폰의 파일 미리보기에서는 열리지 않을 수 있습니다.

보는 동안 스페이스 바로 멈추고, 왼쪽·오른쪽 화살표로 장면을 넘깁니다. **창가 자리**와 **자유롭게**로 바꾸면 끌어서 둘러볼 수 있습니다.

WebGL 2가 되는 브라우저와 인터넷이 필요합니다. 맥의 크롬에서 확인했고, 사파리 엔진(WebKit)에서도 주요 장면이 정상으로 나옵니다.

풍경을 그때그때 받아 오므로, 처음부터 끝까지 한 번 보는 데 컴퓨터는 약 90MB, 휴대폰은 약 30MB의 데이터를 씁니다.

## 비행기는 어떻게 날까?

첫 화면의 **비행기는 어떻게 날까?**를 누르면 비행기를 3D로 살펴보는 페이지(`plane3d.html`)가 열립니다. 에어버스 A320의 부품을 하나씩 떼어 보고, 네 가지 힘, 날개, 엔진, 방향 바꾸기, 뜰 때와 내릴 때, 몸통 속을 차례로 봅니다. 장마다 막대나 단추로 직접 움직여 볼 수 있고, 소리는 오른쪽 위의 단추로 켭니다. 왼쪽 위에서 아이용과 어른용을 고를 수 있습니다. 어른용은 항공 용어와 수치를 더 보여 줍니다(주소 끝에 `?for=adult`를 붙이면 바로 열립니다). 비행 페이지에 적은 이름이 있으면 이 비행기에도 나옵니다.

## 적은 내용은 어디로 가나요

이름, 사진, 편지는 보는 사람의 브라우저에만 저장되고 어디로도 보내지 않습니다. **모두 지우기**를 누르면 사라집니다. 방문자를 세거나 추적하는 코드도 없습니다.

다만 풍경과 글꼴을 받아 오느라 이 페이지가 올라간 서버 말고도 다음 곳에 접속하므로, 일반 웹사이트처럼 접속 주소(IP)가 전달됩니다: Google Fonts, jsDelivr, AWS(지형), 일본 국토지리원(항공사진), NASA GIBS(밤 불빛), OpenFreeMap(건물).

## 내 컴퓨터에서 열기

`index.html`을 더블클릭하면 열립니다. 이때 땅 사진은 `map/` 폴더가 아니라 `site.json`에 적힌 공개 주소에서 받습니다. 내 컴퓨터의 `map/`으로 보려면 Node 22 이상에서 아래 명령을 실행하고 <http://localhost:8080> 을 여세요.

```bash
node tests/serve.mjs
```

## 고치고 올리기

`src/`를 고친 뒤 아래 명령을 실행하면 `index.html`과 `plane3d.html`이 새로 만들어집니다.

```bash
node src/build.mjs
```

이 폴더를 통째로 GitHub Pages 같은 정적 웹 서버에 올리면 됩니다. 다른 곳에 올릴 때는 `site.json`의 `url`을 그 주소로 바꾸고 다시 만드세요. 링크를 보낼 때 나오는 미리보기 그림과, 파일로 열었을 때 땅 사진을 받을 곳이 이 주소로 정해집니다.

선물 파일은 그 파일을 만든 주소에서 땅 사진을 받습니다. 그래서 서버가 `Access-Control-Allow-Origin: *`를 보내야 하고(GitHub Pages는 보냅니다), 페이지를 내리면 이미 나눠 준 선물 파일에서도 땅 사진이 사라집니다.

| 위치 | 내용 |
|---|---|
| `src/shell.html` | 화면 틀, 탑승권, 편지 |
| `src/flight.js` | 항로와 고도 계산 |
| `src/01_base.js` ~ `13_main.js` | 하늘, 땅, 구름, 비행기, 장면, 소리 |
| `src/plane3d/` | 비행기 설명 페이지의 소스. 따로 관리하는 원본에서 옮겨 온 것입니다. 비행기의 모양(`06_parts.js`, `06_plane.js`)은 비행 페이지도 함께 씁니다 |
| `map/` | 위성사진으로 만든 땅 그림 |
| `tools/` | 땅 그림을 만드는 도구 |
| `tests/` | 확인하는 도구 |

땅 그림은 이미 들어 있으니 다시 만들 필요가 없습니다. 색이나 범위를 바꿀 때만 아래 명령을 씁니다. 위성 원자료를 약 2GB 내려받고, WebP로 바꾸는 데 크롬이 필요합니다.

```bash
node tools/make-map.mjs
```

## 확인하기

위에서부터 항로 계산, 화면·선물 파일·소리·휴대폰·밤 비행·비행기 설명 페이지, 재생 속도, 인터넷에서 받는 양을 봅니다. 첫 번째 말고는 크롬이 필요합니다.

```bash
node tests/route.js
```

```bash
node tests/check.mjs
```

```bash
node tests/check.mjs speed
```

```bash
node tests/check.mjs data
```

인터넷에 올린 페이지를 확인할 때는 앞에 주소를 붙입니다.

```bash
PAGE=https://hanriverflow.github.io/osaka-sky-seoul/ node tests/check.mjs
```

## 실제와 다른 점

- 실제 운항 기록이 아닙니다. 공개된 항로 정보로 일반적인 길과 고도를 계산했습니다. 활주로와 착륙 방향은 날마다 다릅니다.
- 구름은 상상으로 그렸고, 산은 잘 보이도록 실제보다 1.6배 높습니다.
- 비행기 설명 페이지의 힘과 속도는 공개된 제원으로 어림한 값이고, 의자와 짐, 조종실의 기계는 실제 치수에 맞춰 그린 약도입니다.
- 비행기는 에어버스 A320neo의 공개된 치수로 만들었고, 두 페이지가 같은 모델을 씁니다.
- 비행기의 이름과 도색은 지어낸 것이며 어느 항공사와도 관계없습니다.

운항이나 항법에는 쓰지 마세요.

## 자료와 저작권

코드는 [MIT 라이선스](LICENSE)입니다. `map/`과 `assets/`의 그림은 아래 자료를 가공한 것이라 각 자료의 조건을 따릅니다.

| 쓰인 곳 | 자료 |
|---|---|
| 땅 사진 | [Contains modified Copernicus Sentinel data 2025–2026](https://dataspace.copernicus.eu/). [AWS의 Sentinel-2 L2A COG](https://registry.opendata.aws/sentinel-2-l2a-cogs/)를 가공 |
| 일본의 가까운 땅 | [地理院タイル](https://maps.gsi.go.jp/development/ichiran.html) 全国最新写真(シームレス)를 가공 |
| 지형 높이 | [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). ETOPO1: U.S. National Oceanic and Atmospheric Administration. GMTED2010, SRTM: courtesy of the U.S. Geological Survey |
| 밤 불빛 | We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS) |
| 건물 | [OpenFreeMap](https://openfreemap.org) [© OpenMapTiles](https://www.openmaptiles.org/) Data from [OpenStreetMap](https://www.openstreetmap.org/copyright) |
| 글꼴 | Gowun Batang, Gowun Dodum, Nanum Pen Script (SIL Open Font License 1.1) |
| 3D 엔진 | [Three.js](https://threejs.org) 0.170.0 (MIT) |
