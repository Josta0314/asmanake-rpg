Fallen Lineage — Knife Throw: Legends of the World (소스 파일)
==============================================================

■ 컴퓨터에 설치하기 (Python 필요 없음)
  FallenLineage-Setup.exe 실행 → 설치 → 바탕화면의 Fallen Lineage 아이콘으로 시작
  삭제: Windows 설정 → 앱 → Fallen Lineage. 저장 기록은 남길지 지울지 물어봅니다.
  게임 파일을 고친 뒤 설치 파일 다시 만들기: python installer/build.py (Pillow 필요)

■ 소스 파일로 실행하는 방법
  index.html 을 더블클릭하면 브라우저 보안 정책(ES 모듈) 때문에 실행되지 않습니다.
  간단한 로컬 서버로 열어야 합니다.

  1) start.bat 더블클릭 (Python 필요) → 브라우저에서 http://localhost:8766 자동으로 열림
  2) 또는 VS Code의 "Live Server" 확장으로 index.html 열기
  3) 또는 명령창에서:  python -m http.server 8766  후 http://localhost:8766 접속

  인터넷 연결이 필요합니다 (Three.js 0.160 과 글꼴을 CDN에서 불러옴).

■ 파일 구성 (어디를 고치면 되는지)
  index.html        화면 구조(타이틀, 메뉴, HUD, 상점 등 HTML)
  style.css         전체 UI 디자인 / 개발자 모드 패널 스타일
  js/main.js        게임 전체 흐름: 시작, 지역 이동, 전투 시작/종료, 보상, 메뉴 동작
  js/data.js        ★ 밸런스 데이터: 칼·의상·모자·망토·액세서리·재료·몬스터·보스·지역·퀘스트·가격
                      KNIFE_STATS(칼 능력치), GEAR_BONUS(특수 장비 능력), 레벨별 체력 등
  js/world.js       지역 맵(지형, 계단, 상자, NPC 배치)
  js/explore.js     필드 이동, 충돌, 랜덤 조우
  js/battle.js      전투 진행, 데미지 계산, 보스 연출
  js/bestiary.js    ★ 고유 몬스터 50종 + 제단 보스 10종 데이터: 등급, 성격, 기술, 보상, 출현 규칙, 제단 각성 조건
                      (checkBestiary 가 시작할 때 중복 ID·잘못된 참조를 검사해 콘솔에 알림)
  js/monai.js       몬스터 성격 AI, 연속 공격, 방어·은신·부활 같은 특수 행동
  js/bossnew.js     제단 보스 10종의 전용 행동과 페이즈
  js/arenas.js      제단 보스 전용 아레나 10곳 (페이즈별/승리 후 분위기)
  js/cinema.js      보스 등장·승리 연출 (건너뛰기 가능)
  js/codex.js       몬스터 도감, 보스 색인, 수집, 도감 보상
  js/art_a.js, art_b.js, art_boss.js   고유 몬스터와 제단 보스 그림·애니메이션
  js/rigkit.js, rigpads.js             위 그림들이 쓰는 관절/발광 도구
  js/bossai.js      보스 패턴/페이즈
  js/throwscene.js  칼 던지기 조작과 카메라
  js/physics.js     칼 궤적 물리
  js/range.js       사격장/연습 모드
  js/blades.js      칼 3D 모델
  js/forge.js       제작·강화 (ForgeFlow: 대장간 진행 상태)
  js/keys.js        전투 조작 키 기본값, 키 변경/충돌 검사
  js/training.js    훈련장 레벨 진행 상태
  js/monsters.js    몬스터·보스 픽셀아트 그림
  js/sprites.js     캐릭터·장비·아이템 아이콘 픽셀아트 (옷/망토 디자인 OUTFIT_DRAW, CAPE_DRAW)
  js/pixel.js       픽셀아트 그리기 도구
  js/textures.js    지형 텍스처
  js/engine.js      Three.js 렌더러, HD-2D 후처리(색보정, 피사계 심도 등)
  js/ui.js          상점·제작·장비·설정 화면 UI
  js/menu.js        메뉴 화면
  js/tutorial.js    튜토리얼 단계
  js/devmode.js     개발자 모드 (F2)
  js/story.js       이야기 진행: 프롤로그, 열 땅의 사건, 결말, 이야기책(메뉴의 '이야기책' 탭)
  js/letter.js      ★ 엔딩의 감사 편지 (여기 글을 고치면 게임에 그대로 나옴, {이름} = 플레이어 이름)
  js/storydata.js   story 폴더의 문서에서 자동으로 만든 글 (직접 고치지 말 것)
                      문서를 고친 뒤:  python tools/build_story.py
  js/stages.js      할머니 집과 밤하늘 무대
  js/storythrow.js  이야기 속 던지기 장면
  js/save.js        저장/불러오기 (브라우저 localStorage)
  js/slots.js       세이브 슬롯 화면
  js/cloud.js       클라우드 저장 연동
  js/audio.js       효과음/음악 (코드로 합성)
  js/input.js       키보드·마우스·터치 입력

■ 개발자 모드
  게임 중 F2 (또는 Ctrl + `) / 설정 → 개발자 모드 → 열기
  다른 사람에게 배포할 때 숨기려면 js/main.js 에서
  "G.devm = new DevMode(G);" 를 "G.devm = null;" 로 바꾸면 됩니다.
  (같은 줄에 다른 코드도 있으니 줄 전체를 지우지 마세요. 설정의 열기 버튼은 남지만 눌러도 아무 일도 일어나지 않습니다.)

■ 지역 고유 몬스터와 제단 보스
  - 10개 STAGE 마다 고유 몬스터 5종이 나옵니다. 지역에 들어갈 때마다 배치가 달라집니다.
  - 고유 몬스터를 8마리, 4종 이상 처치하면 제단이 깨어나 보스에 도전할 수 있습니다.
  - 예전 몬스터(숲 늑대, 박쥐, 슬라임 등)는 더 이상 나오지 않습니다. 다리와 서부에는 이웃 지역의 새 몬스터가 나옵니다.
  - 예전 지역 보스 9종은 더 이상 나오지 않습니다. 제단 보스를 쓰러뜨려야 다음 지역 길이 열립니다.
    (다리 → 버려진 시장/버려진 나무 마을, 서부 → 태양의 거상/석양의 평원). 예전 저장에서 이미 연 길은 그대로 열려 있습니다.
  - 새 지역: 버려진 나무 마을(숲속 마을의 문), 석양의 평원(서부의 문), 전설의 투기장(심연 동쪽 끝).
  - 메뉴 → 몬스터 도감에서 발견 기록, 보스 색인, 수집 보상을 확인합니다.
  - 기존 세이브는 그대로 쓸 수 있고, 새 기록 항목만 추가됩니다.
