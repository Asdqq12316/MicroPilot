[简体中文](README.md) · [繁體中文](README.zh-TW.md) · [English](README.en.md) · [日本語](README.ja-JP.md) · **한국어** · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português](README.pt-BR.md) · [Русский](README.ru-RU.md)

# MicroPilot

ESP32 / ESP8266 / RP2040용 MicroPython IDE (Windows x64) · Thonny 대체

Windows 10 / 11 x64 · 설치 파일 약 132 MB · Python 3.13과 장치 시뮬레이터 내장, 환경 설정 불필요

현재 프리릴리스: **2.3.0 Beta (2.0 베이스라인의 마지막 베타)**

[2.3.0 Beta 다운로드](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta) · [1.4.0 안정판](https://github.com/Asdqq12316/MicroPilot/releases/tag/v1.4.0) · [English](README.en.md)

![MicroPilot MicroPython IDE 欢迎页](screenshots/01-welcome.png)

개발 보드가 없어도 사용할 수 있습니다. 내장 장치 시뮬레이터로 연결, REPL, 실행, 업로드, 파일 관리를 오프라인에서 모두 처리합니다.

- AI 어시스턴트: AI 채팅 패널과 VS Code 스타일 인라인 코드 완성 내장. OpenAI 호환 API(`/chat/completions`, `/models`)만 지원하며 Anthropic API는 지원하지 않습니다. 클라우드 서비스 또는 로컬 서비스(Ollama 등)에 연결할 수 있습니다
- 다국어: UI 10개 언어 지원(简体中文 / 繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español / Português / Русский). 첫 실행 시 선택하며 스플래시와 모든 페이지에 적용, README도 10개 언어
- 환경: 10단계 모션 레벨(성능 ↔ 부드러움), Professional / Vivid 두 가지 스타일, 빈 새 프로젝트, Thonny 스타일 2분할 파일 관리(내 PC + 장치 파일), 장치에서 파일 직접 생성
- 확장: VS Code 스타일 플러그인 시스템(권한, UI 컴포넌트 키트, 복구 도구)과 로컬 MCP 엔드포인트

## 다운로드 및 설치

[Releases](https://github.com/Asdqq12316/MicroPilot/releases/tag/v2.3.0-beta)에서 최신 버전(64비트 Windows)을 다운로드하세요:

| 파일 | 설명 |
| --- | --- |
| `MicroPilot-Setup-2.3.0-beta.exe` | Windows 설치 프로그램(NSIS, 약 132 MB). 설치 경로 선택 가능, 바탕 화면과 시작 메뉴 바로 가기 생성 |
| `MicroPilot-Portable-2.3.0-beta.exe` | 단일 파일 포터블 빌드(약 171 MB). 설치 불필요, 첫 실행 시 `%LOCALAPPDATA%\MicroPilotPortable\app`에 압축 해제 후 캐시 재사용 |
| `MicroPilot-CacheCleaner.exe` | 포터블 캐시 정리 도구(약 70 KB). `%LOCALAPPDATA%\MicroPilotPortable` 삭제, `/S` 조용한 모드 지원 |

두 주요 빌드에는 Electron 런타임, 포터블 Python 3.13.14, esptool 4.8.1, 장치 시뮬레이터, 구문 검사 스크립트, MCP stdio 브리지가 포함되어 사전 환경이 필요 없습니다. 설치 파일은 코드 서명이 없어 첫 실행 시 SmartScreen이 표시되면 "추가 정보 → 실행"을 선택하세요.

## 주요 기능 (총 80개)

- **UI와 환경**: 단계별 진행 스플래시, 다크 / 라이트 테마, Professional / Vivid 스타일, 4가지 강조색과 UI 확대/축소, 6개 뷰 활동 바(AI 어시스턴트 포함), 10단계 모션 레벨, 10개 언어 UI, 로딩 스피너 수정
- **프로젝트와 파일**: 폴더가 곧 프로젝트, 파일 작업, 탭 편집, 세션 복원, 새 프로젝트 마법사(빈 템플릿 포함), 빈 새 프로젝트, Thonny 스타일 2분할 파일 관리(내 PC + 장치 창), 파일 로직 원클릭 전환
- **편집과 지능**: Monaco 편집기, MicroPython 완성, import 인식 완성, 시그니처 도움말, 호버 문서, 스니펫, 실시간 구문 검사, 문제 패널, 개요와 심볼 이동, 프로젝트 전체 검색, AI 코드 어시스턴트(OpenAI 호환), AI 인라인 완성
- **장치와 시뮬레이터**: 내장 장치 시뮬레이터, 실제 시리얼 연결, 단계별 연결 진행, Raw REPL / Raw-Paste, 장치 파일 관리, 장치에서 파일 직접 생성, 대등한 연결 진입점, 업로드 / 동기화 / 백업, 실행, 중지·중단·소프트 리셋, 대화형 REPL
- **툴체인과 실행**: PC 실행, 출력 패널, 펌웨어 플래싱 마법사, mip 패키지 관리, 툴체인 자동 감지, 설정 센터(9개 섹션), 시작 속도 최적화, MCP 엔드포인트와 설정 내보내기, 플러그인 시스템과 UI 키트, 포터블 캐시 정리 도구

## 빠른 시작

1. `MicroPilot-Setup-2.3.0-beta.exe`를 다운로드하여 설치하거나 포터블 빌드를 실행합니다.
2. 첫 실행 시 UI 언어를 선택합니다. 이후 스플래시와 모든 페이지가 선택한 언어로 표시됩니다.
3. 환영 페이지에서 "내장 시뮬레이터 연결"(또는 "시리얼 장치 연결…")을 클릭합니다. 개발 보드가 필요 없습니다.
4. 새 프로젝트를 만들거나 예제를 열고 `F5`로 장치에서 실행, `Ctrl + F2`로 중지합니다.

## 소스에서 실행

Node.js 18+가 필요합니다. Python 런타임이 저장소에 포함(`runtime/python/`)되어 있어 로컬에 Python을 설치할 필요가 없습니다.

```bash
git clone https://github.com/Asdqq12316/MicroPilot.git
cd MicroPilot
npm install
npm run ui-assets
npm start
npm run test:e2e
npm run test:features
```

## 문서

자세한 내용과 다른 언어 버전: [简体中文](README.md) · [English](README.en.md) · [기능 목록](README.md#功能特性) · [MCP 가이드](docs/MCP.md) · [플러그인 규칙](docs/PLUGIN_RULES.md) · [버전 기록](history/README.md)

## 라이선스

[MIT License](LICENSE)로 오픈 소스입니다.
