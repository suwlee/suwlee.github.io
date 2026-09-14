# Word Perfect

GitHub Pages에서 동작하는 영단어 암기 카드입니다. 별도 빌드나 백엔드가 필요 없습니다.

## 사용 방법

1. `data/{prefix}-yyyy-MM-dd.tsv` 형식으로 탭으로 구분된 단어장을 추가합니다.
2. GitHub Pages에 배포합니다.
3. `https://<user>.github.io/<repo>/?set={prefix}-yyyy-MM-dd` 주소로 접속합니다.

`?set=`을 생략하면 예제 단어장 `sangwon-2026-09-14`를 불러옵니다. 호환을 위해 `?data=`도 지원합니다.

## TSV 형식

각 줄은 영어 단어와 한국어 뜻을 탭(`Tab`)으로 구분합니다.

```tsv
competent	유능한, 능력있는
petition	탄원(서), 청원, 간청, 탄원하다, 청원하다
```
